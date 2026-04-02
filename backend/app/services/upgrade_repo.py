from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import UpgradePlan, UpgradePlanComponent, UpgradePlanStep
from app.schemas.upgrade_crud import (
    UpgradePlanComponentCreate,
    UpgradePlanComponentRead,
    UpgradePlanCreate,
    UpgradePlanDetail,
    UpgradePlanRead,
    UpgradePlanStepCreate,
    UpgradePlanStepRead,
)


def _plan_read(model: UpgradePlan) -> UpgradePlanRead:
    return UpgradePlanRead(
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
        source_vcf_version=model.source_vcf_version,
        target_vcf_version=model.target_vcf_version,
        maintenance_window=model.maintenance_window,
        notes=model.notes,
        metadata=model.metadata_json,
        created_by=model.created_by,
    )


def _component_read(model: UpgradePlanComponent) -> UpgradePlanComponentRead:
    return UpgradePlanComponentRead(
        id=model.id,
        topology_node_external_id=model.topology_node_external_id,
        component_type=model.component_type,
        component_name=model.component_name,
        current_version=model.current_version,
        target_version=model.target_version,
        upgrade_group=model.upgrade_group,
        sequence_order=model.sequence_order,
        status=model.status,
        metadata=model.metadata_json,
    )


def _step_read(model: UpgradePlanStep) -> UpgradePlanStepRead:
    return UpgradePlanStepRead(
        id=model.id,
        component_id=model.component_id,
        external_id=model.external_id,
        step_name=model.step_name,
        step_type=model.step_type,
        sequence_order=model.sequence_order,
        instructions=model.instructions,
        target_node_ids=model.target_node_ids,
        prerequisite_step_ids=model.prerequisite_step_ids,
        manual_approval_required=model.manual_approval_required,
        estimated_duration_minutes=model.estimated_duration_minutes,
        rollback_instructions=model.rollback_instructions,
        metadata=model.metadata_json,
    )


def list_upgrade_plans(
    db: Session,
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    topology_plan_id: str | None = None,
) -> list[UpgradePlanRead]:
    query = select(UpgradePlan)
    if customer_id is not None:
        query = query.where(UpgradePlan.customer_id == customer_id)
    if site_id is not None:
        query = query.where(UpgradePlan.site_id == site_id)
    if tenant_id is not None:
        query = query.where(UpgradePlan.tenant_id == tenant_id)
    if topology_plan_id is not None:
        query = query.where(UpgradePlan.topology_plan_id == topology_plan_id)
    query = query.order_by(UpgradePlan.name, UpgradePlan.version.desc())
    return [_plan_read(row) for row in db.scalars(query).all()]


def create_upgrade_plan(db: Session, payload: UpgradePlanCreate) -> UpgradePlanRead:
    model = UpgradePlan(
        customer_id=payload.customer_id,
        site_id=payload.site_id,
        tenant_id=payload.tenant_id,
        topology_plan_id=payload.topology_plan_id,
        template_definition_id=payload.template_definition_id,
        name=payload.name,
        description=payload.description,
        version=payload.version,
        status=payload.status,
        source_vcf_version=payload.source_vcf_version,
        target_vcf_version=payload.target_vcf_version,
        maintenance_window=payload.maintenance_window,
        notes=payload.notes,
        metadata_json=payload.metadata,
        created_by=payload.created_by,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _plan_read(model)


def get_upgrade_plan(db: Session, upgrade_plan_id: str) -> UpgradePlanDetail | None:
    model = db.get(UpgradePlan, upgrade_plan_id)
    if model is None:
        return None

    components = db.scalars(
        select(UpgradePlanComponent)
        .where(UpgradePlanComponent.upgrade_plan_id == upgrade_plan_id)
        .order_by(UpgradePlanComponent.sequence_order, UpgradePlanComponent.component_name)
    ).all()
    steps = db.scalars(
        select(UpgradePlanStep)
        .where(UpgradePlanStep.upgrade_plan_id == upgrade_plan_id)
        .order_by(UpgradePlanStep.sequence_order)
    ).all()

    return UpgradePlanDetail(
        **_plan_read(model).model_dump(),
        components=[_component_read(component) for component in components],
        steps=[_step_read(step) for step in steps],
    )


def list_upgrade_plan_components(db: Session, upgrade_plan_id: str) -> list[UpgradePlanComponentRead]:
    components = db.scalars(
        select(UpgradePlanComponent)
        .where(UpgradePlanComponent.upgrade_plan_id == upgrade_plan_id)
        .order_by(UpgradePlanComponent.sequence_order, UpgradePlanComponent.component_name)
    ).all()
    return [_component_read(component) for component in components]


def create_upgrade_plan_component(
    db: Session, upgrade_plan_id: str, payload: UpgradePlanComponentCreate
) -> UpgradePlanComponentRead:
    model = UpgradePlanComponent(
        upgrade_plan_id=upgrade_plan_id,
        topology_node_external_id=payload.topology_node_external_id,
        component_type=payload.component_type,
        component_name=payload.component_name,
        current_version=payload.current_version,
        target_version=payload.target_version,
        upgrade_group=payload.upgrade_group,
        sequence_order=payload.sequence_order,
        status=payload.status,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _component_read(model)


def list_upgrade_plan_steps(db: Session, upgrade_plan_id: str) -> list[UpgradePlanStepRead]:
    steps = db.scalars(
        select(UpgradePlanStep)
        .where(UpgradePlanStep.upgrade_plan_id == upgrade_plan_id)
        .order_by(UpgradePlanStep.sequence_order)
    ).all()
    return [_step_read(step) for step in steps]


def create_upgrade_plan_step(db: Session, upgrade_plan_id: str, payload: UpgradePlanStepCreate) -> UpgradePlanStepRead:
    model = UpgradePlanStep(
        upgrade_plan_id=upgrade_plan_id,
        component_id=payload.component_id,
        external_id=payload.external_id,
        step_name=payload.step_name,
        step_type=payload.step_type,
        sequence_order=payload.sequence_order,
        instructions=payload.instructions,
        target_node_ids=payload.target_node_ids,
        prerequisite_step_ids=payload.prerequisite_step_ids,
        manual_approval_required=payload.manual_approval_required,
        estimated_duration_minutes=payload.estimated_duration_minutes,
        rollback_instructions=payload.rollback_instructions,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _step_read(model)
