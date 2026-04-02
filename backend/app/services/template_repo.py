from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import TemplateDefinition, TemplateInstance, TopologyEdge, TopologyNode, TopologyPlan
from app.schemas.template import TemplateApplyRequest, TemplateApplyResponse
from app.services.template_generator import generate_template_preview
from app.services.topology_repo import get_topology_plan


def apply_template_to_topology(db: Session, payload: TemplateApplyRequest) -> TemplateApplyResponse:
    template_definition = db.get(TemplateDefinition, payload.template_definition_id)
    if template_definition is None:
        raise ValueError("Template definition not found")
    if template_definition.category != "topology":
        raise ValueError("Only topology templates can be applied to create topology plans")

    preview = generate_template_preview(payload.template)
    template_instance_name = payload.template_instance_name or f"{payload.topology_name} Template Instance"

    template_instance = TemplateInstance(
        template_definition_id=payload.template_definition_id,
        customer_id=payload.customer_id,
        site_id=payload.site_id,
        tenant_id=payload.tenant_id,
        name=template_instance_name,
        version=payload.version,
        status="generated",
        inputs=payload.template.model_dump(),
        metadata_json={
            **payload.metadata,
            "generated_from_template": True,
            "template_slug": template_definition.slug,
        },
        created_by=payload.created_by,
    )
    db.add(template_instance)
    db.flush()

    topology_plan = TopologyPlan(
        customer_id=payload.customer_id,
        site_id=payload.site_id,
        tenant_id=payload.tenant_id,
        name=payload.topology_name,
        description=payload.topology_description,
        version=payload.version,
        status="draft",
        source_type="template",
        template_definition_id=payload.template_definition_id,
        template_instance_id=template_instance.id,
        created_by=payload.created_by,
        tags=payload.tags,
        metadata_json={
            **payload.metadata,
            "generated_from_template": True,
            "template_slug": template_definition.slug,
        },
    )
    db.add(topology_plan)
    db.flush()

    nodes = []
    for node in preview.graph.nodes:
        properties = {"generated_datacenter_key": node.site_id} if node.site_id is not None else {}
        nodes.append(
            TopologyNode(
                topology_plan_id=topology_plan.id,
                external_id=node.id,
                type=node.type,
                name=node.name,
                site_ref=payload.site_id,
                tenant_ref=payload.tenant_id,
                parent_external_id=node.parent_id,
                properties=properties,
                metadata_json={**node.metadata, "generated": True},
            )
        )
    db.add_all(nodes)

    edges = [
        TopologyEdge(
            topology_plan_id=topology_plan.id,
            external_id=edge.id,
            type=edge.type,
            source_external_id=edge.source,
            target_external_id=edge.target,
            properties={},
            metadata_json={"generated": True},
        )
        for edge in preview.graph.edges
    ]
    db.add_all(edges)

    db.commit()

    persisted_plan = get_topology_plan(db, topology_plan.id)
    if persisted_plan is None:
        raise ValueError("Topology plan was created but could not be loaded")

    return TemplateApplyResponse(
        template_instance_id=template_instance.id,
        topology_plan=persisted_plan,
        generated_counts=preview.generated_counts,
        summary=preview.summary,
        notes=preview.notes,
    )
