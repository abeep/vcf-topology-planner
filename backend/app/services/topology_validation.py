from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import TopologyEdge, TopologyNode, TopologyPlan, ValidationIssue, ValidationRun
from app.schemas.validation_crud import ValidationRunDetail
from app.services.validation_repo import get_validation_run


ALLOWED_PARENT_TYPES: dict[str, set[str]] = {
    "datacenter": set(),
    "management-domain": {"datacenter"},
    "workload-domain": {"datacenter"},
    "cluster": {"management-domain", "workload-domain"},
    "host": {"cluster"},
    "vcenter": {"datacenter", "management-domain"},
    "vcf-operations": {"datacenter", "management-domain"},
    "license-server": {"vcf-operations"},
    "sddc-manager": {"datacenter", "management-domain"},
    "nsx-manager": {"datacenter", "management-domain"},
    "nsx-edge": {"datacenter", "management-domain", "workload-domain", "cluster"},
    "datastore": {"datacenter", "management-domain", "workload-domain", "cluster"},
    "network-segment": {"datacenter", "management-domain", "workload-domain", "cluster"},
    "virtual-machine": {"cluster", "application-group"},
    "application-group": {"cluster"},
}

# Valid child types when parent is an application-group (MVP: VMs and nested groups).
_APPLICATION_GROUP_CHILD_TYPES = frozenset({"virtual-machine", "application-group"})


def _issue(
    severity: str,
    code: str,
    message: str,
    node_external_id: str | None = None,
    edge_external_id: str | None = None,
    remediation: str | None = None,
    metadata: dict | None = None,
) -> dict:
    return {
        "severity": severity,
        "code": code,
        "message": message,
        "node_external_id": node_external_id,
        "edge_external_id": edge_external_id,
        "remediation": remediation,
        "metadata": metadata or {},
    }


def validate_topology_plan(db: Session, topology_plan_id: str) -> ValidationRunDetail:
    plan = db.get(TopologyPlan, topology_plan_id)
    if plan is None:
        raise ValueError("Topology plan not found")

    nodes = db.query(TopologyNode).filter(TopologyNode.topology_plan_id == topology_plan_id).all()
    edges = db.query(TopologyEdge).filter(TopologyEdge.topology_plan_id == topology_plan_id).all()

    nodes_by_external_id = {node.external_id: node for node in nodes}
    contains_edges = [edge for edge in edges if edge.type == "contains"]
    contains_pairs = {(edge.source_external_id, edge.target_external_id): edge for edge in contains_edges}
    child_to_contains_edge = {edge.target_external_id: edge for edge in contains_edges}

    issues: list[dict] = []

    datacenters = [node for node in nodes if node.type == "datacenter"]
    if not datacenters:
        issues.append(
            _issue(
                "error",
                "NO_DATACENTER_ROOT",
                "Topology must contain at least one datacenter root node.",
                remediation="Add a datacenter node as the top-level infrastructure root.",
            )
        )

    for edge in edges:
        if edge.source_external_id not in nodes_by_external_id or edge.target_external_id not in nodes_by_external_id:
            issues.append(
                _issue(
                    "error",
                    "INVALID_EDGE_REFERENCE",
                    "Edge references a source or target node that does not exist in the topology plan.",
                    edge_external_id=edge.external_id,
                    remediation="Remove the invalid edge or create the missing nodes before validation.",
                )
            )

    for node in nodes:
        if node.type == "datacenter":
            if node.parent_external_id is not None:
                issues.append(
                    _issue(
                        "error",
                        "DATACENTER_HAS_PARENT",
                        "Datacenter nodes must not declare a parent node.",
                        node_external_id=node.external_id,
                        remediation="Remove the parent reference from the datacenter node.",
                    )
                )
            continue

        if node.parent_external_id is None:
            issues.append(
                _issue(
                    "error",
                    "ORPHAN_NODE",
                    "Non-datacenter nodes must declare a parent node.",
                    node_external_id=node.external_id,
                    remediation="Set parent_external_id and add a matching contains relationship.",
                )
            )
            continue

        parent = nodes_by_external_id.get(node.parent_external_id)
        if parent is None:
            issues.append(
                _issue(
                    "error",
                    "MISSING_PARENT",
                    "Node references a parent that does not exist in the topology plan.",
                    node_external_id=node.external_id,
                    remediation="Point the node to an existing parent or remove the invalid reference.",
                )
            )
            continue

        allowed_parent_types = ALLOWED_PARENT_TYPES.get(node.type)
        if allowed_parent_types is not None and parent.type not in allowed_parent_types:
            issues.append(
                _issue(
                    "error",
                    "INVALID_PARENT_TYPE",
                    f"Node type '{node.type}' cannot be contained by parent type '{parent.type}'.",
                    node_external_id=node.external_id,
                    remediation="Move the node under a valid parent type for this topology model.",
                    metadata={"parent_type": parent.type},
                )
            )

        contains_edge = contains_pairs.get((node.parent_external_id, node.external_id))
        if contains_edge is None:
            issues.append(
                _issue(
                    "error",
                    "MISSING_CONTAINS_EDGE",
                    "Parent-child relationship is missing a matching contains edge.",
                    node_external_id=node.external_id,
                    remediation="Create a contains edge from the parent node to the child node.",
                )
            )

        if parent.type == "application-group" and node.type not in _APPLICATION_GROUP_CHILD_TYPES:
            issues.append(
                _issue(
                    "error",
                    "INVALID_CHILD_UNDER_APPLICATION_GROUP",
                    f"Node type '{node.type}' cannot be placed under an application group.",
                    node_external_id=node.external_id,
                    remediation="Only virtual-machine or nested application-group nodes may be contained by an application group.",
                    metadata={"child_type": node.type},
                )
            )

    for child_external_id, edge in child_to_contains_edge.items():
        child = nodes_by_external_id.get(child_external_id)
        if child is None:
            continue
        if child.parent_external_id != edge.source_external_id:
            issues.append(
                _issue(
                    "error",
                    "CONTAINS_PARENT_MISMATCH",
                    "Contains edge source does not match the child node parent reference.",
                    node_external_id=child.external_id,
                    edge_external_id=edge.external_id,
                    remediation="Keep parent_external_id and contains edges aligned for the same hierarchy.",
                )
            )

    def detect_cycle(start: str, visiting: set[str], visited: set[str]) -> bool:
        if start in visiting:
            return True
        if start in visited:
            return False

        visiting.add(start)
        child_ids = [edge.target_external_id for edge in contains_edges if edge.source_external_id == start]
        for child_id in child_ids:
            if detect_cycle(child_id, visiting, visited):
                return True
        visiting.remove(start)
        visited.add(start)
        return False

    visited: set[str] = set()
    for node in nodes:
        if detect_cycle(node.external_id, set(), visited):
            issues.append(
                _issue(
                    "error",
                    "CONTAINS_CYCLE",
                    "Topology contains a circular contains relationship.",
                    node_external_id=node.external_id,
                    remediation="Remove the cycle so containment remains a strict hierarchy.",
                )
            )
            break

    cluster_children: dict[str, list[TopologyNode]] = {}
    for node in nodes:
        if node.parent_external_id is not None and node.parent_external_id in nodes_by_external_id:
            cluster_children.setdefault(node.parent_external_id, []).append(node)

    for node in nodes:
        if node.type != "cluster":
            continue
        host_count = len([child for child in cluster_children.get(node.external_id, []) if child.type == "host"])
        if host_count < 3:
            issues.append(
                _issue(
                    "warning",
                    "LOW_HOST_COUNT",
                    "Cluster has fewer than 3 hosts, which is below the supported baseline in the MVP validation rules.",
                    node_external_id=node.external_id,
                    remediation="Add more hosts to the cluster before using this topology for DR or upgrade planning.",
                    metadata={"host_count": host_count},
                )
            )

    error_count = len([issue for issue in issues if issue["severity"] == "error"])
    warning_count = len([issue for issue in issues if issue["severity"] == "warning"])
    info_count = len([issue for issue in issues if issue["severity"] == "info"])

    validation_run = ValidationRun(
        customer_id=plan.customer_id,
        site_id=plan.site_id,
        tenant_id=plan.tenant_id,
        topology_plan_id=plan.id,
        validation_scope="topology",
        status="completed",
        summary={
            "errors": error_count,
            "warnings": warning_count,
            "infos": info_count,
            "validated_nodes": len(nodes),
            "validated_edges": len(edges),
        },
        completed_at=datetime.now(timezone.utc),
    )
    db.add(validation_run)
    db.flush()

    for issue in issues:
        db.add(
            ValidationIssue(
                validation_run_id=validation_run.id,
                severity=issue["severity"],
                code=issue["code"],
                node_external_id=issue["node_external_id"],
                edge_external_id=issue["edge_external_id"],
                message=issue["message"],
                remediation=issue["remediation"],
                metadata_json=issue["metadata"],
            )
        )

    db.commit()
    detail = get_validation_run(db, validation_run.id)
    if detail is None:
        raise ValueError("Validation run was created but could not be loaded")
    return detail
