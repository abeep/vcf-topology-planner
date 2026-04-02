from pydantic import BaseModel, Field


class CustomerCreate(BaseModel):
    external_ref: str | None = None
    name: str
    status: str = "active"
    metadata: dict = Field(default_factory=dict)


class CustomerRead(BaseModel):
    id: str
    external_ref: str | None = None
    name: str
    status: str
    metadata: dict = Field(default_factory=dict)


class SiteCreate(BaseModel):
    customer_id: str
    code: str
    name: str
    region: str | None = None
    site_role: str | None = None
    status: str = "active"
    metadata: dict = Field(default_factory=dict)


class SiteRead(BaseModel):
    id: str
    customer_id: str
    code: str
    name: str
    region: str | None = None
    site_role: str | None = None
    status: str
    metadata: dict = Field(default_factory=dict)


class DepartmentCreate(BaseModel):
    customer_id: str
    code: str
    name: str
    description: str | None = None
    status: str = "active"
    metadata: dict = Field(default_factory=dict)


class DepartmentRead(BaseModel):
    id: str
    customer_id: str
    code: str
    name: str
    description: str | None = None
    status: str
    metadata: dict = Field(default_factory=dict)


class TenantCreate(BaseModel):
    customer_id: str
    site_id: str
    department_id: str | None = None
    name: str
    tenant_type: str
    status: str = "active"
    metadata: dict = Field(default_factory=dict)


class TenantRead(BaseModel):
    id: str
    customer_id: str
    site_id: str
    department_id: str | None = None
    name: str
    tenant_type: str
    status: str
    metadata: dict = Field(default_factory=dict)
