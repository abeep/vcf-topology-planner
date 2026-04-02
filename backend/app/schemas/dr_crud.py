from pydantic import BaseModel, Field


class DRPlanCreate(BaseModel):
    customer_id: str
    site_id: str
    tenant_id: str
    topology_plan_id: str
    template_definition_id: str | None = None
    name: str
    description: str | None = None
    version: int = 1
    status: str = "draft"
    source_site_id: str | None = None
    target_site_id: str | None = None
    rpo_target_minutes: int | None = None
    rto_target_minutes: int | None = None
    failback_mode: str | None = None
    notes: str | None = None
    tags: list[str] = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)
    created_by: str | None = None


class DRPlanRead(BaseModel):
    id: str
    customer_id: str
    site_id: str
    tenant_id: str
    topology_plan_id: str
    template_definition_id: str | None = None
    name: str
    description: str | None = None
    version: int
    status: str
    source_site_id: str | None = None
    target_site_id: str | None = None
    rpo_target_minutes: int | None = None
    rto_target_minutes: int | None = None
    failback_mode: str | None = None
    notes: str | None = None
    tags: list[str] = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)
    created_by: str | None = None


class DRPlanGroupCreate(BaseModel):
    external_id: str
    name: str
    sequence_order: int
    group_type: str
    protected_node_ids: list[str] = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)


class DRPlanGroupRead(BaseModel):
    id: str
    external_id: str
    name: str
    sequence_order: int
    group_type: str
    protected_node_ids: list[str] = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)


class DRPlanStepCreate(BaseModel):
    dr_plan_group_id: str | None = None
    external_id: str
    stage_name: str
    sequence_order: int
    step_type: str
    action: str
    target_node_ids: list[str] = Field(default_factory=list)
    manual_approval_required: bool = False
    estimated_duration_minutes: int | None = None
    metadata: dict = Field(default_factory=dict)


class DRPlanStepRead(BaseModel):
    id: str
    dr_plan_group_id: str | None = None
    external_id: str
    stage_name: str
    sequence_order: int
    step_type: str
    action: str
    target_node_ids: list[str] = Field(default_factory=list)
    manual_approval_required: bool
    estimated_duration_minutes: int | None = None
    metadata: dict = Field(default_factory=dict)


class DRPlanDetail(DRPlanRead):
    groups: list[DRPlanGroupRead] = Field(default_factory=list)
    steps: list[DRPlanStepRead] = Field(default_factory=list)
