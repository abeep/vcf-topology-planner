from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import DRPlan, DRPlanGroup, DRPlanStep
from app.schemas.dr_crud import (
    DRPlanCreate,
    DRPlanDetail,
    DRPlanGroupCreate,
    DRPlanGroupRead,
    DRPlanRead,
    DRPlanStepCreate,
    DRPlanStepRead,
)


def _plan_read(model: DRPlan) -> DRPlanRead:
    return DRPlanRead(
        id=model.id,
        customer_id=model.customer_id,
        site_id=model.site_id,
        tenant_id=model.tenant_id,
        topology_plan_id=model.topology_plan_id,
        template_definition_id=model.template_definition_id,
        name=model.name,
        description=model.description,
        version=model.version,
        status=model.status,
        source_site_id=model.source_site_id,
        target_site_id=model.target_site_id,
        rpo_target_minutes=model.rpo_target_minutes,
        rto_target_minutes=model.rto_target_minutes,
        failback_mode=model.failback_mode,
        notes=model.notes,
        tags=model.tags,
        metadata=model.metadata_json,
        created_by=model.created_by,
    )


def _group_read(model: DRPlanGroup) -> DRPlanGroupRead:
    return DRPlanGroupRead(
        id=model.id,
        external_id=model.external_id,
        name=model.name,
        sequence_order=model.sequence_order,
        group_type=model.group_type,
        protected_node_ids=model.protected_node_ids,
        metadata=model.metadata_json,
    )


def _step_read(model: DRPlanStep) -> DRPlanStepRead:
    return DRPlanStepRead(
        id=model.id,
        dr_plan_group_id=model.dr_plan_group_id,
        external_id=model.external_id,
        stage_name=model.stage_name,
        sequence_order=model.sequence_order,
        step_type=model.step_type,
        action=model.action,
        target_node_ids=model.target_node_ids,
        manual_approval_required=model.manual_approval_required,
        estimated_duration_minutes=model.estimated_duration_minutes,
        metadata=model.metadata_json,
    )


def list_dr_plans(
    db: Session,
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    topology_plan_id: str | None = None,
) -> list[DRPlanRead]:
    query = select(DRPlan)
    if customer_id is not None:
        query = query.where(DRPlan.customer_id == customer_id)
    if site_id is not None:
        query = query.where(DRPlan.site_id == site_id)
    if tenant_id is not None:
        query = query.where(DRPlan.tenant_id == tenant_id)
    if topology_plan_id is not None:
        query = query.where(DRPlan.topology_plan_id == topology_plan_id)
    query = query.order_by(DRPlan.name, DRPlan.version.desc())
    return [_plan_read(row) for row in db.scalars(query).all()]


def create_dr_plan(db: Session, payload: DRPlanCreate) -> DRPlanRead:
    model = DRPlan(
        customer_id=payload.customer_id,
        site_id=payload.site_id,
        tenant_id=payload.tenant_id,
        topology_plan_id=payload.topology_plan_id,
        template_definition_id=payload.template_definition_id,
        name=payload.name,
        description=payload.description,
        version=payload.version,
        status=payload.status,
        source_site_id=payload.source_site_id,
        target_site_id=payload.target_site_id,
        rpo_target_minutes=payload.rpo_target_minutes,
        rto_target_minutes=payload.rto_target_minutes,
        failback_mode=payload.failback_mode,
        notes=payload.notes,
        tags=payload.tags,
        metadata_json=payload.metadata,
        created_by=payload.created_by,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _plan_read(model)


def get_dr_plan(db: Session, dr_plan_id: str) -> DRPlanDetail | None:
    model = db.get(DRPlan, dr_plan_id)
    if model is None:
        return None

    groups = db.scalars(
        select(DRPlanGroup).where(DRPlanGroup.dr_plan_id == dr_plan_id).order_by(DRPlanGroup.sequence_order)
    ).all()
    steps = db.scalars(
        select(DRPlanStep).where(DRPlanStep.dr_plan_id == dr_plan_id).order_by(DRPlanStep.sequence_order)
    ).all()

    return DRPlanDetail(
        **_plan_read(model).model_dump(),
        groups=[_group_read(group) for group in groups],
        steps=[_step_read(step) for step in steps],
    )


def list_dr_plan_groups(db: Session, dr_plan_id: str) -> list[DRPlanGroupRead]:
    groups = db.scalars(
        select(DRPlanGroup).where(DRPlanGroup.dr_plan_id == dr_plan_id).order_by(DRPlanGroup.sequence_order)
    ).all()
    return [_group_read(group) for group in groups]


def create_dr_plan_group(db: Session, dr_plan_id: str, payload: DRPlanGroupCreate) -> DRPlanGroupRead:
    model = DRPlanGroup(
        dr_plan_id=dr_plan_id,
        external_id=payload.external_id,
        name=payload.name,
        sequence_order=payload.sequence_order,
        group_type=payload.group_type,
        protected_node_ids=payload.protected_node_ids,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _group_read(model)


def list_dr_plan_steps(db: Session, dr_plan_id: str) -> list[DRPlanStepRead]:
    steps = db.scalars(
        select(DRPlanStep).where(DRPlanStep.dr_plan_id == dr_plan_id).order_by(DRPlanStep.sequence_order)
    ).all()
    return [_step_read(step) for step in steps]


def create_dr_plan_step(db: Session, dr_plan_id: str, payload: DRPlanStepCreate) -> DRPlanStepRead:
    model = DRPlanStep(
        dr_plan_id=dr_plan_id,
        dr_plan_group_id=payload.dr_plan_group_id,
        external_id=payload.external_id,
        stage_name=payload.stage_name,
        sequence_order=payload.sequence_order,
        step_type=payload.step_type,
        action=payload.action,
        target_node_ids=payload.target_node_ids,
        manual_approval_required=payload.manual_approval_required,
        estimated_duration_minutes=payload.estimated_duration_minutes,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _step_read(model)


def delete_dr_plan(db: Session, dr_plan_id: str) -> bool:
    model = db.get(DRPlan, dr_plan_id)
    if model is None:
        return False
    db.delete(model)
    db.commit()
    return True
