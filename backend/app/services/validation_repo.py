from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ValidationIssue, ValidationRun
from app.schemas.validation_crud import (
    ValidationIssueCreate,
    ValidationIssueRead,
    ValidationRunCreate,
    ValidationRunDetail,
    ValidationRunRead,
)


def _run_read(model: ValidationRun) -> ValidationRunRead:
    return ValidationRunRead(
        id=model.id,
        customer_id=model.customer_id,
        site_id=model.site_id,
        tenant_id=model.tenant_id,
        topology_plan_id=model.topology_plan_id,
        dr_plan_id=model.dr_plan_id,
        upgrade_plan_id=model.upgrade_plan_id,
        validation_scope=model.validation_scope,
        status=model.status,
        summary=model.summary,
        created_at=model.created_at,
        completed_at=model.completed_at,
    )


def _issue_read(model: ValidationIssue) -> ValidationIssueRead:
    return ValidationIssueRead(
        id=model.id,
        severity=model.severity,
        code=model.code,
        node_external_id=model.node_external_id,
        edge_external_id=model.edge_external_id,
        message=model.message,
        remediation=model.remediation,
        metadata=model.metadata_json,
    )


def list_validation_runs(
    db: Session,
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    topology_plan_id: str | None = None,
    dr_plan_id: str | None = None,
    upgrade_plan_id: str | None = None,
) -> list[ValidationRunRead]:
    query = select(ValidationRun)
    if customer_id is not None:
        query = query.where(ValidationRun.customer_id == customer_id)
    if site_id is not None:
        query = query.where(ValidationRun.site_id == site_id)
    if tenant_id is not None:
        query = query.where(ValidationRun.tenant_id == tenant_id)
    if topology_plan_id is not None:
        query = query.where(ValidationRun.topology_plan_id == topology_plan_id)
    if dr_plan_id is not None:
        query = query.where(ValidationRun.dr_plan_id == dr_plan_id)
    if upgrade_plan_id is not None:
        query = query.where(ValidationRun.upgrade_plan_id == upgrade_plan_id)
    query = query.order_by(ValidationRun.created_at.desc())
    return [_run_read(row) for row in db.scalars(query).all()]


def create_validation_run(db: Session, payload: ValidationRunCreate) -> ValidationRunRead:
    model = ValidationRun(
        customer_id=payload.customer_id,
        site_id=payload.site_id,
        tenant_id=payload.tenant_id,
        topology_plan_id=payload.topology_plan_id,
        dr_plan_id=payload.dr_plan_id,
        upgrade_plan_id=payload.upgrade_plan_id,
        validation_scope=payload.validation_scope,
        status=payload.status,
        summary=payload.summary,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _run_read(model)


def get_validation_run(db: Session, validation_run_id: str) -> ValidationRunDetail | None:
    model = db.get(ValidationRun, validation_run_id)
    if model is None:
        return None

    issues = db.scalars(
        select(ValidationIssue).where(ValidationIssue.validation_run_id == validation_run_id).order_by(ValidationIssue.created_at)
    ).all()

    return ValidationRunDetail(
        **_run_read(model).model_dump(),
        issues=[_issue_read(issue) for issue in issues],
    )


def list_validation_issues(db: Session, validation_run_id: str) -> list[ValidationIssueRead]:
    issues = db.scalars(
        select(ValidationIssue).where(ValidationIssue.validation_run_id == validation_run_id).order_by(ValidationIssue.created_at)
    ).all()
    return [_issue_read(issue) for issue in issues]


def create_validation_issue(
    db: Session, validation_run_id: str, payload: ValidationIssueCreate
) -> ValidationIssueRead:
    model = ValidationIssue(
        validation_run_id=validation_run_id,
        severity=payload.severity,
        code=payload.code,
        node_external_id=payload.node_external_id,
        edge_external_id=payload.edge_external_id,
        message=payload.message,
        remediation=payload.remediation,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _issue_read(model)
