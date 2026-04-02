from pydantic import BaseModel, Field


class TemplateDefinitionCreate(BaseModel):
    slug: str
    name: str
    description: str | None = None
    category: str
    version: int = 1
    status: str = "draft"
    owner: str | None = None
    tags: list[str] = Field(default_factory=list)
    input_schema: dict = Field(default_factory=dict)
    defaults: dict = Field(default_factory=dict)
    policy_rules: dict = Field(default_factory=dict)
    metadata: dict = Field(default_factory=dict)


class TemplateDefinitionRead(BaseModel):
    id: str
    slug: str
    name: str
    description: str | None = None
    category: str
    version: int
    status: str
    owner: str | None = None
    tags: list[str] = Field(default_factory=list)
    input_schema: dict = Field(default_factory=dict)
    defaults: dict = Field(default_factory=dict)
    policy_rules: dict = Field(default_factory=dict)
    metadata: dict = Field(default_factory=dict)


class TemplateInstanceCreate(BaseModel):
    template_definition_id: str
    customer_id: str
    site_id: str
    tenant_id: str
    name: str
    version: int = 1
    status: str = "draft"
    inputs: dict = Field(default_factory=dict)
    metadata: dict = Field(default_factory=dict)
    created_by: str | None = None


class TemplateInstanceRead(BaseModel):
    id: str
    template_definition_id: str
    customer_id: str
    site_id: str
    tenant_id: str
    name: str
    version: int
    status: str
    inputs: dict = Field(default_factory=dict)
    metadata: dict = Field(default_factory=dict)
    created_by: str | None = None
