from __future__ import annotations

from collections import defaultdict, deque

from sqlalchemy.orm import Session

from app.models import (
    DRPlan,
    DRPlanGroup,
    DRPlanStep,
    TopologyEdge,
    TopologyNode,
    TopologyPlan,
    UpgradePlan,
    UpgradePlanComponent,
    UpgradePlanStep,
)
from app.schemas.simulation import (
    SimulationBlocker,
    SimulationImpact,
    SimulationObjectResult,
    SimulationRequest,
    SimulationResponse,
    SimulationSummary,
    SimulationTimelineStep,
    UpgradeSimulationRequest,
    UpgradeSimulationResponse,
    UpgradeSimulationStepResult,
    UpgradeSimulationSummary,
)


CONTROL_PLANE_TYPES = {"sddc-manager", "vcenter", "nsx-manager", "nsx-edge", "vcf-operations", "license-server"}


def _resolve_topology_plan(db: Session, payload: SimulationRequest) -> TopologyPlan:
    if payload.scope.topology_plan_id:
        plan = db.get(TopologyPlan, payload.scope.topology_plan_id)
        if plan is None:
            raise ValueError("Topology plan not found")
        return plan

    query = db.query(TopologyPlan)
    if payload.scope.customer_id:
        query = query.filter(TopologyPlan.customer_id == payload.scope.customer_id)
    if payload.scope.site_id:
        query = query.filter(TopologyPlan.site_id == payload.scope.site_id)
    if payload.scope.tenant_id:
        query = query.filter(TopologyPlan.tenant_id == payload.scope.tenant_id)

    plan = query.order_by(TopologyPlan.updated_at.desc(), TopologyPlan.created_at.desc()).first()
    if plan is None:
        raise ValueError("No topology plan found for the requested scope")
    return plan


def _collect_descendants(start_ids: set[str], children_by_parent: dict[str, list[str]]) -> set[str]:
    descendants: set[str] = set()
    queue = deque(start_ids)
    while queue:
        current = queue.popleft()
        for child_id in children_by_parent.get(current, []):
            if child_id in descendants:
                continue
            descendants.add(child_id)
            queue.append(child_id)
    return descendants


def _default_targets(payload: SimulationRequest, nodes_by_id: dict[str, TopologyNode]) -> list[str]:
    type_map = {
        "site-outage": "datacenter",
        "datacenter-outage": "datacenter",
        "cluster-outage": "cluster",
        "host-outage": "host",
        "vcenter-outage": "vcenter",
        "sddc-manager-outage": "sddc-manager",
        "nsx-manager-outage": "nsx-manager",
        "nsx-edge-outage": "nsx-edge",
        "planned-maintenance-mode": "host",
    }
    target_type = type_map.get(payload.scenario_type)
    if target_type is None:
        return list(nodes_by_id)[:1]
    return [node.external_id for node in nodes_by_id.values() if node.type == target_type][:1]


def _append_unique(values: list[str], item: str) -> None:
    if item not in values:
        values.append(item)


def _parse_version_parts(value: str) -> tuple[int, ...] | None:
    try:
        cleaned = value.lower().replace("u", ".")
        parts = [int(part) for part in cleaned.split(".") if part.isdigit()]
        return tuple(parts) if parts else None
    except ValueError:
        return None


def generate_simulation_preview(db: Session, payload: SimulationRequest) -> SimulationResponse:
    plan = _resolve_topology_plan(db, payload)
    nodes = db.query(TopologyNode).filter(TopologyNode.topology_plan_id == plan.id).all()
    edges = db.query(TopologyEdge).filter(TopologyEdge.topology_plan_id == plan.id).all()
    if not nodes:
        raise ValueError("Topology plan does not contain any nodes")

    nodes_by_id = {node.external_id: node for node in nodes}
    children_by_parent: dict[str, list[str]] = defaultdict(list)
    licensed_by_edges: list[TopologyEdge] = []
    for node in nodes:
        if node.parent_external_id:
            children_by_parent[node.parent_external_id].append(node.external_id)
    for edge in edges:
        if edge.type == "contains":
            _append_unique(children_by_parent[edge.source_external_id], edge.target_external_id)
        elif edge.type == "licensed_by":
            licensed_by_edges.append(edge)

    requested_targets = payload.target_node_ids or _default_targets(payload, nodes_by_id)
    target_node_ids = [node_id for node_id in requested_targets if node_id in nodes_by_id]
    if not target_node_ids:
        raise ValueError("No valid target nodes found for the simulation scenario")

    initial_failed: set[str] = set()
    impacted_nodes: set[str] = set()
    blocked_nodes: set[str] = set()
    recovered_nodes: set[str] = set()
    unprotected_nodes: set[str] = set()
    reason_codes: dict[str, list[str]] = defaultdict(list)
    downtime_minutes: dict[str, int] = {}
    recommended_actions_map: dict[str, str] = {}
    blockers: list[SimulationBlocker] = []
    impacts: list[SimulationImpact] = []
    timeline: list[SimulationTimelineStep] = []
    recommended_actions: list[str] = []

    scenario_code = payload.scenario_type.upper().replace("-", "_")
    failure_descendant_scenarios = {"site-outage", "datacenter-outage", "cluster-outage"}
    maintenance_mode = payload.scenario_type == "planned-maintenance-mode"

    initial_failed.update(target_node_ids)
    if payload.scenario_type in failure_descendant_scenarios:
        initial_failed.update(_collect_descendants(set(target_node_ids), children_by_parent))
    if maintenance_mode:
        impacted_nodes.update(target_node_ids)
        initial_failed.difference_update(target_node_ids)

    for node_id in initial_failed:
        _append_unique(reason_codes[node_id], scenario_code)
        downtime_minutes[node_id] = 30 if payload.scenario_type in {"site-outage", "datacenter-outage"} else 20
        recommended_actions_map[node_id] = "Confirm failover readiness and dependency recovery ordering."

    if maintenance_mode:
        for node_id in target_node_ids:
            _append_unique(reason_codes[node_id], "PLANNED_MAINTENANCE_MODE")
            downtime_minutes[node_id] = 15
            recommended_actions_map[node_id] = "Evacuate workloads and confirm maintenance-mode prerequisites."

    timeline.append(
        SimulationTimelineStep(
            sequence_order=1,
            stage_name="Apply Scenario",
            action="Apply the requested outage scenario to the selected topology nodes.",
            node_ids=target_node_ids,
            status="completed",
            duration_minutes=1,
            rule_categories=["failure-propagation"],
        )
    )

    if "dependency" in payload.rule_categories:
        dependency_impacts: set[str] = set()
        for failed_id in list(initial_failed):
            failed_node = nodes_by_id[failed_id]
            if failed_node.type == "license-server":
                for edge in licensed_by_edges:
                    if edge.target_external_id == failed_id and edge.source_external_id not in initial_failed:
                        blocked_nodes.add(edge.source_external_id)
                        _append_unique(reason_codes[edge.source_external_id], "LICENSE_DEPENDENCY_LOSS")
                        recommended_actions_map[edge.source_external_id] = "Restore the license service before VCF Operations can recover."
            if failed_node.type == "vcenter":
                for node in nodes:
                    if node.type in {"cluster", "host"} and node.external_id not in initial_failed:
                        dependency_impacts.add(node.external_id)
                        _append_unique(reason_codes[node.external_id], "VCENTER_CONTROL_PLANE_LOSS")
                        recommended_actions_map[node.external_id] = "Recover vCenter before validating cluster and host operations."
            if failed_node.type == "sddc-manager":
                for node in nodes:
                    if node.parent_external_id == "mgmt-domain-1" and node.external_id not in initial_failed:
                        dependency_impacts.add(node.external_id)
                        _append_unique(reason_codes[node.external_id], "SDDC_MANAGER_CONTROL_PLANE_LOSS")
            if failed_node.type == "nsx-manager":
                for node in nodes:
                    if node.type in {"nsx-edge", "workload-domain", "cluster"} and node.external_id not in initial_failed:
                        dependency_impacts.add(node.external_id)
                        _append_unique(reason_codes[node.external_id], "NSX_CONTROL_PLANE_LOSS")
                        recommended_actions_map[node.external_id] = "Recover NSX Manager before workload network services are considered healthy."
            if failed_node.type == "nsx-edge":
                for node in nodes:
                    if node.type in {"workload-domain", "cluster"} and node.external_id not in initial_failed:
                        dependency_impacts.add(node.external_id)
                        _append_unique(reason_codes[node.external_id], "NSX_EDGE_SERVICE_LOSS")

        impacted_nodes.update(dependency_impacts)
        if dependency_impacts or blocked_nodes:
            timeline.append(
                SimulationTimelineStep(
                    sequence_order=2,
                    stage_name="Evaluate Dependencies",
                    action="Propagate dependency effects through control-plane and licensing relationships.",
                    node_ids=sorted(dependency_impacts | blocked_nodes),
                    status="simulated",
                    duration_minutes=5,
                    rule_categories=["dependency"],
                )
            )

    dr_plan = None
    dr_groups: list[DRPlanGroup] = []
    dr_steps: list[DRPlanStep] = []
    if payload.dr_plan_id:
        dr_plan = db.get(DRPlan, payload.dr_plan_id)
        if dr_plan is not None:
            dr_groups = (
                db.query(DRPlanGroup)
                .filter(DRPlanGroup.dr_plan_id == dr_plan.id)
                .order_by(DRPlanGroup.sequence_order)
                .all()
            )
            dr_steps = (
                db.query(DRPlanStep)
                .filter(DRPlanStep.dr_plan_id == dr_plan.id)
                .order_by(DRPlanStep.sequence_order)
                .all()
            )

    if "dr-mapping" in payload.rule_categories and dr_plan is not None:
        protected_node_ids = {node_id for group in dr_groups for node_id in group.protected_node_ids}
        failover_targets = {
            node_id
            for step in dr_steps
            if step.step_type == "failover"
            for node_id in step.target_node_ids
        }
        recovery_duration = sum(step.estimated_duration_minutes or 0 for step in dr_steps if step.step_type == "failover") or None
        for node_id in list(initial_failed):
            if node_id in failover_targets or node_id in protected_node_ids:
                if nodes_by_id[node_id].type in CONTROL_PLANE_TYPES:
                    recovered_nodes.add(node_id)
                    _append_unique(reason_codes[node_id], "RECOVERED_BY_DR_PLAN")
                    if recovery_duration is not None:
                        downtime_minutes[node_id] = recovery_duration
                    recommended_actions_map[node_id] = "Verify control-plane health at the recovery site before continuing."
            elif nodes_by_id[node_id].type != "datacenter":
                unprotected_nodes.add(node_id)
                _append_unique(reason_codes[node_id], "NO_DR_MAPPING")
                recommended_actions_map[node_id] = "Add this node to a DR group or document why it is intentionally excluded."

        timeline.append(
            SimulationTimelineStep(
                sequence_order=3,
                stage_name="Evaluate DR Mapping",
                action="Match failed objects against DR groups and failover steps.",
                node_ids=sorted((initial_failed | recovered_nodes) - {node_id for node_id in nodes_by_id if nodes_by_id[node_id].type == "datacenter"}),
                status="completed" if recovered_nodes else "simulated",
                duration_minutes=recovery_duration or 4,
                rule_categories=["dr-mapping"],
            )
        )

    if "capacity-policy" in payload.rule_categories:
        capacity_blocked: set[str] = set()
        for node in nodes:
            if node.type != "cluster":
                continue
            host_count = len(children_by_parent.get(node.external_id, []))
            if node.external_id in initial_failed or node.external_id in impacted_nodes:
                if host_count < 3:
                    capacity_blocked.add(node.external_id)
                    _append_unique(reason_codes[node.external_id], "RECOVERY_CAPACITY_HEADROOM_LOW")
                    recommended_actions_map[node.external_id] = "Add recovery-site host capacity or reduce protected workload assumptions."
        if capacity_blocked:
            blocked_nodes.update(capacity_blocked)
            blockers.append(
                SimulationBlocker(
                    code="RECOVERY_CAPACITY_HEADROOM_LOW",
                    severity="critical",
                    summary="Recovery cluster headroom is below the recommended threshold.",
                    blocking_node_ids=sorted(capacity_blocked),
                    remediation="Add one more recovery-site host or reduce protected workload assumptions.",
                )
            )
        timeline.append(
            SimulationTimelineStep(
                sequence_order=4,
                stage_name="Assess Recovery Capacity",
                action="Evaluate cluster headroom and recovery-capacity constraints.",
                node_ids=sorted(blocked_nodes),
                status="blocked" if capacity_blocked else "simulated",
                duration_minutes=6,
                rule_categories=["capacity-policy"],
            )
        )

    if "ownership-policy" in payload.rule_categories:
        scope_warnings: list[str] = []
        if payload.scope.customer_id and payload.scope.customer_id != plan.customer_id:
            scope_warnings.append("customer")
        if payload.scope.site_id and payload.scope.site_id != plan.site_id:
            scope_warnings.append("site")
        if payload.scope.tenant_id and payload.scope.tenant_id != plan.tenant_id:
            scope_warnings.append("tenant")
        if dr_plan is not None:
            if dr_plan.topology_plan_id != plan.id:
                scope_warnings.append("dr-topology")
            if dr_plan.site_id != plan.site_id or dr_plan.tenant_id != plan.tenant_id:
                scope_warnings.append("dr-scope")

        if scope_warnings:
            blockers.append(
                SimulationBlocker(
                    code="TENANT_SCOPE_REVIEW",
                    severity="warning",
                    summary="Ownership scope validation found scope mismatches for this simulation request.",
                    blocking_node_ids=[],
                    remediation="Confirm topology, site, tenant, and DR plan belong to the same operational context.",
                )
            )
            recommended_actions.append("Confirm ownership alignment across the selected topology, site, tenant, and DR plan.")
        timeline.append(
            SimulationTimelineStep(
                sequence_order=5,
                stage_name="Check Ownership Scope",
                action="Validate ownership scope alignment across the topology and DR plan context.",
                node_ids=[],
                status="blocked" if scope_warnings else "simulated",
                duration_minutes=1,
                rule_categories=["ownership-policy"],
            )
        )

    all_result_node_ids = initial_failed | impacted_nodes | blocked_nodes | recovered_nodes | unprotected_nodes
    if not all_result_node_ids:
        all_result_node_ids.update(target_node_ids)

    for node_id in sorted(initial_failed):
        impacts.append(
            SimulationImpact(
                node_id=node_id,
                impact_type="unavailable",
                severity="critical",
                details=f"{nodes_by_id[node_id].name} becomes unavailable under the simulated {payload.scenario_type}.",
                estimated_duration_minutes=downtime_minutes.get(node_id),
            )
        )
    for node_id in sorted(impacted_nodes - initial_failed):
        impacts.append(
            SimulationImpact(
                node_id=node_id,
                impact_type="degraded",
                severity="warning",
                details=f"{nodes_by_id[node_id].name} is impacted by upstream control-plane or network dependency loss.",
                estimated_duration_minutes=downtime_minutes.get(node_id, 15),
            )
        )
    for node_id in sorted(recovered_nodes):
        impacts.append(
            SimulationImpact(
                node_id=node_id,
                impact_type="restarted",
                severity="warning",
                details=f"{nodes_by_id[node_id].name} is predicted to recover through the associated DR plan.",
                estimated_duration_minutes=downtime_minutes.get(node_id),
            )
        )
    for node_id in sorted(blocked_nodes - initial_failed):
        impacts.append(
            SimulationImpact(
                node_id=node_id,
                impact_type="blocked",
                severity="critical",
                details=f"{nodes_by_id[node_id].name} remains blocked by capacity or dependency constraints.",
                estimated_duration_minutes=downtime_minutes.get(node_id),
            )
        )

    object_results: list[SimulationObjectResult] = []
    for node_id in sorted(all_result_node_ids):
        state = "impacted"
        if node_id in recovered_nodes:
            state = "recovered"
        elif node_id in blocked_nodes:
            state = "blocked"
        elif node_id in unprotected_nodes:
            state = "unprotected"
        elif node_id in initial_failed:
            state = "failed"

        blocker_node_ids: list[str] = []
        if node_id in blocked_nodes and node_id not in blocker_node_ids:
            blocker_node_ids.append(node_id)

        object_results.append(
            SimulationObjectResult(
                node_id=node_id,
                state=state,
                reason_codes=reason_codes.get(node_id, []),
                blocker_node_ids=blocker_node_ids,
                estimated_downtime_minutes=downtime_minutes.get(node_id),
                recommended_action=recommended_actions_map.get(node_id),
            )
        )

    for blocker in blockers:
        if blocker.remediation:
            recommended_actions.append(blocker.remediation)
    for action in recommended_actions_map.values():
        _append_unique(recommended_actions, action)
    if not recommended_actions:
        recommended_actions.append("Review DR mappings and dependency recovery ordering before approving this scenario.")

    critical_path_duration_minutes = sum(step.duration_minutes or 0 for step in timeline)
    rto_compliance = "unknown"
    rpo_compliance = "unknown"
    if dr_plan is not None and dr_plan.rto_target_minutes:
        rto_compliance = "met" if critical_path_duration_minutes <= dr_plan.rto_target_minutes else "violated"
    if dr_plan is not None and dr_plan.rpo_target_minutes and recovered_nodes:
        rpo_compliance = "met"

    summary = SimulationSummary(
        impacted_object_count=len([result for result in object_results if result.state in {"failed", "impacted", "blocked", "unprotected", "recovered"}]),
        recovered_object_count=len(recovered_nodes),
        blocked_object_count=len([result for result in object_results if result.state in {"blocked", "unprotected"}]),
        critical_path_duration_minutes=critical_path_duration_minutes,
        estimated_rto_compliance=rto_compliance,
        estimated_rpo_compliance=rpo_compliance,
        remediation_count=len(recommended_actions),
    )

    return SimulationResponse(
        scope=payload.scope.model_copy(update={"topology_plan_id": plan.id}),
        scenario_type=payload.scenario_type,
        rule_categories=payload.rule_categories,
        summary=summary,
        object_results=object_results,
        impacts=impacts,
        blockers=blockers,
        timeline=timeline,
        recommended_actions=recommended_actions,
    )


def generate_upgrade_simulation_preview(db: Session, payload: UpgradeSimulationRequest) -> UpgradeSimulationResponse:
    if payload.upgrade_plan_id:
        plan = db.get(UpgradePlan, payload.upgrade_plan_id)
    else:
        query = db.query(UpgradePlan)
        if payload.scope.customer_id:
            query = query.filter(UpgradePlan.customer_id == payload.scope.customer_id)
        if payload.scope.site_id:
            query = query.filter(UpgradePlan.site_id == payload.scope.site_id)
        if payload.scope.tenant_id:
            query = query.filter(UpgradePlan.tenant_id == payload.scope.tenant_id)
        plan = query.order_by(UpgradePlan.updated_at.desc(), UpgradePlan.created_at.desc()).first()
    if plan is None:
        raise ValueError("Upgrade plan not found")

    components = (
        db.query(UpgradePlanComponent)
        .filter(UpgradePlanComponent.upgrade_plan_id == plan.id)
        .order_by(UpgradePlanComponent.sequence_order, UpgradePlanComponent.component_name)
        .all()
    )
    steps = (
        db.query(UpgradePlanStep)
        .filter(UpgradePlanStep.upgrade_plan_id == plan.id)
        .order_by(UpgradePlanStep.sequence_order)
        .all()
    )
    if not steps:
        raise ValueError("Upgrade plan does not contain any steps")

    if payload.target_component_ids:
        components = [component for component in components if component.id in payload.target_component_ids]
        component_ids = {component.id for component in components}
        steps = [step for step in steps if step.component_id in component_ids or step.step_type == "precheck"]
        if not steps:
            raise ValueError("No upgrade steps found for the selected target components")

    topology_nodes = db.query(TopologyNode).filter(TopologyNode.topology_plan_id == plan.topology_plan_id).all()
    nodes_by_id = {node.external_id: node for node in topology_nodes}
    topology_edges = db.query(TopologyEdge).filter(TopologyEdge.topology_plan_id == plan.topology_plan_id).all()
    licensed_by_pairs = {
        (edge.source_external_id, edge.target_external_id)
        for edge in topology_edges
        if edge.type == "licensed_by"
    }
    components_by_id = {component.id: component for component in components}
    steps_by_external_id = {step.external_id: step for step in steps}
    completed_step_ids: set[str] = set()
    failed_step_external_id: str | None = None
    current_offset = 0

    blockers: list[SimulationBlocker] = []
    impacts: list[SimulationImpact] = []
    step_results: list[UpgradeSimulationStepResult] = []
    recommended_actions: list[str] = []

    plan_source = _parse_version_parts(plan.source_vcf_version)
    plan_target = _parse_version_parts(plan.target_vcf_version)
    incompatible_plan = (
        payload.scenario_type == "unsupported-version-jump"
        or plan_source is None
        or plan_target is None
        or plan_target <= plan_source
    )

    if incompatible_plan:
        blockers.append(
            SimulationBlocker(
                code="UNSUPPORTED_VERSION_JUMP",
                severity="critical",
                summary="The simulated upgrade path is blocked by an unsupported or invalid VCF version transition.",
                blocking_node_ids=[],
                remediation="Review the supported source and target VCF versions before executing the plan.",
            )
        )
        recommended_actions.append("Review VCF compatibility and adjust the target release path before execution.")

    maintenance_window_hours = plan.maintenance_window.get("duration_hours")
    if payload.scenario_type == "maintenance-window-overrun":
        maintenance_window_hours = payload.assumptions.get(
            "maintenance_window_hours",
            1,
        )
    elif "maintenance_window_hours" in payload.assumptions:
        maintenance_window_hours = payload.assumptions["maintenance_window_hours"]

    fail_step_external_id = None
    if payload.scenario_type == "midway-failure":
        fail_step_external_id = str(payload.assumptions.get("fail_step_external_id", "step-upgrade-vcenter"))

    for step in steps:
        blocking_reason: str | None = None
        predicted_status = "completed"
        rollback_required = False
        started_offset = current_offset
        ended_offset = None
        precheck_status = "not_applicable"

        missing_prerequisites = [
            prerequisite_id for prerequisite_id in step.prerequisite_step_ids if prerequisite_id not in completed_step_ids
        ]

        if failed_step_external_id is not None and step.external_id != fail_step_external_id and any(
            prerequisite_id == failed_step_external_id for prerequisite_id in step.prerequisite_step_ids
        ):
            blocking_reason = f"Blocked because {failed_step_external_id} failed."
            predicted_status = "blocked"
        elif incompatible_plan and step.step_type != "precheck":
            blocking_reason = "Blocked by invalid or unsupported plan version transition."
            predicted_status = "blocked"
        elif payload.scenario_type == "missing-prerequisite" and step.prerequisite_step_ids and step.sequence_order >= 2:
            blocking_reason = "Required prerequisite validation is missing for this simulated execution path."
            predicted_status = "blocked"
        elif missing_prerequisites:
            blocking_reason = "One or more prerequisite steps have not completed successfully."
            predicted_status = "blocked"
        elif step.manual_approval_required and "ownership-policy" in payload.rule_categories and payload.scope.tenant_id != plan.tenant_id:
            blocking_reason = "Manual approval gate is blocked by tenant scope mismatch."
            predicted_status = "blocked"

        if step.step_type == "precheck":
            precheck_status = "failed" if incompatible_plan else "passed"

        if predicted_status == "completed" and fail_step_external_id is not None and step.external_id == fail_step_external_id:
            predicted_status = "failed"
            rollback_required = True
            blocking_reason = f"{step.step_name} failed in the simulated midway failure scenario."

        duration = step.estimated_duration_minutes or 0
        if predicted_status in {"completed", "failed"}:
            ended_offset = started_offset + duration
            current_offset = ended_offset
        elif predicted_status == "skipped":
            started_offset = None

        if predicted_status == "completed":
            completed_step_ids.add(step.external_id)
        elif predicted_status == "failed":
            failed_step_external_id = step.external_id

        step_results.append(
            UpgradeSimulationStepResult(
                step_id=step.external_id,
                sequence_order=step.sequence_order,
                step_name=step.step_name,
                predicted_status=predicted_status,
                estimated_duration_minutes=step.estimated_duration_minutes,
                started_offset_minutes=started_offset,
                ended_offset_minutes=ended_offset,
                blocking_reason=blocking_reason,
                rollback_required=rollback_required,
            )
        )

        if predicted_status in {"blocked", "failed"}:
            blocking_nodes = step.target_node_ids or [
                components_by_id[step.component_id].topology_node_external_id
                for _ in [0]
                if step.component_id in components_by_id and components_by_id[step.component_id].topology_node_external_id
            ]
            blockers.append(
                SimulationBlocker(
                    code="UPGRADE_STEP_FAILED" if predicted_status == "failed" else "UPGRADE_PREREQUISITE_FAILED",
                    severity="critical" if predicted_status == "failed" else "warning",
                    summary=blocking_reason or f"{step.step_name} is blocked in the simulated upgrade sequence.",
                    blocking_node_ids=blocking_nodes,
                    remediation=(
                        step.rollback_instructions
                        if predicted_status == "failed" and step.rollback_instructions
                        else "Resolve prerequisite blockers before resuming the upgrade sequence."
                    ),
                )
            )

        impact_type = "validated"
        severity = "info"
        details = f"{step.step_name} validates successfully in the simulated sequence."
        if step.step_type == "upgrade":
            impact_type = "restarted"
            severity = "warning"
            details = f"{step.step_name} temporarily affects the target component during the upgrade window."
        if predicted_status == "failed":
            impact_type = "blocked"
            severity = "critical"
            details = f"{step.step_name} fails and requires rollback before dependent steps can continue."
        elif predicted_status == "blocked":
            impact_type = "blocked"
            severity = "warning"
            details = blocking_reason or f"{step.step_name} cannot proceed because of unmet prerequisites."

        for node_id in step.target_node_ids:
            if node_id in nodes_by_id:
                impacts.append(
                    SimulationImpact(
                        node_id=node_id,
                        impact_type=impact_type,
                        severity=severity,
                        details=details,
                        estimated_duration_minutes=step.estimated_duration_minutes,
                    )
                )

        component = components_by_id.get(step.component_id) if step.component_id else None
        if component is not None:
            current_version = _parse_version_parts(component.current_version)
            target_version = _parse_version_parts(component.target_version)
            if (
                "dependency" in payload.rule_categories
                and component.component_type == "license-server"
                and predicted_status in {"completed", "failed"}
            ):
                for src_id, license_id in licensed_by_pairs:
                    if license_id == component.topology_node_external_id and src_id in nodes_by_id:
                        impacts.append(
                            SimulationImpact(
                                node_id=src_id,
                                impact_type="blocked" if predicted_status == "failed" else "degraded",
                                severity="critical" if predicted_status == "failed" else "warning",
                                details="VCF Operations is affected because its License Server is part of the simulated upgrade path.",
                                estimated_duration_minutes=step.estimated_duration_minutes,
                            )
                        )
                        if predicted_status == "failed":
                            blockers.append(
                                SimulationBlocker(
                                    code="LICENSE_DEPENDENCY_BLOCKED",
                                    severity="critical",
                                    summary="VCF Operations cannot proceed while the associated License Server upgrade remains unresolved.",
                                    blocking_node_ids=[src_id, license_id],
                                    remediation="Recover the License Server or reschedule the dependent VCF Operations step.",
                                )
                            )

            if (
                payload.scenario_type == "unsupported-version-jump"
                and current_version is not None
                and target_version is not None
                and target_version <= current_version
            ):
                blockers.append(
                    SimulationBlocker(
                        code="COMPONENT_VERSION_INVALID",
                        severity="critical",
                        summary=f"{component.component_name} has an invalid target version transition.",
                        blocking_node_ids=[component.topology_node_external_id] if component.topology_node_external_id else [],
                        remediation="Set a newer component target version before executing the upgrade.",
                    )
                )

        if rollback_required:
            recommended_actions.append(f"Trigger rollback for {step.step_name} before resuming downstream upgrade steps.")
        elif step.manual_approval_required:
            recommended_actions.append(f"Confirm approval for {step.step_name} before the maintenance window begins.")

    total_duration = sum(step.estimated_duration_minutes or 0 for step in steps if step.sequence_order)
    if payload.scenario_type == "missing-prerequisite":
        total_duration = current_offset

    maintenance_window_overrun = None
    if maintenance_window_hours is not None:
        maintenance_window_minutes = int(maintenance_window_hours) * 60
        if total_duration > maintenance_window_minutes:
            maintenance_window_overrun = total_duration - maintenance_window_minutes
            blockers.append(
                SimulationBlocker(
                    code="MAINTENANCE_WINDOW_OVERRUN",
                    severity="warning",
                    summary="The simulated upgrade sequence exceeds the defined maintenance window.",
                    blocking_node_ids=[
                        component.topology_node_external_id
                        for component in components
                        if component.topology_node_external_id is not None
                    ],
                    remediation="Increase the maintenance window or split the plan into smaller execution batches.",
                )
            )
            recommended_actions.append("Increase the maintenance window or split the plan into smaller batches.")

    _append_unique(recommended_actions, "Validate rollback instructions for each management-plane component.")
    _append_unique(recommended_actions, "Confirm supported version compatibility before running the upgrade sequence.")

    summary = UpgradeSimulationSummary(
        total_step_count=len(step_results),
        completed_step_count=sum(1 for step in step_results if step.predicted_status == "completed"),
        blocked_step_count=sum(1 for step in step_results if step.predicted_status in {"blocked", "failed", "skipped"}),
        rollback_event_count=sum(1 for step in step_results if step.rollback_required),
        critical_path_duration_minutes=current_offset,
        maintenance_window_overrun_minutes=maintenance_window_overrun,
    )

    return UpgradeSimulationResponse(
        scope=payload.scope.model_copy(
            update={
                "customer_id": plan.customer_id,
                "site_id": plan.site_id,
                "tenant_id": plan.tenant_id,
            }
        ),
        scenario_type=payload.scenario_type,
        rule_categories=payload.rule_categories,
        summary=summary,
        step_results=step_results,
        impacts=impacts,
        blockers=blockers,
        recommended_actions=recommended_actions,
    )
