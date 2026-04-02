from pydantic import BaseModel, Field


class TopologyPlanCreate(BaseModel):
    customer_id: str
    site_id: str
    tenant_id: str
    name: str
    description: str | None = None
    version: int = 1
    status: str = "draft"
    source_type: str
    template_definition_id: str | None = None
    template_instance_id: str | None = None
    created_by: str | None = None
    tags: list = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)


class TopologyPlanRead(BaseModel):
    id: str
    customer_id: str
    site_id: str
    tenant_id: str
    name: str
    description: str | None = None
    version: int
    status: str
    source_type: str
    template_definition_id: str | None = None
    template_instance_id: str | None = None
    created_by: str | None = None
    tags: list = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)


class TopologyNodeCreate(BaseModel):
    external_id: str
    type: str
    name: str
    site_ref: str | None = None
    tenant_ref: str | None = None
    parent_external_id: str | None = None
    properties: dict = Field(default_factory=dict)
    metadata: dict = Field(default_factory=dict)
    position_x: float | None = None
    position_y: float | None = None


class TopologyNodeRead(BaseModel):
    id: str
    external_id: str
    type: str
    name: str
    site_ref: str | None = None
    tenant_ref: str | None = None
    parent_external_id: str | None = None
    properties: dict = Field(default_factory=dict)
    metadata: dict = Field(default_factory=dict)
    position_x: float | None = None
    position_y: float | None = None


class TopologyEdgeCreate(BaseModel):
    external_id: str
    type: str
    source_external_id: str
    target_external_id: str
    properties: dict = Field(default_factory=dict)
    metadata: dict = Field(default_factory=dict)


class TopologyEdgeRead(BaseModel):
    id: str
    external_id: str
    type: str
    source_external_id: str
    target_external_id: str
    properties: dict = Field(default_factory=dict)
    metadata: dict = Field(default_factory=dict)


class TopologyPlanDetail(TopologyPlanRead):
    nodes: list[TopologyNodeRead] = Field(default_factory=list)
    edges: list[TopologyEdgeRead] = Field(default_factory=list)


class TopologyPlanUpdate(BaseModel):
    """Partial update; omitted fields are left unchanged. Successful update increments `version`."""

    name: str | None = None
    description: str | None = None
    status: str | None = None
    tags: list | None = None
    metadata: dict | None = None
    created_by: str | None = None


class TopologyNodeUpdate(BaseModel):
    """Partial update by internal node id; omitted fields are left unchanged. Increments plan `version`."""

    type: str | None = None
    name: str | None = None
    site_ref: str | None = None
    tenant_ref: str | None = None
    parent_external_id: str | None = None
    properties: dict | None = None
    metadata: dict | None = None
    position_x: float | None = None
    position_y: float | None = None


class TopologyEdgeUpdate(BaseModel):
    """Partial update by internal edge id; omitted fields are left unchanged. Increments plan `version`."""

    type: str | None = None
    source_external_id: str | None = None
    target_external_id: str | None = None
    properties: dict | None = None
    metadata: dict | None = None

