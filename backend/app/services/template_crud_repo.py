from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import TemplateDefinition, TemplateInstance
from app.schemas.template_crud import (
    TemplateDefinitionCreate,
    TemplateDefinitionRead,
    TemplateInstanceCreate,
    TemplateInstanceRead,
)


def _definition_read(model: TemplateDefinition) -> TemplateDefinitionRead:
    return TemplateDefinitionRead(
        id=model.id,
        slug=model.slug,
        name=model.name,
        description=model.description,
        category=model.category,
        version=model.version,
        status=model.status,
        owner=model.owner,
        tags=model.tags,
        input_schema=model.input_schema,
        defaults=model.defaults,
        policy_rules=model.policy_rules,
        metadata=model.metadata_json,
    )


def _instance_read(model: TemplateInstance) -> TemplateInstanceRead:
    return TemplateInstanceRead(
        id=model.id,
        template_definition_id=model.template_definition_id,
        customer_id=model.customer_id,
        site_id=model.site_id,
        tenant_id=model.tenant_id,
        name=model.name,
        version=model.version,
        status=model.status,
        inputs=model.inputs,
        metadata=model.metadata_json,
        created_by=model.created_by,
    )


def list_template_definitions(db: Session, category: str | None = None) -> list[TemplateDefinitionRead]:
    query = select(TemplateDefinition)
    if category is not None:
        query = query.where(TemplateDefinition.category == category)
    query = query.order_by(TemplateDefinition.name, TemplateDefinition.version.desc())
    return [_definition_read(row) for row in db.scalars(query).all()]


def create_template_definition(db: Session, payload: TemplateDefinitionCreate) -> TemplateDefinitionRead:
    model = TemplateDefinition(
        slug=payload.slug,
        name=payload.name,
        description=payload.description,
        category=payload.category,
        version=payload.version,
        status=payload.status,
        owner=payload.owner,
        tags=payload.tags,
        input_schema=payload.input_schema,
        defaults=payload.defaults,
        policy_rules=payload.policy_rules,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _definition_read(model)


def get_template_definition(db: Session, template_definition_id: str) -> TemplateDefinitionRead | None:
    model = db.get(TemplateDefinition, template_definition_id)
    if model is None:
        return None
    return _definition_read(model)


def list_template_instances(
    db: Session,
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    template_definition_id: str | None = None,
) -> list[TemplateInstanceRead]:
    query = select(TemplateInstance)
    if customer_id is not None:
        query = query.where(TemplateInstance.customer_id == customer_id)
    if site_id is not None:
        query = query.where(TemplateInstance.site_id == site_id)
    if tenant_id is not None:
        query = query.where(TemplateInstance.tenant_id == tenant_id)
    if template_definition_id is not None:
        query = query.where(TemplateInstance.template_definition_id == template_definition_id)
    query = query.order_by(TemplateInstance.name, TemplateInstance.version.desc())
    return [_instance_read(row) for row in db.scalars(query).all()]


def create_template_instance(db: Session, payload: TemplateInstanceCreate) -> TemplateInstanceRead:
    model = TemplateInstance(
        template_definition_id=payload.template_definition_id,
        customer_id=payload.customer_id,
        site_id=payload.site_id,
        tenant_id=payload.tenant_id,
        name=payload.name,
        version=payload.version,
        status=payload.status,
        inputs=payload.inputs,
        metadata_json=payload.metadata,
        created_by=payload.created_by,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _instance_read(model)


def get_template_instance(db: Session, template_instance_id: str) -> TemplateInstanceRead | None:
    model = db.get(TemplateInstance, template_instance_id)
    if model is None:
        return None
    return _instance_read(model)
