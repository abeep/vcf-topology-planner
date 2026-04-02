from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import TopologyNode, UpgradePlan, UpgradePlanComponent, UpgradePlanStep, ValidationIssue, ValidationRun
from app.schemas.validation_crud import ValidationRunDetail
from app.services.validation_repo import get_validation_run


def _issue(
    severity: str,
    code: str,
    message: str,
    node_external_id: str | None = None,
    remediation: str | None = None,
    metadata: dict | None = None,
) -> dict:
    return {
        "severity": severity,
        "code": code,
        "message": message,
        "node_external_id": node_external_id,
        "remediation": remediation,
        "metadata": metadata or {},
    }


def _parse_version_parts(value: str) -> tuple[int, ...] | None:
    try:
        cleaned = value.lower().replace("u", ".")
        parts = [int(part) for part in cleaned.split(".") if part.isdigit()]
        return tuple(parts) if parts else None
    except ValueError:
        return None


def validate_upgrade_plan(db: Session, upgrade_plan_id: str) -> ValidationRunDetail:
    plan = db.get(UpgradePlan, upgrade_plan_id)
    if plan is None:
        raise ValueError("Upgrade plan not found")

    components = (
        db.query(UpgradePlanComponent)
        .filter(UpgradePlanComponent.upgrade_plan_id == upgrade_plan_id)
        .order_by(UpgradePlanComponent.sequence_order, UpgradePlanComponent.component_name)
        .all()
    )
    steps = (
        db.query(UpgradePlanStep)
        .filter(UpgradePlanStep.upgrade_plan_id == upgrade_plan_id)
        .order_by(UpgradePlanStep.sequence_order)
        .all()
    )
    topology_nodes = db.query(TopologyNode).filter(TopologyNode.topology_plan_id == plan.topology_plan_id).all()
    topology_node_ids = {node.external_id for node in topology_nodes}
    components_by_id = {component.id: component for component in components}
    step_ids = {step.external_id for step in steps}

    issues: list[dict] = []

    source_version = _parse_version_parts(plan.source_vcf_version)
    target_version = _parse_version_parts(plan.target_vcf_version)
    if source_version is None or target_version is None:
        issues.append(
            _issue(
                "warning",
                "UNPARSEABLE_VCF_VERSION",
                "VCF source or target version could not be parsed for compatibility validation.",
                remediation="Use normalized semantic version values for source_vcf_version and target_vcf_version.",
            )
        )
    elif target_version <= source_version:
        issues.append(
            _issue(
                "error",
                "INVALID_TARGET_VERSION",
                "Upgrade target version must be greater than the source version.",
                remediation="Set a target VCF version that is newer than the source version.",
            )
        )

    if not components:
        issues.append(
            _issue(
                "error",
                "NO_UPGRADE_COMPONENTS",
                "Upgrade plan must contain at least one component.",
                remediation="Add upgrade components before validating or executing the plan.",
            )
        )
    if not steps:
        issues.append(
            _issue(
                "error",
                "NO_UPGRADE_STEPS",
                "Upgrade plan must contain at least one step.",
                remediation="Add upgrade steps such as precheck, backup, upgrade, and validate.",
            )
        )

    maintenance_window_hours = plan.maintenance_window.get("duration_hours")
    total_estimated_minutes = sum(step.estimated_duration_minutes or 0 for step in steps)
    if maintenance_window_hours is None:
        issues.append(
            _issue(
                "warning",
                "MISSING_MAINTENANCE_WINDOW",
                "Upgrade plan does not define a maintenance window duration.",
                remediation="Set maintenance_window.duration_hours for realistic validation and simulation.",
            )
        )
    elif total_estimated_minutes > maintenance_window_hours * 60:
        issues.append(
            _issue(
                "warning",
                "MAINTENANCE_WINDOW_OVERRUN",
                "Estimated upgrade duration exceeds the defined maintenance window.",
                remediation="Increase the maintenance window or reduce the execution scope of the plan.",
                metadata={
                    "estimated_minutes": total_estimated_minutes,
                    "maintenance_window_hours": maintenance_window_hours,
                },
            )
        )

    step_types = {step.step_type for step in steps}
    if steps and "precheck" not in step_types:
        issues.append(
            _issue(
                "warning",
                "MISSING_PRECHECK_STEP",
                "Upgrade plan does not include a precheck step.",
                remediation="Add a precheck step before any upgrade steps are executed.",
            )
        )
    if steps and "rollback" not in step_types:
        issues.append(
            _issue(
                "warning",
                "MISSING_ROLLBACK_STEP",
                "Upgrade plan does not include a rollback step.",
                remediation="Add an explicit rollback step or validate rollback strategy through step instructions.",
            )
        )

    last_sequence = 0
    for step in steps:
        if step.sequence_order <= last_sequence:
            issues.append(
                _issue(
                    "error",
                    "NON_INCREASING_STEP_SEQUENCE",
                    "Upgrade step sequence order must be strictly increasing.",
                    remediation="Reorder upgrade steps to reflect the actual execution flow.",
                    metadata={"step_id": step.external_id},
                )
            )
        last_sequence = step.sequence_order

        if step.component_id is not None and step.component_id not in components_by_id:
            issues.append(
                _issue(
                    "error",
                    "STEP_REFERENCES_UNKNOWN_COMPONENT",
                    "Upgrade step references a component that does not belong to the upgrade plan.",
                    remediation="Attach the step to a valid component within the same upgrade plan.",
                    metadata={"step_id": step.external_id},
                )
            )

        for prerequisite_id in step.prerequisite_step_ids:
            if prerequisite_id not in step_ids:
                issues.append(
                    _issue(
                        "error",
                        "UNKNOWN_PREREQUISITE_STEP",
                        "Upgrade step references a prerequisite that does not exist in the plan.",
                        remediation="Update prerequisite_step_ids to reference valid step external IDs.",
                        metadata={"step_id": step.external_id, "prerequisite_step_id": prerequisite_id},
                    )
                )

        for node_id in step.target_node_ids:
            if node_id not in topology_node_ids:
                issues.append(
                    _issue(
                        "error",
                        "UNKNOWN_STEP_TARGET",
                        "Upgrade step references a target node that does not exist in the associated topology.",
                        node_external_id=node_id,
                        remediation="Update the step target list to reference valid topology node external IDs.",
                        metadata={"step_id": step.external_id},
                    )
                )

        if step.step_type == "upgrade" and not step.rollback_instructions:
            issues.append(
                _issue(
                    "warning",
                    "MISSING_ROLLBACK_INSTRUCTIONS",
                    "Upgrade step does not define rollback instructions.",
                    remediation="Add rollback instructions for upgrade steps that can fail mid-sequence.",
                    metadata={"step_id": step.external_id},
                )
            )

    for component in components:
        if component.topology_node_external_id and component.topology_node_external_id not in topology_node_ids:
            issues.append(
                _issue(
                    "error",
                    "UNKNOWN_COMPONENT_NODE",
                    "Upgrade component references a topology node that does not exist in the associated topology.",
                    node_external_id=component.topology_node_external_id,
                    remediation="Update topology_node_external_id to reference a valid topology node.",
                    metadata={"component_name": component.component_name},
                )
            )

        current_version = _parse_version_parts(component.current_version)
        target_component_version = _parse_version_parts(component.target_version)
        if current_version is None or target_component_version is None:
            issues.append(
                _issue(
                    "warning",
                    "UNPARSEABLE_COMPONENT_VERSION",
                    "Component version could not be parsed for compatibility validation.",
                    node_external_id=component.topology_node_external_id,
                    remediation="Use normalized semantic version values for component versions.",
                    metadata={"component_name": component.component_name},
                )
            )
        elif target_component_version <= current_version:
            issues.append(
                _issue(
                    "error",
                    "INVALID_COMPONENT_TARGET_VERSION",
                    "Component target version must be greater than the current version.",
                    node_external_id=component.topology_node_external_id,
                    remediation="Set a newer component target version before validating the plan.",
                    metadata={"component_name": component.component_name},
                )
            )

    error_count = len([issue for issue in issues if issue["severity"] == "error"])
    warning_count = len([issue for issue in issues if issue["severity"] == "warning"])
    info_count = len([issue for issue in issues if issue["severity"] == "info"])

    validation_run = ValidationRun(
        customer_id=plan.customer_id,
        site_id=plan.site_id,
        tenant_id=plan.tenant_id,
        topology_plan_id=plan.topology_plan_id,
        upgrade_plan_id=plan.id,
        validation_scope="upgrade",
        status="completed",
        summary={
            "errors": error_count,
            "warnings": warning_count,
            "infos": info_count,
            "validated_components": len(components),
            "validated_steps": len(steps),
            "estimated_duration_minutes": total_estimated_minutes,
        },
        completed_at=datetime.now(timezone.utc),
    )
    db.add(validation_run)
    db.flush()

    for issue in issues:
        db.add(
            ValidationIssue(
                validation_run_id=validation_run.id,
                severity=issue["severity"],
                code=issue["code"],
                node_external_id=issue["node_external_id"],
                message=issue["message"],
                remediation=issue["remediation"],
                metadata_json=issue["metadata"],
            )
        )

    db.commit()
    detail = get_validation_run(db, validation_run.id)
    if detail is None:
        raise ValueError("Validation run was created but could not be loaded")
    return detail
