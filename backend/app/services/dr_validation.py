from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import DRPlan, DRPlanGroup, DRPlanStep, TopologyNode, ValidationIssue, ValidationRun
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


def validate_dr_plan(db: Session, dr_plan_id: str) -> ValidationRunDetail:
    plan = db.get(DRPlan, dr_plan_id)
    if plan is None:
        raise ValueError("DR plan not found")

    groups = db.query(DRPlanGroup).filter(DRPlanGroup.dr_plan_id == dr_plan_id).order_by(DRPlanGroup.sequence_order).all()
    steps = db.query(DRPlanStep).filter(DRPlanStep.dr_plan_id == dr_plan_id).order_by(DRPlanStep.sequence_order).all()
    topology_nodes = db.query(TopologyNode).filter(TopologyNode.topology_plan_id == plan.topology_plan_id).all()
    topology_node_ids = {node.external_id for node in topology_nodes}
    groups_by_id = {group.id: group for group in groups}

    issues: list[dict] = []

    if plan.source_site_id is None:
        issues.append(
            _issue(
                "error",
                "MISSING_SOURCE_SITE",
                "DR plan must define a source site.",
                remediation="Set source_site_id on the DR plan before validation.",
            )
        )
    if plan.target_site_id is None:
        issues.append(
            _issue(
                "error",
                "MISSING_TARGET_SITE",
                "DR plan must define a target site.",
                remediation="Set target_site_id on the DR plan before validation.",
            )
        )
    if plan.source_site_id is not None and plan.target_site_id is not None and plan.source_site_id == plan.target_site_id:
        issues.append(
            _issue(
                "error",
                "SOURCE_TARGET_SITE_MATCH",
                "DR plan source and target sites must be different.",
                remediation="Choose a distinct recovery target site for the DR plan.",
            )
        )

    if plan.rpo_target_minutes is None or plan.rpo_target_minutes <= 0:
        issues.append(
            _issue(
                "error",
                "INVALID_RPO_TARGET",
                "DR plan must define a positive RPO target in minutes.",
                remediation="Set rpo_target_minutes to a positive integer.",
            )
        )
    if plan.rto_target_minutes is None or plan.rto_target_minutes <= 0:
        issues.append(
            _issue(
                "error",
                "INVALID_RTO_TARGET",
                "DR plan must define a positive RTO target in minutes.",
                remediation="Set rto_target_minutes to a positive integer.",
            )
        )
    if plan.failback_mode is None:
        issues.append(
            _issue(
                "warning",
                "MISSING_FAILBACK_MODE",
                "DR plan does not define a failback mode.",
                remediation="Set failback_mode so planned recovery and return behavior are explicit.",
            )
        )

    if not groups:
        issues.append(
            _issue(
                "error",
                "NO_DR_GROUPS",
                "DR plan must contain at least one recovery group.",
                remediation="Create a DR group and associate protected nodes with it.",
            )
        )
    if not steps:
        issues.append(
            _issue(
                "error",
                "NO_DR_STEPS",
                "DR plan must contain at least one recovery step.",
                remediation="Create precheck and failover steps for the DR plan.",
            )
        )

    for group in groups:
        if not group.protected_node_ids:
            issues.append(
                _issue(
                    "warning",
                    "EMPTY_DR_GROUP",
                    "DR group does not protect any topology nodes.",
                    remediation="Associate one or more topology nodes with the DR group.",
                    metadata={"group_id": group.external_id},
                )
            )

        for node_id in group.protected_node_ids:
            if node_id not in topology_node_ids:
                issues.append(
                    _issue(
                        "error",
                        "UNKNOWN_PROTECTED_NODE",
                        "DR group references a node that does not exist in the associated topology.",
                        node_external_id=node_id,
                        remediation="Update the DR group to reference valid topology node external IDs.",
                        metadata={"group_id": group.external_id},
                    )
                )

    step_group_ids = {step.dr_plan_group_id for step in steps if step.dr_plan_group_id is not None}
    for group_id in step_group_ids:
        if group_id not in groups_by_id:
            issues.append(
                _issue(
                    "error",
                    "STEP_REFERENCES_UNKNOWN_GROUP",
                    "DR step references a group that does not belong to the DR plan.",
                    remediation="Attach the step to a valid DR group within the same plan.",
                )
            )

    grouped_step_ids = {step.dr_plan_group_id for step in steps if step.dr_plan_group_id is not None}
    for group in groups:
        if group.id not in grouped_step_ids:
            issues.append(
                _issue(
                    "warning",
                    "GROUP_WITHOUT_STEP",
                    "DR group does not have any associated recovery steps.",
                    remediation="Add at least one recovery step for the group.",
                    metadata={"group_id": group.external_id},
                )
            )

    step_types = {step.step_type for step in steps}
    if steps and "precheck" not in step_types:
        issues.append(
            _issue(
                "warning",
                "MISSING_PRECHECK_STEP",
                "DR plan does not include a precheck step.",
                remediation="Add a precheck step before executing recovery actions.",
            )
        )
    if steps and "failover" not in step_types:
        issues.append(
            _issue(
                "warning",
                "MISSING_FAILOVER_STEP",
                "DR plan does not include a failover step.",
                remediation="Add a failover step to perform recovery actions at the target site.",
            )
        )

    last_sequence = 0
    for step in steps:
        if step.sequence_order <= last_sequence:
            issues.append(
                _issue(
                    "error",
                    "NON_INCREASING_STEP_SEQUENCE",
                    "DR step sequence order must be strictly increasing.",
                    remediation="Reorder DR steps so they execute in a consistent sequence.",
                    metadata={"step_id": step.external_id},
                )
            )
        last_sequence = step.sequence_order

        if not step.target_node_ids:
            issues.append(
                _issue(
                    "warning",
                    "STEP_WITHOUT_TARGETS",
                    "DR step does not target any topology nodes.",
                    remediation="Attach affected topology nodes to the recovery step.",
                    metadata={"step_id": step.external_id},
                )
            )

        for node_id in step.target_node_ids:
            if node_id not in topology_node_ids:
                issues.append(
                    _issue(
                        "error",
                        "UNKNOWN_STEP_TARGET",
                        "DR step references a target node that does not exist in the associated topology.",
                        node_external_id=node_id,
                        remediation="Update the DR step to reference valid topology node external IDs.",
                        metadata={"step_id": step.external_id},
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
        dr_plan_id=plan.id,
        validation_scope="dr",
        status="completed",
        summary={
            "errors": error_count,
            "warnings": warning_count,
            "infos": info_count,
            "validated_groups": len(groups),
            "validated_steps": len(steps),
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
