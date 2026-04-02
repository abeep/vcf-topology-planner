from pydantic import BaseModel, Field


class UpgradePlanCreate(BaseModel):
    customer_id: str
    site_id: str
    tenant_id: str
    topology_plan_id: str
    template_definition_id: str | None = None
    name: str
    description: str | None = None
    version: int = 1
    status: str = "draft"
    source_vcf_version: str
    target_vcf_version: str
    maintenance_window: dict = Field(default_factory=dict)
    notes: str | None = None
    metadata: dict = Field(default_factory=dict)
    created_by: str | None = None


class UpgradePlanRead(BaseModel):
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
    source_vcf_version: str
    target_vcf_version: str
    maintenance_window: dict = Field(default_factory=dict)
    notes: str | None = None
    metadata: dict = Field(default_factory=dict)
    created_by: str | None = None


class UpgradePlanComponentCreate(BaseModel):
    topology_node_external_id: str | None = None
    component_type: str
    component_name: str
    current_version: str
    target_version: str
    upgrade_group: str | None = None
    sequence_order: int
    status: str = "planned"
    metadata: dict = Field(default_factory=dict)


class UpgradePlanComponentRead(BaseModel):
    id: str
    topology_node_external_id: str | None = None
    component_type: str
    component_name: str
    current_version: str
    target_version: str
    upgrade_group: str | None = None
    sequence_order: int
    status: str
    metadata: dict = Field(default_factory=dict)


class UpgradePlanStepCreate(BaseModel):
    component_id: str | None = None
    external_id: str
    step_name: str
    step_type: str
    sequence_order: int
    instructions: str
    target_node_ids: list[str] = Field(default_factory=list)
    prerequisite_step_ids: list[str] = Field(default_factory=list)
    manual_approval_required: bool = False
    estimated_duration_minutes: int | None = None
    rollback_instructions: str | None = None
    metadata: dict = Field(default_factory=dict)


class UpgradePlanStepRead(BaseModel):
    id: str
    component_id: str | None = None
    external_id: str
    step_name: str
    step_type: str
    sequence_order: int
    instructions: str
    target_node_ids: list[str] = Field(default_factory=list)
    prerequisite_step_ids: list[str] = Field(default_factory=list)
    manual_approval_required: bool
    estimated_duration_minutes: int | None = None
    rollback_instructions: str | None = None
    metadata: dict = Field(default_factory=dict)


class UpgradePlanDetail(UpgradePlanRead):
    components: list[UpgradePlanComponentRead] = Field(default_factory=list)
    steps: list[UpgradePlanStepRead] = Field(default_factory=list)
