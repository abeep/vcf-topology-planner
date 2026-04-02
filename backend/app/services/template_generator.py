from app.schemas.template import GeneratedCounts, TemplateInput, TemplatePreviewResponse
from app.schemas.topology import TopologyEdge, TopologyGraph, TopologyNode, TopologySummary


def generate_template_preview(payload: TemplateInput) -> TemplatePreviewResponse:
    nodes: list[TopologyNode] = []
    edges: list[TopologyEdge] = []

    datacenter_ids: list[str] = []
    for site_index in range(payload.site_count):
        datacenter_id = f"datacenter-{site_index + 1}"
        datacenter_ids.append(datacenter_id)
        role = "primary" if site_index == 0 else "recovery"
        nodes.append(
            TopologyNode(
                id=datacenter_id,
                type="datacenter",
                name=f"Datacenter {site_index + 1}",
                site_id=datacenter_id,
                metadata={"site_index": site_index + 1, "site_role": role},
            )
        )

    for vcenter_index in range(payload.vcenter_count):
        datacenter_id = datacenter_ids[vcenter_index % len(datacenter_ids)]
        node_id = f"vcenter-{vcenter_index + 1}"
        nodes.append(
            TopologyNode(
                id=node_id,
                type="vcenter",
                name=f"vCenter {vcenter_index + 1}",
                site_id=datacenter_id,
                parent_id=datacenter_id,
                metadata={"instance_index": vcenter_index + 1},
            )
        )
        edges.append(TopologyEdge(id=f"edge-{datacenter_id}-{node_id}", type="contains", source=datacenter_id, target=node_id))

    for ops_index in range(payload.vcf_operations_count):
        datacenter_id = datacenter_ids[ops_index % len(datacenter_ids)]
        node_id = f"vcf-operations-{ops_index + 1}"
        nodes.append(
            TopologyNode(
                id=node_id,
                type="vcf-operations",
                name=f"VCF Operations {ops_index + 1}",
                site_id=datacenter_id,
                parent_id=datacenter_id,
                metadata={"instance_index": ops_index + 1},
            )
        )
        edges.append(TopologyEdge(id=f"edge-{datacenter_id}-{node_id}", type="contains", source=datacenter_id, target=node_id))

    for ls_index in range(payload.license_server_count):
        ops_parent_id = f"vcf-operations-{(ls_index % payload.vcf_operations_count) + 1}"
        datacenter_id = datacenter_ids[ls_index % len(datacenter_ids)]
        node_id = f"license-server-{ls_index + 1}"
        nodes.append(
            TopologyNode(
                id=node_id,
                type="license-server",
                name=f"License Server {ls_index + 1}",
                site_id=datacenter_id,
                parent_id=ops_parent_id,
                metadata={"instance_index": ls_index + 1, "serves_product": "vcf-operations"},
            )
        )
        edges.append(TopologyEdge(id=f"edge-{ops_parent_id}-{node_id}", type="contains", source=ops_parent_id, target=node_id))

    if payload.license_server_count > 0:
        for ops_index in range(payload.vcf_operations_count):
            ops_id = f"vcf-operations-{ops_index + 1}"
            ls_id = f"license-server-{(ops_index % payload.license_server_count) + 1}"
            edges.append(
                TopologyEdge(
                    id=f"edge-licensed-{ops_id}-{ls_id}",
                    type="licensed_by",
                    source=ops_id,
                    target=ls_id,
                )
            )

    domain_sequence = 0
    for domain_kind, count in (
        ("management-domain", payload.management_domain_count),
        ("workload-domain", payload.workload_domain_count),
    ):
        for _ in range(count):
            domain_sequence += 1
            datacenter_id = datacenter_ids[(domain_sequence - 1) % len(datacenter_ids)]
            domain_id = f"{domain_kind}-{domain_sequence}"
            domain_label = "Management Domain" if domain_kind == "management-domain" else "Workload Domain"
            nodes.append(
                TopologyNode(
                    id=domain_id,
                    type=domain_kind,
                    name=f"{domain_label} {domain_sequence}",
                    site_id=datacenter_id,
                    parent_id=datacenter_id,
                    metadata={"domain_index": domain_sequence},
                )
            )
            edges.append(
                TopologyEdge(
                    id=f"edge-{datacenter_id}-{domain_id}",
                    type="contains",
                    source=datacenter_id,
                    target=domain_id,
                )
            )

            for cluster_index in range(payload.cluster_count_per_domain):
                cluster_id = f"{domain_id}-cluster-{cluster_index + 1}"
                nodes.append(
                    TopologyNode(
                        id=cluster_id,
                        type="cluster",
                        name=f"Cluster {domain_sequence}.{cluster_index + 1}",
                        site_id=datacenter_id,
                        parent_id=domain_id,
                        metadata={"cluster_index": cluster_index + 1},
                    )
                )
                edges.append(
                    TopologyEdge(
                        id=f"edge-{domain_id}-{cluster_id}",
                        type="contains",
                        source=domain_id,
                        target=cluster_id,
                    )
                )

                for host_index in range(payload.host_count_per_cluster):
                    host_id = f"{cluster_id}-host-{host_index + 1}"
                    nodes.append(
                        TopologyNode(
                            id=host_id,
                            type="host",
                            name=f"Host {domain_sequence}.{cluster_index + 1}.{host_index + 1}",
                            site_id=datacenter_id,
                            parent_id=cluster_id,
                            metadata={"host_index": host_index + 1},
                        )
                    )
                    edges.append(
                        TopologyEdge(
                            id=f"edge-{cluster_id}-{host_id}",
                            type="contains",
                            source=cluster_id,
                            target=host_id,
                        )
                    )

    total_domains = payload.management_domain_count + payload.workload_domain_count
    total_clusters = total_domains * payload.cluster_count_per_domain
    total_hosts = total_clusters * payload.host_count_per_cluster

    graph = TopologyGraph(nodes=nodes, edges=edges)
    summary = TopologySummary(
        total_nodes=len(nodes),
        total_edges=len(edges),
        site_count=payload.site_count,
        domain_count=total_domains,
        cluster_count=total_clusters,
        host_count=total_hosts,
        vcenter_count=payload.vcenter_count,
        vcf_operations_count=payload.vcf_operations_count,
        license_server_count=payload.license_server_count,
    )

    suggested_nodes = [
        f"{summary.site_count} datacenter nodes",
        f"{payload.management_domain_count} management domain nodes",
        f"{payload.workload_domain_count} workload domain nodes",
        f"{summary.cluster_count} cluster nodes",
        f"{summary.host_count} host nodes",
        f"{summary.vcenter_count} vCenter nodes",
        f"{summary.vcf_operations_count} VCF Operations nodes",
        f"{summary.license_server_count} License Server nodes",
    ]

    notes = [
        "Topology graph is generated deterministically from template input counts.",
        "Node IDs remain stable for the same template payload.",
        "License Servers are contained by VCF Operations; licensed_by edges link VCF Operations to License Servers for licensing.",
    ]
    if payload.dr_mode == "active-active":
        notes.append("Active-active DR mode is captured in template metadata but recovery graph generation is not implemented yet.")

    return TemplatePreviewResponse(
        template=payload,
        generated_counts=GeneratedCounts(
            total_domains=total_domains,
            total_clusters=total_clusters,
            total_hosts=total_hosts,
        ),
        graph=graph,
        summary=summary,
        suggested_nodes=suggested_nodes,
        notes=notes,
    )
