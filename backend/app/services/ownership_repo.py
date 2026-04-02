from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.orm_compat import json_dict, str_id, str_id_opt
from app.models import Customer, Department, Site, Tenant
from app.schemas.ownership import (
    CustomerCreate,
    CustomerRead,
    DepartmentCreate,
    DepartmentRead,
    SiteCreate,
    SiteRead,
    TenantCreate,
    TenantRead,
)


def _customer_read(model: Customer) -> CustomerRead:
    return CustomerRead(
        id=str_id(model.id),
        external_ref=model.external_ref,
        name=model.name,
        status=model.status,
        metadata=json_dict(model.metadata_json),
    )


def _site_read(model: Site) -> SiteRead:
    return SiteRead(
        id=str_id(model.id),
        customer_id=str_id(model.customer_id),
        code=model.code,
        name=model.name,
        region=model.region,
        site_role=model.site_role,
        status=model.status,
        metadata=json_dict(model.metadata_json),
    )


def _department_read(model: Department) -> DepartmentRead:
    return DepartmentRead(
        id=str_id(model.id),
        customer_id=str_id(model.customer_id),
        code=model.code,
        name=model.name,
        description=model.description,
        status=model.status,
        metadata=json_dict(model.metadata_json),
    )


def _tenant_read(model: Tenant) -> TenantRead:
    return TenantRead(
        id=str_id(model.id),
        customer_id=str_id(model.customer_id),
        site_id=str_id(model.site_id),
        department_id=str_id_opt(model.department_id),
        name=model.name,
        tenant_type=model.tenant_type,
        status=model.status,
        metadata=json_dict(model.metadata_json),
    )


def list_customers(db: Session) -> list[CustomerRead]:
    return [_customer_read(row) for row in db.scalars(select(Customer).order_by(Customer.name)).all()]


def create_customer(db: Session, payload: CustomerCreate) -> CustomerRead:
    model = Customer(
        external_ref=payload.external_ref,
        name=payload.name,
        status=payload.status,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _customer_read(model)


def list_sites(db: Session) -> list[SiteRead]:
    return [_site_read(row) for row in db.scalars(select(Site).order_by(Site.name)).all()]


def create_site(db: Session, payload: SiteCreate) -> SiteRead:
    model = Site(
        customer_id=payload.customer_id,
        code=payload.code,
        name=payload.name,
        region=payload.region,
        site_role=payload.site_role,
        status=payload.status,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _site_read(model)


def list_departments(db: Session) -> list[DepartmentRead]:
    return [_department_read(row) for row in db.scalars(select(Department).order_by(Department.name)).all()]


def create_department(db: Session, payload: DepartmentCreate) -> DepartmentRead:
    model = Department(
        customer_id=payload.customer_id,
        code=payload.code,
        name=payload.name,
        description=payload.description,
        status=payload.status,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _department_read(model)


def list_tenants(db: Session) -> list[TenantRead]:
    return [_tenant_read(row) for row in db.scalars(select(Tenant).order_by(Tenant.name)).all()]


def create_tenant(db: Session, payload: TenantCreate) -> TenantRead:
    model = Tenant(
        customer_id=payload.customer_id,
        site_id=payload.site_id,
        department_id=payload.department_id,
        name=payload.name,
        tenant_type=payload.tenant_type,
        status=payload.status,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _tenant_read(model)
