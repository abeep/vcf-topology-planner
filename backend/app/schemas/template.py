from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.topology import TopologyGraph, TopologySummary
from app.schemas.topology_crud import TopologyPlanDetail


TopologyType = Literal["single-site", "dual-site", "stretched-cluster", "active-passive"]


class TemplateInput(BaseModel):
    topology_type: TopologyType = "dual-site"
    site_count: int = Field(default=2, ge=1)
    management_domain_count: int = Field(default=1, ge=1)
    workload_domain_count: int = Field(default=1, ge=1)
    cluster_count_per_domain: int = Field(default=1, ge=1)
    host_count_per_cluster: int = Field(default=4, ge=1)
    vcenter_count: int = Field(default=1, ge=1)
    vcf_operations_count: int = Field(default=1, ge=1)
    license_server_count: int = Field(default=1, ge=0)
    dr_mode: Literal["active-passive", "active-active"] = "active-passive"

    @model_validator(mode="after")
    def validate_constraints(self) -> "TemplateInput":
        if self.topology_type == "single-site" and self.site_count != 1:
            raise ValueError("Single-site templates must use exactly 1 site.")
        if self.topology_type != "single-site" and self.site_count < 2:
            raise ValueError("This template requires at least 2 sites.")
        if self.host_count_per_cluster < 3 and self.topology_type == "stretched-cluster":
            raise ValueError("Stretched-cluster templates require at least 3 hosts per cluster.")
        if self.vcenter_count > self.site_count:
            raise ValueError("vCenter count cannot exceed site count in the MVP template model.")
        if self.vcf_operations_count > self.site_count:
            raise ValueError("VCF Operations count cannot exceed site count in the MVP template model.")
        if self.license_server_count > self.site_count:
            raise ValueError("License Server count cannot exceed site count in the MVP template model.")
        if self.license_server_count > 0 and self.vcf_operations_count < 1:
            raise ValueError("License Servers are modeled under VCF Operations; set VCF Operations count to at least 1.")
        return self


class GeneratedCounts(BaseModel):
    total_domains: int
    total_clusters: int
    total_hosts: int


class TemplatePreviewResponse(BaseModel):
    template: TemplateInput
    generated_counts: GeneratedCounts
    graph: TopologyGraph
    summary: TopologySummary
    suggested_nodes: list[str]
    notes: list[str]


class TemplateApplyRequest(BaseModel):
    template_definition_id: str
    customer_id: str
    site_id: str
    tenant_id: str
    topology_name: str
    topology_description: str | None = None
    template_instance_name: str | None = None
    created_by: str | None = None
    version: int = 1
    tags: list[str] = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)
    template: TemplateInput


class TemplateApplyResponse(BaseModel):
    template_instance_id: str
    topology_plan: TopologyPlanDetail
    generated_counts: GeneratedCounts
    summary: TopologySummary
    notes: list[str]
