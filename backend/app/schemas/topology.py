from typing import Literal

from pydantic import BaseModel, Field


NodeType = Literal[
    "datacenter",
    "management-domain",
    "workload-domain",
    "cluster",
    "host",
    "vcenter",
    "vcf-operations",
    "license-server",
]

EdgeType = Literal["contains", "manages", "observes", "licensed_by"]


class TopologyNode(BaseModel):
    id: str
    type: NodeType
    name: str
    site_id: str | None = None
    parent_id: str | None = None
    metadata: dict[str, int | str | bool] = Field(default_factory=dict)


class TopologyEdge(BaseModel):
    id: str
    type: EdgeType
    source: str
    target: str


class TopologyGraph(BaseModel):
    nodes: list[TopologyNode]
    edges: list[TopologyEdge]


class TopologySummary(BaseModel):
    total_nodes: int
    total_edges: int
    site_count: int
    domain_count: int
    cluster_count: int
    host_count: int
    vcenter_count: int
    vcf_operations_count: int
    license_server_count: int
