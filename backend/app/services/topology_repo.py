from __future__ import annotations

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.core.orm_compat import json_dict, json_list, str_id, str_id_opt
from app.models import TopologyEdge, TopologyNode, TopologyPlan
from app.schemas.topology_crud import (
    TopologyEdgeCreate,
    TopologyEdgeRead,
    TopologyEdgeUpdate,
    TopologyNodeCreate,
    TopologyNodeRead,
    TopologyNodeUpdate,
    TopologyPlanCreate,
    TopologyPlanDetail,
    TopologyPlanRead,
    TopologyPlanUpdate,
)


def _plan_read(model: TopologyPlan) -> TopologyPlanRead:
    return TopologyPlanRead(
        id=str_id(model.id),
        customer_id=str_id(model.customer_id),
        site_id=str_id(model.site_id),
        tenant_id=str_id(model.tenant_id),
        name=model.name,
        description=model.description,
        version=int(model.version),
        status=model.status,
        source_type=model.source_type,
        template_definition_id=str_id_opt(model.template_definition_id),
        template_instance_id=str_id_opt(model.template_instance_id),
        created_by=model.created_by,
        tags=json_list(model.tags),
        metadata=json_dict(model.metadata_json),
    )


def _node_read(model: TopologyNode) -> TopologyNodeRead:
    return TopologyNodeRead(
        id=str_id(model.id),
        external_id=model.external_id,
        type=model.type,
        name=model.name,
        site_ref=str_id_opt(model.site_ref),
        tenant_ref=str_id_opt(model.tenant_ref),
        parent_external_id=model.parent_external_id,
        properties=json_dict(model.properties),
        metadata=json_dict(model.metadata_json),
        position_x=float(model.position_x) if model.position_x is not None else None,
        position_y=float(model.position_y) if model.position_y is not None else None,
    )


def _edge_read(model: TopologyEdge) -> TopologyEdgeRead:
    return TopologyEdgeRead(
        id=str_id(model.id),
        external_id=model.external_id,
        type=model.type,
        source_external_id=model.source_external_id,
        target_external_id=model.target_external_id,
        properties=json_dict(model.properties),
        metadata=json_dict(model.metadata_json),
    )


def list_topology_plans(
    db: Session,
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
) -> list[TopologyPlanRead]:
    query = select(TopologyPlan)
    if customer_id is not None:
        query = query.where(TopologyPlan.customer_id == customer_id)
    if site_id is not None:
        query = query.where(TopologyPlan.site_id == site_id)
    if tenant_id is not None:
        query = query.where(TopologyPlan.tenant_id == tenant_id)

    query = query.order_by(TopologyPlan.name)
    return [_plan_read(row) for row in db.scalars(query).all()]


def create_topology_plan(db: Session, payload: TopologyPlanCreate) -> TopologyPlanRead:
    model = TopologyPlan(
        customer_id=payload.customer_id,
        site_id=payload.site_id,
        tenant_id=payload.tenant_id,
        name=payload.name,
        description=payload.description,
        version=payload.version,
        status=payload.status,
        source_type=payload.source_type,
        template_definition_id=payload.template_definition_id,
        template_instance_id=payload.template_instance_id,
        created_by=payload.created_by,
        tags=payload.tags,
        metadata_json=payload.metadata,
    )
    db.add(model)
    db.commit()
    db.refresh(model)
    return _plan_read(model)


def get_topology_plan(db: Session, plan_id: str) -> TopologyPlanDetail | None:
    model = db.get(TopologyPlan, plan_id)
    if model is None:
        return None

    nodes = db.scalars(select(TopologyNode).where(TopologyNode.topology_plan_id == plan_id).order_by(TopologyNode.name)).all()
    edges = db.scalars(select(TopologyEdge).where(TopologyEdge.topology_plan_id == plan_id).order_by(TopologyEdge.external_id)).all()

    base = _plan_read(model)
    return TopologyPlanDetail(
        **base.model_dump(),
        nodes=[_node_read(node) for node in nodes],
        edges=[_edge_read(edge) for edge in edges],
    )


def list_topology_plan_details(
    db: Session,
    customer_id: str,
    site_id: str,
    tenant_id: str,
) -> list[TopologyPlanDetail]:
    plans = db.scalars(
        select(TopologyPlan)
        .where(TopologyPlan.customer_id == customer_id)
        .where(TopologyPlan.site_id == site_id)
        .where(TopologyPlan.tenant_id == tenant_id)
        .order_by(TopologyPlan.name)
    ).all()

    details: list[TopologyPlanDetail] = []
    for plan in plans:
        nodes = db.scalars(
            select(TopologyNode).where(TopologyNode.topology_plan_id == plan.id).order_by(TopologyNode.name)
        ).all()
        edges = db.scalars(
            select(TopologyEdge).where(TopologyEdge.topology_plan_id == plan.id).order_by(TopologyEdge.external_id)
        ).all()
        details.append(
            TopologyPlanDetail(
                **_plan_read(plan).model_dump(),
                nodes=[_node_read(node) for node in nodes],
                edges=[_edge_read(edge) for edge in edges],
            )
        )
    return details


def list_topology_nodes(db: Session, plan_id: str) -> list[TopologyNodeRead]:
    nodes = db.scalars(select(TopologyNode).where(TopologyNode.topology_plan_id == plan_id).order_by(TopologyNode.name)).all()
    return [_node_read(node) for node in nodes]


def create_topology_node(db: Session, plan_id: str, payload: TopologyNodeCreate) -> TopologyNodeRead:
    model = TopologyNode(
        topology_plan_id=plan_id,
        external_id=payload.external_id,
        type=payload.type,
        name=payload.name,
        site_ref=payload.site_ref,
        tenant_ref=payload.tenant_ref,
        parent_external_id=payload.parent_external_id,
        properties=payload.properties,
        metadata_json=payload.metadata,
        position_x=payload.position_x,
        position_y=payload.position_y,
    )
    db.add(model)
    if payload.parent_external_id is not None and payload.type != "datacenter":
        _add_contains_edge(db, plan_id, payload.parent_external_id, payload.external_id)
    _bump_plan_version(db, plan_id)
    db.commit()
    db.refresh(model)
    return _node_read(model)


def list_topology_edges(db: Session, plan_id: str) -> list[TopologyEdgeRead]:
    edges = db.scalars(select(TopologyEdge).where(TopologyEdge.topology_plan_id == plan_id).order_by(TopologyEdge.external_id)).all()
    return [_edge_read(edge) for edge in edges]


def create_topology_edge(db: Session, plan_id: str, payload: TopologyEdgeCreate) -> TopologyEdgeRead:
    model = TopologyEdge(
        topology_plan_id=plan_id,
        external_id=payload.external_id,
        type=payload.type,
        source_external_id=payload.source_external_id,
        target_external_id=payload.target_external_id,
        properties=payload.properties,
        metadata_json=payload.metadata,
    )
    db.add(model)
    _bump_plan_version(db, plan_id)
    db.commit()
    db.refresh(model)
    return _edge_read(model)


def _bump_plan_version(db: Session, plan_id: str) -> None:
    plan = db.get(TopologyPlan, plan_id)
    if plan is not None:
        plan.version = int(plan.version or 1) + 1


def _contains_edge_external_id(parent_external_id: str, child_external_id: str) -> str:
    return f"contains-{parent_external_id}-{child_external_id}"


def _add_contains_edge(db: Session, plan_id: str, parent_external_id: str, child_external_id: str) -> None:
    db.add(
        TopologyEdge(
            topology_plan_id=plan_id,
            external_id=_contains_edge_external_id(parent_external_id, child_external_id),
            type="contains",
            source_external_id=parent_external_id,
            target_external_id=child_external_id,
            properties={},
            metadata_json={},
        )
    )


def _delete_contains_edges_to_child(db: Session, plan_id: str, child_external_id: str) -> None:
    db.execute(
        delete(TopologyEdge).where(
            TopologyEdge.topology_plan_id == plan_id,
            TopologyEdge.type == "contains",
            TopologyEdge.target_external_id == child_external_id,
        )
    )


def update_topology_plan(db: Session, plan_id: str, payload: TopologyPlanUpdate) -> TopologyPlanRead | None:
    plan = db.get(TopologyPlan, plan_id)
    if plan is None:
        return None
    data = payload.model_dump(exclude_unset=True)
    if not data:
        db.refresh(plan)
        return _plan_read(plan)
    for key, value in data.items():
        if key == "metadata":
            plan.metadata_json = value
        else:
            setattr(plan, key, value)
    _bump_plan_version(db, plan_id)
    db.commit()
    db.refresh(plan)
    return _plan_read(plan)


def delete_topology_plan(db: Session, plan_id: str) -> bool:
    plan = db.get(TopologyPlan, plan_id)
    if plan is None:
        return False
    db.delete(plan)
    db.commit()
    return True


def update_topology_node(db: Session, plan_id: str, node_id: str, payload: TopologyNodeUpdate) -> TopologyNodeRead | None:
    node = db.get(TopologyNode, node_id)
    if node is None or node.topology_plan_id != plan_id:
        return None
    data = payload.model_dump(exclude_unset=True)
    if not data:
        return _node_read(node)
    hierarchy_affected = "parent_external_id" in data or "type" in data
    for key, value in data.items():
        if key == "metadata":
            node.metadata_json = value
        else:
            setattr(node, key, value)
    if hierarchy_affected:
        _delete_contains_edges_to_child(db, plan_id, node.external_id)
        if node.parent_external_id is not None and node.type != "datacenter":
            _add_contains_edge(db, plan_id, node.parent_external_id, node.external_id)
    _bump_plan_version(db, plan_id)
    db.commit()
    db.refresh(node)
    return _node_read(node)


def delete_topology_node(db: Session, plan_id: str, node_id: str) -> bool:
    node = db.get(TopologyNode, node_id)
    if node is None or node.topology_plan_id != plan_id:
        return False
    external_id = node.external_id
    db.execute(
        delete(TopologyEdge).where(
            TopologyEdge.topology_plan_id == plan_id,
            or_(
                TopologyEdge.source_external_id == external_id,
                TopologyEdge.target_external_id == external_id,
            ),
        )
    )
    db.delete(node)
    _bump_plan_version(db, plan_id)
    db.commit()
    return True


def update_topology_edge(db: Session, plan_id: str, edge_id: str, payload: TopologyEdgeUpdate) -> TopologyEdgeRead | None:
    edge = db.get(TopologyEdge, edge_id)
    if edge is None or edge.topology_plan_id != plan_id:
        return None
    data = payload.model_dump(exclude_unset=True)
    if not data:
        return _edge_read(edge)
    for key, value in data.items():
        if key == "metadata":
            edge.metadata_json = value
        else:
            setattr(edge, key, value)
    _bump_plan_version(db, plan_id)
    db.commit()
    db.refresh(edge)
    return _edge_read(edge)


def delete_topology_edge(db: Session, plan_id: str, edge_id: str) -> bool:
    edge = db.get(TopologyEdge, edge_id)
    if edge is None or edge.topology_plan_id != plan_id:
        return False
    db.delete(edge)
    _bump_plan_version(db, plan_id)
    db.commit()
    return True
