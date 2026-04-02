from datetime import datetime

from pydantic import BaseModel, Field


class ValidationRunCreate(BaseModel):
    customer_id: str
    site_id: str
    tenant_id: str
    topology_plan_id: str
    dr_plan_id: str | None = None
    upgrade_plan_id: str | None = None
    validation_scope: str
    status: str
    summary: dict = Field(default_factory=dict)


class ValidationRunRead(BaseModel):
    id: str
    customer_id: str
    site_id: str
    tenant_id: str
    topology_plan_id: str
    dr_plan_id: str | None = None
    upgrade_plan_id: str | None = None
    validation_scope: str
    status: str
    summary: dict = Field(default_factory=dict)
    created_at: datetime
    completed_at: datetime | None = None


class ValidationIssueCreate(BaseModel):
    severity: str
    code: str
    node_external_id: str | None = None
    edge_external_id: str | None = None
    message: str
    remediation: str | None = None
    metadata: dict = Field(default_factory=dict)


class ValidationIssueRead(BaseModel):
    id: str
    severity: str
    code: str
    node_external_id: str | None = None
    edge_external_id: str | None = None
    message: str
    remediation: str | None = None
    metadata: dict = Field(default_factory=dict)


class ValidationRunDetail(ValidationRunRead):
    issues: list[ValidationIssueRead] = Field(default_factory=list)
