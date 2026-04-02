from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.core.deps import get_db
from app.schemas.dr_crud import (
    DRPlanCreate,
    DRPlanDetail,
    DRPlanGroupCreate,
    DRPlanGroupRead,
    DRPlanRead,
    DRPlanStepCreate,
    DRPlanStepRead,
)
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
from app.schemas.simulation import (
    SimulationRequest,
    SimulationResponse,
    UpgradeSimulationRequest,
    UpgradeSimulationResponse,
)
from app.schemas.template import (
    TemplateApplyRequest,
    TemplateApplyResponse,
    TemplateInput,
    TemplatePreviewResponse,
)
from app.schemas.template_crud import (
    TemplateDefinitionCreate,
    TemplateDefinitionRead,
    TemplateInstanceCreate,
    TemplateInstanceRead,
)
from app.schemas.upgrade_crud import (
    UpgradePlanComponentCreate,
    UpgradePlanComponentRead,
    UpgradePlanCreate,
    UpgradePlanDetail,
    UpgradePlanRead,
    UpgradePlanStepCreate,
    UpgradePlanStepRead,
)
from app.schemas.validation_crud import (
    ValidationIssueCreate,
    ValidationIssueRead,
    ValidationRunCreate,
    ValidationRunDetail,
    ValidationRunRead,
)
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
from app.services.ownership_repo import (
    create_customer,
    create_department,
    create_site,
    create_tenant,
    list_customers,
    list_departments,
    list_sites,
    list_tenants,
)
from app.services.dr_repo import (
    create_dr_plan,
    create_dr_plan_group,
    create_dr_plan_step,
    delete_dr_plan,
    get_dr_plan,
    list_dr_plan_groups,
    list_dr_plan_steps,
    list_dr_plans,
)
from app.services.dr_validation import validate_dr_plan
from app.services.upgrade_repo import (
    create_upgrade_plan,
    create_upgrade_plan_component,
    create_upgrade_plan_step,
    get_upgrade_plan,
    list_upgrade_plan_components,
    list_upgrade_plan_steps,
    list_upgrade_plans,
)
from app.services.upgrade_validation import validate_upgrade_plan
from app.services.validation_repo import (
    create_validation_issue,
    create_validation_run,
    get_validation_run,
    list_validation_issues,
    list_validation_runs,
)
from app.services.simulation_preview import (
    generate_simulation_preview,
    generate_upgrade_simulation_preview,
)
from app.services.template_generator import generate_template_preview
from app.services.template_crud_repo import (
    create_template_definition,
    create_template_instance,
    get_template_definition,
    get_template_instance,
    list_template_definitions,
    list_template_instances,
)
from app.services.template_repo import apply_template_to_topology
from app.services.topology_validation import validate_topology_plan
from app.services.topology_repo import (
    create_topology_edge,
    create_topology_node,
    create_topology_plan,
    delete_topology_edge,
    delete_topology_node,
    delete_topology_plan,
    get_topology_plan,
    list_topology_edges,
    list_topology_nodes,
    list_topology_plan_details,
    list_topology_plans,
    update_topology_edge,
    update_topology_node,
    update_topology_plan,
)

router = APIRouter()


@router.get("/", tags=["system"])
def root() -> dict[str, str]:
    return {"message": "VCF Topology Planner API"}


@router.get("/customers", response_model=list[CustomerRead], tags=["ownership"])
def customers(db: Session = Depends(get_db)) -> list[CustomerRead]:
    return list_customers(db)


@router.post("/customers", response_model=CustomerRead, tags=["ownership"])
def customers_create(payload: CustomerCreate, db: Session = Depends(get_db)) -> CustomerRead:
    return create_customer(db, payload)


@router.get("/sites", response_model=list[SiteRead], tags=["ownership"])
def sites(db: Session = Depends(get_db)) -> list[SiteRead]:
    return list_sites(db)


@router.post("/sites", response_model=SiteRead, tags=["ownership"])
def sites_create(payload: SiteCreate, db: Session = Depends(get_db)) -> SiteRead:
    return create_site(db, payload)


@router.get("/departments", response_model=list[DepartmentRead], tags=["ownership"])
def departments(db: Session = Depends(get_db)) -> list[DepartmentRead]:
    return list_departments(db)


@router.post("/departments", response_model=DepartmentRead, tags=["ownership"])
def departments_create(payload: DepartmentCreate, db: Session = Depends(get_db)) -> DepartmentRead:
    return create_department(db, payload)


@router.get("/tenants", response_model=list[TenantRead], tags=["ownership"])
def tenants(db: Session = Depends(get_db)) -> list[TenantRead]:
    return list_tenants(db)


@router.post("/tenants", response_model=TenantRead, tags=["ownership"])
def tenants_create(payload: TenantCreate, db: Session = Depends(get_db)) -> TenantRead:
    return create_tenant(db, payload)


@router.get("/topology-plans", response_model=list[TopologyPlanRead], tags=["topology"])
def topology_plans(
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    db: Session = Depends(get_db),
) -> list[TopologyPlanRead]:
    return list_topology_plans(db, customer_id=customer_id, site_id=site_id, tenant_id=tenant_id)


@router.get("/topology-plans/graph", response_model=list[TopologyPlanDetail], tags=["topology"])
def topology_plans_graph(
    customer_id: str,
    site_id: str,
    tenant_id: str,
    db: Session = Depends(get_db),
) -> list[TopologyPlanDetail]:
    return list_topology_plan_details(db, customer_id=customer_id, site_id=site_id, tenant_id=tenant_id)


@router.post("/topology-plans", response_model=TopologyPlanRead, tags=["topology"])
def topology_plans_create(payload: TopologyPlanCreate, db: Session = Depends(get_db)) -> TopologyPlanRead:
    return create_topology_plan(db, payload)


@router.get("/topology-plans/{plan_id}", response_model=TopologyPlanDetail, tags=["topology"])
def topology_plan_detail(plan_id: str, db: Session = Depends(get_db)) -> TopologyPlanDetail:
    plan = get_topology_plan(db, plan_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="Topology plan not found")
    return plan


@router.get("/topology-plans/{plan_id}/nodes", response_model=list[TopologyNodeRead], tags=["topology"])
def topology_plan_nodes(plan_id: str, db: Session = Depends(get_db)) -> list[TopologyNodeRead]:
    if get_topology_plan(db, plan_id) is None:
        raise HTTPException(status_code=404, detail="Topology plan not found")
    return list_topology_nodes(db, plan_id)


@router.post("/topology-plans/{plan_id}/nodes", response_model=TopologyNodeRead, tags=["topology"])
def topology_plan_nodes_create(
    plan_id: str, payload: TopologyNodeCreate, db: Session = Depends(get_db)
) -> TopologyNodeRead:
    if get_topology_plan(db, plan_id) is None:
        raise HTTPException(status_code=404, detail="Topology plan not found")
    return create_topology_node(db, plan_id, payload)


@router.get("/topology-plans/{plan_id}/edges", response_model=list[TopologyEdgeRead], tags=["topology"])
def topology_plan_edges(plan_id: str, db: Session = Depends(get_db)) -> list[TopologyEdgeRead]:
    if get_topology_plan(db, plan_id) is None:
        raise HTTPException(status_code=404, detail="Topology plan not found")
    return list_topology_edges(db, plan_id)


@router.post("/topology-plans/{plan_id}/edges", response_model=TopologyEdgeRead, tags=["topology"])
def topology_plan_edges_create(
    plan_id: str, payload: TopologyEdgeCreate, db: Session = Depends(get_db)
) -> TopologyEdgeRead:
    if get_topology_plan(db, plan_id) is None:
        raise HTTPException(status_code=404, detail="Topology plan not found")
    return create_topology_edge(db, plan_id, payload)


@router.patch("/topology-plans/{plan_id}", response_model=TopologyPlanRead, tags=["topology"])
def topology_plan_patch(
    plan_id: str, payload: TopologyPlanUpdate, db: Session = Depends(get_db)
) -> TopologyPlanRead:
    plan = update_topology_plan(db, plan_id, payload)
    if plan is None:
        raise HTTPException(status_code=404, detail="Topology plan not found")
    return plan


@router.delete("/topology-plans/{plan_id}", status_code=204, tags=["topology"])
def topology_plan_delete(plan_id: str, db: Session = Depends(get_db)) -> Response:
    if not delete_topology_plan(db, plan_id):
        raise HTTPException(status_code=404, detail="Topology plan not found")
    return Response(status_code=204)


@router.patch("/topology-plans/{plan_id}/nodes/{node_id}", response_model=TopologyNodeRead, tags=["topology"])
def topology_plan_node_patch(
    plan_id: str, node_id: str, payload: TopologyNodeUpdate, db: Session = Depends(get_db)
) -> TopologyNodeRead:
    node = update_topology_node(db, plan_id, node_id, payload)
    if node is None:
        raise HTTPException(status_code=404, detail="Topology node not found")
    return node


@router.delete("/topology-plans/{plan_id}/nodes/{node_id}", status_code=204, tags=["topology"])
def topology_plan_node_delete(plan_id: str, node_id: str, db: Session = Depends(get_db)) -> Response:
    if not delete_topology_node(db, plan_id, node_id):
        raise HTTPException(status_code=404, detail="Topology node not found")
    return Response(status_code=204)


@router.patch("/topology-plans/{plan_id}/edges/{edge_id}", response_model=TopologyEdgeRead, tags=["topology"])
def topology_plan_edge_patch(
    plan_id: str, edge_id: str, payload: TopologyEdgeUpdate, db: Session = Depends(get_db)
) -> TopologyEdgeRead:
    edge = update_topology_edge(db, plan_id, edge_id, payload)
    if edge is None:
        raise HTTPException(status_code=404, detail="Topology edge not found")
    return edge


@router.delete("/topology-plans/{plan_id}/edges/{edge_id}", status_code=204, tags=["topology"])
def topology_plan_edge_delete(plan_id: str, edge_id: str, db: Session = Depends(get_db)) -> Response:
    if not delete_topology_edge(db, plan_id, edge_id):
        raise HTTPException(status_code=404, detail="Topology edge not found")
    return Response(status_code=204)


@router.post("/template-preview", response_model=TemplatePreviewResponse, tags=["templates"])
def template_preview(payload: TemplateInput) -> TemplatePreviewResponse:
    return generate_template_preview(payload)


@router.get("/templates", response_model=list[TemplateDefinitionRead], tags=["templates"])
def templates(category: str | None = None, db: Session = Depends(get_db)) -> list[TemplateDefinitionRead]:
    return list_template_definitions(db, category=category)


@router.post("/templates", response_model=TemplateDefinitionRead, tags=["templates"])
def templates_create(payload: TemplateDefinitionCreate, db: Session = Depends(get_db)) -> TemplateDefinitionRead:
    return create_template_definition(db, payload)


@router.get("/templates/{template_definition_id}", response_model=TemplateDefinitionRead, tags=["templates"])
def template_detail(template_definition_id: str, db: Session = Depends(get_db)) -> TemplateDefinitionRead:
    template = get_template_definition(db, template_definition_id)
    if template is None:
        raise HTTPException(status_code=404, detail="Template definition not found")
    return template


@router.get("/template-instances", response_model=list[TemplateInstanceRead], tags=["templates"])
def template_instances(
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    template_definition_id: str | None = None,
    db: Session = Depends(get_db),
) -> list[TemplateInstanceRead]:
    return list_template_instances(
        db,
        customer_id=customer_id,
        site_id=site_id,
        tenant_id=tenant_id,
        template_definition_id=template_definition_id,
    )


@router.post("/template-instances", response_model=TemplateInstanceRead, tags=["templates"])
def template_instances_create(payload: TemplateInstanceCreate, db: Session = Depends(get_db)) -> TemplateInstanceRead:
    return create_template_instance(db, payload)


@router.get("/template-instances/{template_instance_id}", response_model=TemplateInstanceRead, tags=["templates"])
def template_instance_detail(template_instance_id: str, db: Session = Depends(get_db)) -> TemplateInstanceRead:
    template_instance = get_template_instance(db, template_instance_id)
    if template_instance is None:
        raise HTTPException(status_code=404, detail="Template instance not found")
    return template_instance


@router.get("/dr-plans", response_model=list[DRPlanRead], tags=["dr"])
def dr_plans(
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    topology_plan_id: str | None = None,
    db: Session = Depends(get_db),
) -> list[DRPlanRead]:
    return list_dr_plans(
        db,
        customer_id=customer_id,
        site_id=site_id,
        tenant_id=tenant_id,
        topology_plan_id=topology_plan_id,
    )


@router.post("/dr-plans", response_model=DRPlanRead, tags=["dr"])
def dr_plans_create(payload: DRPlanCreate, db: Session = Depends(get_db)) -> DRPlanRead:
    return create_dr_plan(db, payload)


@router.delete("/dr-plans/{dr_plan_id}", status_code=204, tags=["dr"])
def dr_plan_delete(dr_plan_id: str, db: Session = Depends(get_db)) -> Response:
    if not delete_dr_plan(db, dr_plan_id):
        raise HTTPException(status_code=404, detail="DR plan not found")
    return Response(status_code=204)


@router.get("/dr-plans/{dr_plan_id}", response_model=DRPlanDetail, tags=["dr"])
def dr_plan_detail(dr_plan_id: str, db: Session = Depends(get_db)) -> DRPlanDetail:
    dr_plan = get_dr_plan(db, dr_plan_id)
    if dr_plan is None:
        raise HTTPException(status_code=404, detail="DR plan not found")
    return dr_plan


@router.get("/dr-plans/{dr_plan_id}/groups", response_model=list[DRPlanGroupRead], tags=["dr"])
def dr_plan_groups(dr_plan_id: str, db: Session = Depends(get_db)) -> list[DRPlanGroupRead]:
    if get_dr_plan(db, dr_plan_id) is None:
        raise HTTPException(status_code=404, detail="DR plan not found")
    return list_dr_plan_groups(db, dr_plan_id)


@router.post("/dr-plans/{dr_plan_id}/groups", response_model=DRPlanGroupRead, tags=["dr"])
def dr_plan_groups_create(
    dr_plan_id: str, payload: DRPlanGroupCreate, db: Session = Depends(get_db)
) -> DRPlanGroupRead:
    if get_dr_plan(db, dr_plan_id) is None:
        raise HTTPException(status_code=404, detail="DR plan not found")
    return create_dr_plan_group(db, dr_plan_id, payload)


@router.get("/dr-plans/{dr_plan_id}/steps", response_model=list[DRPlanStepRead], tags=["dr"])
def dr_plan_steps(dr_plan_id: str, db: Session = Depends(get_db)) -> list[DRPlanStepRead]:
    if get_dr_plan(db, dr_plan_id) is None:
        raise HTTPException(status_code=404, detail="DR plan not found")
    return list_dr_plan_steps(db, dr_plan_id)


@router.post("/dr-plans/{dr_plan_id}/steps", response_model=DRPlanStepRead, tags=["dr"])
def dr_plan_steps_create(
    dr_plan_id: str, payload: DRPlanStepCreate, db: Session = Depends(get_db)
) -> DRPlanStepRead:
    if get_dr_plan(db, dr_plan_id) is None:
        raise HTTPException(status_code=404, detail="DR plan not found")
    return create_dr_plan_step(db, dr_plan_id, payload)


@router.post("/dr-plans/{dr_plan_id}/validate", response_model=ValidationRunDetail, tags=["validation"])
def dr_plan_validate(dr_plan_id: str, db: Session = Depends(get_db)) -> ValidationRunDetail:
    try:
        return validate_dr_plan(db, dr_plan_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/upgrade-plans", response_model=list[UpgradePlanRead], tags=["upgrade"])
def upgrade_plans(
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    topology_plan_id: str | None = None,
    db: Session = Depends(get_db),
) -> list[UpgradePlanRead]:
    return list_upgrade_plans(
        db,
        customer_id=customer_id,
        site_id=site_id,
        tenant_id=tenant_id,
        topology_plan_id=topology_plan_id,
    )


@router.post("/upgrade-plans", response_model=UpgradePlanRead, tags=["upgrade"])
def upgrade_plans_create(payload: UpgradePlanCreate, db: Session = Depends(get_db)) -> UpgradePlanRead:
    return create_upgrade_plan(db, payload)


@router.get("/upgrade-plans/{upgrade_plan_id}", response_model=UpgradePlanDetail, tags=["upgrade"])
def upgrade_plan_detail(upgrade_plan_id: str, db: Session = Depends(get_db)) -> UpgradePlanDetail:
    upgrade_plan = get_upgrade_plan(db, upgrade_plan_id)
    if upgrade_plan is None:
        raise HTTPException(status_code=404, detail="Upgrade plan not found")
    return upgrade_plan


@router.get("/upgrade-plans/{upgrade_plan_id}/components", response_model=list[UpgradePlanComponentRead], tags=["upgrade"])
def upgrade_plan_components(upgrade_plan_id: str, db: Session = Depends(get_db)) -> list[UpgradePlanComponentRead]:
    if get_upgrade_plan(db, upgrade_plan_id) is None:
        raise HTTPException(status_code=404, detail="Upgrade plan not found")
    return list_upgrade_plan_components(db, upgrade_plan_id)


@router.post("/upgrade-plans/{upgrade_plan_id}/components", response_model=UpgradePlanComponentRead, tags=["upgrade"])
def upgrade_plan_components_create(
    upgrade_plan_id: str, payload: UpgradePlanComponentCreate, db: Session = Depends(get_db)
) -> UpgradePlanComponentRead:
    if get_upgrade_plan(db, upgrade_plan_id) is None:
        raise HTTPException(status_code=404, detail="Upgrade plan not found")
    return create_upgrade_plan_component(db, upgrade_plan_id, payload)


@router.get("/upgrade-plans/{upgrade_plan_id}/steps", response_model=list[UpgradePlanStepRead], tags=["upgrade"])
def upgrade_plan_steps(upgrade_plan_id: str, db: Session = Depends(get_db)) -> list[UpgradePlanStepRead]:
    if get_upgrade_plan(db, upgrade_plan_id) is None:
        raise HTTPException(status_code=404, detail="Upgrade plan not found")
    return list_upgrade_plan_steps(db, upgrade_plan_id)


@router.post("/upgrade-plans/{upgrade_plan_id}/steps", response_model=UpgradePlanStepRead, tags=["upgrade"])
def upgrade_plan_steps_create(
    upgrade_plan_id: str, payload: UpgradePlanStepCreate, db: Session = Depends(get_db)
) -> UpgradePlanStepRead:
    if get_upgrade_plan(db, upgrade_plan_id) is None:
        raise HTTPException(status_code=404, detail="Upgrade plan not found")
    return create_upgrade_plan_step(db, upgrade_plan_id, payload)


@router.post("/upgrade-plans/{upgrade_plan_id}/validate", response_model=ValidationRunDetail, tags=["validation"])
def upgrade_plan_validate(upgrade_plan_id: str, db: Session = Depends(get_db)) -> ValidationRunDetail:
    try:
        return validate_upgrade_plan(db, upgrade_plan_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/validation-runs", response_model=list[ValidationRunRead], tags=["validation"])
def validation_runs(
    customer_id: str | None = None,
    site_id: str | None = None,
    tenant_id: str | None = None,
    topology_plan_id: str | None = None,
    dr_plan_id: str | None = None,
    upgrade_plan_id: str | None = None,
    db: Session = Depends(get_db),
) -> list[ValidationRunRead]:
    return list_validation_runs(
        db,
        customer_id=customer_id,
        site_id=site_id,
        tenant_id=tenant_id,
        topology_plan_id=topology_plan_id,
        dr_plan_id=dr_plan_id,
        upgrade_plan_id=upgrade_plan_id,
    )


@router.post("/validation-runs", response_model=ValidationRunRead, tags=["validation"])
def validation_runs_create(payload: ValidationRunCreate, db: Session = Depends(get_db)) -> ValidationRunRead:
    return create_validation_run(db, payload)


@router.get("/validation-runs/{validation_run_id}", response_model=ValidationRunDetail, tags=["validation"])
def validation_run_detail(validation_run_id: str, db: Session = Depends(get_db)) -> ValidationRunDetail:
    validation_run = get_validation_run(db, validation_run_id)
    if validation_run is None:
        raise HTTPException(status_code=404, detail="Validation run not found")
    return validation_run


@router.get("/validation-runs/{validation_run_id}/issues", response_model=list[ValidationIssueRead], tags=["validation"])
def validation_run_issues(validation_run_id: str, db: Session = Depends(get_db)) -> list[ValidationIssueRead]:
    if get_validation_run(db, validation_run_id) is None:
        raise HTTPException(status_code=404, detail="Validation run not found")
    return list_validation_issues(db, validation_run_id)


@router.post("/validation-runs/{validation_run_id}/issues", response_model=ValidationIssueRead, tags=["validation"])
def validation_run_issues_create(
    validation_run_id: str, payload: ValidationIssueCreate, db: Session = Depends(get_db)
) -> ValidationIssueRead:
    if get_validation_run(db, validation_run_id) is None:
        raise HTTPException(status_code=404, detail="Validation run not found")
    return create_validation_issue(db, validation_run_id, payload)


@router.post("/topology-plans/{plan_id}/validate", response_model=ValidationRunDetail, tags=["validation"])
def topology_plan_validate(plan_id: str, db: Session = Depends(get_db)) -> ValidationRunDetail:
    try:
        return validate_topology_plan(db, plan_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/templates/apply", response_model=TemplateApplyResponse, tags=["templates"])
def templates_apply(payload: TemplateApplyRequest, db: Session = Depends(get_db)) -> TemplateApplyResponse:
    try:
        return apply_template_to_topology(db, payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/simulation-preview", response_model=SimulationResponse, tags=["simulation"])
def simulation_preview(payload: SimulationRequest, db: Session = Depends(get_db)) -> SimulationResponse:
    try:
        return generate_simulation_preview(db, payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/upgrade-simulation-preview", response_model=UpgradeSimulationResponse, tags=["simulation"])
def upgrade_simulation_preview(payload: UpgradeSimulationRequest, db: Session = Depends(get_db)) -> UpgradeSimulationResponse:
    try:
        return generate_upgrade_simulation_preview(db, payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
