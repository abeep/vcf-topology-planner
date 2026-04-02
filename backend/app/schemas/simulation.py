from typing import Literal

from pydantic import BaseModel, Field


RuleCategory = Literal[
    "failure-propagation",
    "dependency",
    "dr-mapping",
    "capacity-policy",
    "ownership-policy",
    "upgrade-execution",
]

SimulationScenarioType = Literal[
    "site-outage",
    "datacenter-outage",
    "cluster-outage",
    "host-outage",
    "network-segment-outage",
    "storage-target-outage",
    "vcenter-outage",
    "sddc-manager-outage",
    "nsx-manager-outage",
    "nsx-edge-outage",
    "partial-control-plane-outage",
    "partial-capacity-exhaustion",
    "planned-maintenance-mode",
]

UpgradeSimulationScenarioType = Literal[
    "standard-upgrade",
    "missing-prerequisite",
    "midway-failure",
    "unsupported-version-jump",
    "maintenance-window-overrun",
]

Severity = Literal["info", "warning", "critical"]
SimulationState = Literal["healthy", "failed", "impacted", "recoverable", "recovered", "blocked", "unprotected"]
TimelineStatus = Literal["completed", "blocked", "skipped", "simulated"]
UpgradeTimelineStatus = Literal["ready", "completed", "blocked", "failed", "skipped"]
ImpactType = Literal["degraded", "unavailable", "restarted", "blocked", "validated"]


class SimulationScope(BaseModel):
    customer_id: str | None = None
    site_id: str | None = None
    tenant_id: str | None = None
    topology_plan_id: str | None = None


class SimulationRequest(BaseModel):
    scope: SimulationScope = Field(default_factory=SimulationScope)
    scenario_type: SimulationScenarioType
    target_node_ids: list[str] = Field(default_factory=list)
    dr_plan_id: str | None = None
    rule_categories: list[RuleCategory] = Field(
        default_factory=lambda: [
            "failure-propagation",
            "dependency",
            "dr-mapping",
            "capacity-policy",
        ]
    )
    assumptions: dict[str, str | int | bool] = Field(default_factory=dict)


class SimulationBlocker(BaseModel):
    code: str
    severity: Severity
    summary: str
    blocking_node_ids: list[str] = Field(default_factory=list)
    remediation: str | None = None


class SimulationImpact(BaseModel):
    node_id: str
    impact_type: ImpactType
    severity: Severity
    details: str
    estimated_duration_minutes: int | None = None


class SimulationObjectResult(BaseModel):
    node_id: str
    state: SimulationState
    reason_codes: list[str] = Field(default_factory=list)
    blocker_node_ids: list[str] = Field(default_factory=list)
    estimated_downtime_minutes: int | None = None
    recommended_action: str | None = None


class SimulationTimelineStep(BaseModel):
    sequence_order: int
    stage_name: str
    action: str
    node_ids: list[str] = Field(default_factory=list)
    status: TimelineStatus
    duration_minutes: int | None = None
    rule_categories: list[RuleCategory] = Field(default_factory=list)


class SimulationSummary(BaseModel):
    impacted_object_count: int
    recovered_object_count: int
    blocked_object_count: int
    critical_path_duration_minutes: int | None = None
    estimated_rto_compliance: Literal["met", "violated", "unknown"] = "unknown"
    estimated_rpo_compliance: Literal["met", "violated", "unknown"] = "unknown"
    remediation_count: int = 0


class SimulationResponse(BaseModel):
    scope: SimulationScope
    scenario_type: SimulationScenarioType
    rule_categories: list[RuleCategory]
    summary: SimulationSummary
    object_results: list[SimulationObjectResult]
    impacts: list[SimulationImpact]
    blockers: list[SimulationBlocker]
    timeline: list[SimulationTimelineStep]
    recommended_actions: list[str] = Field(default_factory=list)


class UpgradeSimulationRequest(BaseModel):
    scope: SimulationScope = Field(default_factory=SimulationScope)
    scenario_type: UpgradeSimulationScenarioType
    upgrade_plan_id: str | None = None
    target_component_ids: list[str] = Field(default_factory=list)
    rule_categories: list[RuleCategory] = Field(
        default_factory=lambda: [
            "upgrade-execution",
            "dependency",
            "capacity-policy",
            "ownership-policy",
        ]
    )
    assumptions: dict[str, str | int | bool] = Field(default_factory=dict)


class UpgradeSimulationStepResult(BaseModel):
    step_id: str
    sequence_order: int
    step_name: str
    predicted_status: UpgradeTimelineStatus
    estimated_duration_minutes: int | None = None
    started_offset_minutes: int | None = None
    ended_offset_minutes: int | None = None
    blocking_reason: str | None = None
    rollback_required: bool = False


class UpgradeSimulationSummary(BaseModel):
    total_step_count: int
    completed_step_count: int
    blocked_step_count: int
    rollback_event_count: int
    critical_path_duration_minutes: int | None = None
    maintenance_window_overrun_minutes: int | None = None


class UpgradeSimulationResponse(BaseModel):
    scope: SimulationScope
    scenario_type: UpgradeSimulationScenarioType
    rule_categories: list[RuleCategory]
    summary: UpgradeSimulationSummary
    step_results: list[UpgradeSimulationStepResult]
    impacts: list[SimulationImpact]
    blockers: list[SimulationBlocker]
    recommended_actions: list[str] = Field(default_factory=list)
