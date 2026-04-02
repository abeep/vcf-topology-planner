export type TopologyType = "single-site" | "dual-site" | "stretched-cluster" | "active-passive";
export type DrMode = "active-passive" | "active-active";

export type TemplateForm = {
  topologyType: TopologyType;
  siteCount: number;
  managementDomainCount: number;
  workloadDomainCount: number;
  clusterCountPerDomain: number;
  hostCountPerCluster: number;
  vcenterCount: number;
  vcfOperationsCount: number;
  drMode: DrMode;
};

export type NumberFieldKey =
  | "siteCount"
  | "managementDomainCount"
  | "workloadDomainCount"
  | "clusterCountPerDomain"
  | "hostCountPerCluster"
  | "vcenterCount"
  | "vcfOperationsCount";

export type SelectFieldKey = "topologyType" | "drMode";

export type Customer = {
  id: string;
  name: string;
  status: string;
};

export type Site = {
  id: string;
  customer_id: string;
  code: string;
  name: string;
  site_role: string | null;
  status: string;
};

export type Tenant = {
  id: string;
  customer_id: string;
  site_id: string;
  department_id: string | null;
  name: string;
  tenant_type: string;
  status: string;
};

export type OwnershipContext = {
  customerId: string;
  siteId: string;
  tenantId: string;
};

export type SaveForm = {
  topologyName: string;
  topologyDescription: string;
};

export type PreviewResponse = {
  template: {
    topology_type: TopologyType;
    site_count: number;
    management_domain_count: number;
    workload_domain_count: number;
    cluster_count_per_domain: number;
    host_count_per_cluster: number;
    vcenter_count: number;
    vcf_operations_count: number;
    dr_mode: DrMode;
  };
  generated_counts: {
    total_domains: number;
    total_clusters: number;
    total_hosts: number;
  };
  summary: {
    total_nodes: number;
    total_edges: number;
    site_count: number;
    domain_count: number;
    cluster_count: number;
    host_count: number;
    vcenter_count: number;
    vcf_operations_count: number;
  };
  graph: {
    nodes: Array<{
      id: string;
      type: string;
      name: string;
      site_id: string | null;
      parent_id: string | null;
      metadata: Record<string, string | number | boolean>;
    }>;
    edges: Array<{
      id: string;
      type: string;
      source: string;
      target: string;
    }>;
  };
  suggested_nodes: string[];
  notes: string[];
};

export type PersistedTopologyNode = {
  id: string;
  external_id: string;
  type: string;
  name: string;
};

export type PersistedTopologyEdge = {
  id: string;
  external_id: string;
  type: string;
  source_external_id: string;
  target_external_id: string;
};

export type PersistedTopology = {
  id: string;
  customer_id: string;
  site_id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  version: number;
  status: string;
  source_type: string;
  nodes: PersistedTopologyNode[];
  edges: PersistedTopologyEdge[];
};

export type TemplateApplyResponse = {
  template_instance_id: string;
  topology_plan: PersistedTopology;
  summary: {
    total_nodes: number;
    total_edges: number;
  };
};

export type ValidationIssue = {
  id: string;
  severity: string;
  code: string;
  node_external_id: string | null;
  edge_external_id: string | null;
  message: string;
  remediation: string | null;
  metadata: Record<string, string | number | boolean | null>;
};

export type ValidationRunDetail = {
  id: string;
  customer_id: string;
  site_id: string;
  tenant_id: string;
  topology_plan_id: string;
  dr_plan_id: string | null;
  upgrade_plan_id: string | null;
  validation_scope: string;
  status: string;
  summary: Record<string, string | number | boolean | null>;
  created_at: string;
  completed_at: string | null;
  issues: ValidationIssue[];
};

export type DRPlan = {
  id: string;
  customer_id: string;
  site_id: string;
  tenant_id: string;
  topology_plan_id: string;
  template_definition_id: string | null;
  name: string;
  description: string | null;
  version: number;
  status: string;
  source_site_id: string | null;
  target_site_id: string | null;
  rpo_target_minutes: number | null;
  rto_target_minutes: number | null;
  failback_mode: string | null;
  notes: string | null;
  tags: string[];
  metadata: Record<string, string | number | boolean | null>;
  created_by: string | null;
};

export type DRPlanGroup = {
  id: string;
  external_id: string;
  name: string;
  sequence_order: number;
  group_type: string;
  protected_node_ids: string[];
  metadata: Record<string, string | number | boolean | null>;
};

export type DRPlanStep = {
  id: string;
  dr_plan_group_id: string | null;
  external_id: string;
  stage_name: string;
  sequence_order: number;
  step_type: string;
  action: string;
  target_node_ids: string[];
  manual_approval_required: boolean;
  estimated_duration_minutes: number | null;
  metadata: Record<string, string | number | boolean | null>;
};

export type DRPlanDetail = DRPlan & {
  groups: DRPlanGroup[];
  steps: DRPlanStep[];
};

export type UpgradePlan = {
  id: string;
  customer_id: string;
  site_id: string;
  tenant_id: string;
  topology_plan_id: string;
  template_definition_id: string | null;
  name: string;
  description: string | null;
  version: number;
  status: string;
  source_vcf_version: string;
  target_vcf_version: string;
  maintenance_window: Record<string, string | number | boolean | null>;
  notes: string | null;
  metadata: Record<string, string | number | boolean | null>;
  created_by: string | null;
};

export type UpgradePlanComponent = {
  id: string;
  topology_node_external_id: string | null;
  component_type: string;
  component_name: string;
  current_version: string;
  target_version: string;
  upgrade_group: string | null;
  sequence_order: number;
  status: string;
  metadata: Record<string, string | number | boolean | null>;
};

export type UpgradePlanStep = {
  id: string;
  component_id: string | null;
  external_id: string;
  step_name: string;
  step_type: string;
  sequence_order: number;
  instructions: string;
  target_node_ids: string[];
  prerequisite_step_ids: string[];
  manual_approval_required: boolean;
  estimated_duration_minutes: number | null;
  rollback_instructions: string | null;
  metadata: Record<string, string | number | boolean | null>;
};

export type UpgradePlanDetail = UpgradePlan & {
  components: UpgradePlanComponent[];
  steps: UpgradePlanStep[];
};

export type DRPlanForm = {
  name: string;
  description: string;
  sourceSiteId: string;
  targetSiteId: string;
  rpoTargetMinutes: number;
  rtoTargetMinutes: number;
  failbackMode: string;
  notes: string;
};

export type UpgradePlanForm = {
  name: string;
  description: string;
  sourceVcfVersion: string;
  targetVcfVersion: string;
  maintenanceWindowStart: string;
  maintenanceWindowHours: number;
  notes: string;
};

export type SimulationRuleCategory =
  | "failure-propagation"
  | "dependency"
  | "dr-mapping"
  | "capacity-policy"
  | "ownership-policy";

export type SimulationScenarioType =
  | "site-outage"
  | "datacenter-outage"
  | "cluster-outage"
  | "host-outage"
  | "network-segment-outage"
  | "storage-target-outage"
  | "vcenter-outage"
  | "sddc-manager-outage"
  | "nsx-manager-outage"
  | "nsx-edge-outage"
  | "partial-control-plane-outage"
  | "partial-capacity-exhaustion"
  | "planned-maintenance-mode";

export type SimulationBlocker = {
  code: string;
  severity: string;
  summary: string;
  blocking_node_ids: string[];
  remediation: string | null;
};

export type SimulationImpact = {
  node_id: string;
  impact_type: string;
  severity: string;
  details: string;
  estimated_duration_minutes: number | null;
};

export type SimulationTimelineStep = {
  sequence_order: number;
  stage_name: string;
  action: string;
  node_ids: string[];
  status: string;
  duration_minutes: number | null;
  rule_categories: SimulationRuleCategory[];
};

export type SimulationResponse = {
  summary: {
    impacted_object_count: number;
    recovered_object_count: number;
    blocked_object_count: number;
    critical_path_duration_minutes: number | null;
    estimated_rto_compliance: string;
    estimated_rpo_compliance: string;
  };
  blockers: SimulationBlocker[];
  impacts: SimulationImpact[];
  timeline: SimulationTimelineStep[];
  recommended_actions: string[];
};
