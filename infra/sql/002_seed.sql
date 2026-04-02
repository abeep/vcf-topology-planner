begin;

insert into customers (
  id,
  external_ref,
  name,
  status,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000001',
  'cust-a',
  'Customer A',
  'active',
  '{"industry": "financial-services", "managed_by": "seed-data"}'::jsonb
);

insert into sites (
  id,
  customer_id,
  code,
  name,
  region,
  site_role,
  status,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000001',
  'blr-primary',
  'Bangalore Primary Site',
  'ap-south-1',
  'primary',
  'active',
  '{"timezone": "Asia/Kolkata"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000012',
  '10000000-0000-0000-0000-000000000001',
  'hyd-recovery',
  'Hyderabad Recovery Site',
  'ap-south-2',
  'recovery',
  'active',
  '{"timezone": "Asia/Kolkata"}'::jsonb
);

insert into departments (
  id,
  customer_id,
  code,
  name,
  description,
  status,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000021',
  '10000000-0000-0000-0000-000000000001',
  'finops',
  'Finance Operations',
  'Department tenant used for finance-owned workloads and plans.',
  'active',
  '{"cost_center": "CC-1001"}'::jsonb
);

insert into tenants (
  id,
  customer_id,
  site_id,
  department_id,
  name,
  tenant_type,
  status,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  null,
  'Bangalore Default Tenant',
  'default',
  'active',
  '{"scope": "shared-infrastructure"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000032',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000012',
  null,
  'Hyderabad Default Tenant',
  'default',
  'active',
  '{"scope": "shared-infrastructure"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000033',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000021',
  'Finance Operations Tenant',
  'department',
  'active',
  '{"scope": "department-workloads"}'::jsonb
);

insert into template_definitions (
  id,
  slug,
  name,
  description,
  category,
  version,
  status,
  owner,
  tags,
  input_schema,
  defaults,
  policy_rules,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000101',
  'dual-site-vcf-topology',
  'Dual-Site VCF Topology',
  'Reusable topology template for a two-site VCF deployment with parameterized infrastructure counts.',
  'topology',
  1,
  'active',
  'platform-architecture',
  '["vcf", "dual-site", "mvp"]'::jsonb,
  '{
    "site_count": { "type": "integer", "min": 2, "max": 2 },
    "management_domain_count": { "type": "integer", "min": 1 },
    "workload_domain_count": { "type": "integer", "min": 1 },
    "cluster_count_per_domain": { "type": "integer", "min": 1 },
    "host_count_per_cluster": { "type": "integer", "min": 4 },
    "vcenter_count": { "type": "integer", "min": 1 },
    "vcf_operations_count": { "type": "integer", "min": 1 }
  }'::jsonb,
  '{
    "site_count": 2,
    "management_domain_count": 1,
    "workload_domain_count": 1,
    "cluster_count_per_domain": 1,
    "host_count_per_cluster": 4,
    "vcenter_count": 1,
    "vcf_operations_count": 1
  }'::jsonb,
  '{
    "minimum_hosts_per_cluster": 4,
    "datacenter_as_canvas_root": true
  }'::jsonb,
  '{"managed_by": "seed-data"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000102',
  'standard-site-failover-dr',
  'Standard Site Failover DR',
  'Default DR template for full failover from the primary site to the recovery site.',
  'dr',
  1,
  'active',
  'platform-architecture',
  '["dr", "site-failover", "mvp"]'::jsonb,
  '{
    "rpo_target_minutes": { "type": "integer", "min": 5 },
    "rto_target_minutes": { "type": "integer", "min": 15 }
  }'::jsonb,
  '{
    "rpo_target_minutes": 15,
    "rto_target_minutes": 60
  }'::jsonb,
  '{
    "requires_recovery_site": true,
    "requires_protection_groups": true
  }'::jsonb,
  '{"managed_by": "seed-data"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000103',
  'vcf-upgrade-runbook-standard',
  'VCF Standard Upgrade Runbook',
  'Ordered runbook template for standard VCF stack upgrades.',
  'upgrade',
  1,
  'active',
  'platform-architecture',
  '["upgrade", "vcf", "runbook"]'::jsonb,
  '{
    "source_vcf_version": { "type": "string" },
    "target_vcf_version": { "type": "string" },
    "maintenance_window_hours": { "type": "integer", "min": 1 }
  }'::jsonb,
  '{
    "source_vcf_version": "5.1.0",
    "target_vcf_version": "5.2.0",
    "maintenance_window_hours": 4
  }'::jsonb,
  '{
    "requires_precheck": true,
    "requires_backup": true,
    "requires_rollback_steps": true
  }'::jsonb,
  '{"managed_by": "seed-data"}'::jsonb
);

insert into template_instances (
  id,
  template_definition_id,
  customer_id,
  site_id,
  tenant_id,
  name,
  version,
  status,
  inputs,
  metadata,
  created_by
)
values
(
  '10000000-0000-0000-0000-000000000111',
  '10000000-0000-0000-0000-000000000101',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'Customer A Shared Infra Input Set',
  1,
  'saved',
  '{
    "site_count": 2,
    "management_domain_count": 1,
    "workload_domain_count": 1,
    "cluster_count_per_domain": 1,
    "host_count_per_cluster": 4,
    "vcenter_count": 1,
    "vcf_operations_count": 1
  }'::jsonb,
  '{"environment": "lab"}'::jsonb,
  'abhijit.patil'
);

insert into topology_plans (
  id,
  customer_id,
  site_id,
  tenant_id,
  name,
  description,
  version,
  status,
  source_type,
  template_definition_id,
  template_instance_id,
  created_by,
  tags,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000201',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'Customer A Shared Infra Topology',
  'Shared infrastructure topology for the Bangalore site default tenant.',
  1,
  'validated',
  'template',
  '10000000-0000-0000-0000-000000000101',
  '10000000-0000-0000-0000-000000000111',
  'abhijit.patil',
  '["shared-infra", "dual-site"]'::jsonb,
  '{"canvas_root": "datacenter", "generator_version": "mvp-rule-engine-v1"}'::jsonb
);

insert into topology_nodes (
  id,
  topology_plan_id,
  external_id,
  type,
  name,
  site_ref,
  tenant_ref,
  parent_external_id,
  properties,
  metadata,
  position_x,
  position_y
)
values
(
  '10000000-0000-0000-0000-000000000301',
  '10000000-0000-0000-0000-000000000201',
  'dc-blr-1',
  'datacenter',
  'Bangalore Datacenter',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  null,
  '{"site_role": "primary"}'::jsonb,
  '{"canvas_root": true}'::jsonb,
  120,
  120
),
(
  '10000000-0000-0000-0000-000000000302',
  '10000000-0000-0000-0000-000000000201',
  'mgmt-domain-1',
  'management-domain',
  'Management Domain 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'dc-blr-1',
  '{"domain_index": 1}'::jsonb,
  '{"generated": true}'::jsonb,
  300,
  180
),
(
  '10000000-0000-0000-0000-000000000303',
  '10000000-0000-0000-0000-000000000201',
  'wld-domain-1',
  'workload-domain',
  'Workload Domain 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'dc-blr-1',
  '{"domain_index": 1}'::jsonb,
  '{"generated": true}'::jsonb,
  620,
  180
),
(
  '10000000-0000-0000-0000-000000000304',
  '10000000-0000-0000-0000-000000000201',
  'sddc-manager-1',
  'sddc-manager',
  'SDDC Manager 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'mgmt-domain-1',
  '{"current_version": "5.1.0"}'::jsonb,
  '{"generated": true}'::jsonb,
  280,
  260
),
(
  '10000000-0000-0000-0000-000000000305',
  '10000000-0000-0000-0000-000000000201',
  'vcenter-1',
  'vcenter',
  'vCenter 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'mgmt-domain-1',
  '{"current_version": "8.0u2"}'::jsonb,
  '{"generated": true}'::jsonb,
  360,
  260
),
(
  '10000000-0000-0000-0000-000000000306',
  '10000000-0000-0000-0000-000000000201',
  'vcf-operations-1',
  'vcf-operations',
  'VCF Operations 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'mgmt-domain-1',
  '{"current_version": "9.0"}'::jsonb,
  '{"generated": true}'::jsonb,
  440,
  260
),
(
  '10000000-0000-0000-0000-000000000307',
  '10000000-0000-0000-0000-000000000201',
  'license-server-1',
  'license-server',
  'License Server 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'vcf-operations-1',
  '{"current_version": "1.0", "license_scope": "vcf-operations"}'::jsonb,
  '{"generated": true}'::jsonb,
  500,
  260
),
(
  '10000000-0000-0000-0000-000000000308',
  '10000000-0000-0000-0000-000000000201',
  'nsx-manager-1',
  'nsx-manager',
  'NSX Manager 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'mgmt-domain-1',
  '{"current_version": "4.1.0"}'::jsonb,
  '{"generated": true}'::jsonb,
  520,
  260
),
(
  '10000000-0000-0000-0000-000000000309',
  '10000000-0000-0000-0000-000000000201',
  'nsx-edge-1',
  'nsx-edge',
  'NSX Edge 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'wld-domain-1',
  '{"current_version": "4.1.0"}'::jsonb,
  '{"generated": true}'::jsonb,
  700,
  260
),
(
  '10000000-0000-0000-0000-000000000310',
  '10000000-0000-0000-0000-000000000201',
  'mgmt-cluster-1',
  'cluster',
  'Management Cluster 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'mgmt-domain-1',
  '{"capacity_cpu": 256, "capacity_memory_gb": 1024}'::jsonb,
  '{"generated": true}'::jsonb,
  360,
  360
),
(
  '10000000-0000-0000-0000-000000000311',
  '10000000-0000-0000-0000-000000000201',
  'wld-cluster-1',
  'cluster',
  'Workload Cluster 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'wld-domain-1',
  '{"capacity_cpu": 512, "capacity_memory_gb": 2048}'::jsonb,
  '{"generated": true}'::jsonb,
  740,
  360
),
(
  '10000000-0000-0000-0000-000000000312',
  '10000000-0000-0000-0000-000000000201',
  'esxi-host-1',
  'host',
  'ESXi Host 1',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'mgmt-cluster-1',
  '{"cpu_total": 64, "memory_total_gb": 256, "status_assumption": "healthy"}'::jsonb,
  '{"generated": true}'::jsonb,
  300,
  460
),
(
  '10000000-0000-0000-0000-000000000313',
  '10000000-0000-0000-0000-000000000201',
  'esxi-host-2',
  'host',
  'ESXi Host 2',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'mgmt-cluster-1',
  '{"cpu_total": 64, "memory_total_gb": 256, "status_assumption": "healthy"}'::jsonb,
  '{"generated": true}'::jsonb,
  380,
  460
),
(
  '10000000-0000-0000-0000-000000000314',
  '10000000-0000-0000-0000-000000000201',
  'esxi-host-3',
  'host',
  'ESXi Host 3',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'wld-cluster-1',
  '{"cpu_total": 128, "memory_total_gb": 512, "status_assumption": "healthy"}'::jsonb,
  '{"generated": true}'::jsonb,
  680,
  460
),
(
  '10000000-0000-0000-0000-000000000315',
  '10000000-0000-0000-0000-000000000201',
  'esxi-host-4',
  'host',
  'ESXi Host 4',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  'wld-cluster-1',
  '{"cpu_total": 128, "memory_total_gb": 512, "status_assumption": "healthy"}'::jsonb,
  '{"generated": true}'::jsonb,
  760,
  460
);

insert into topology_edges (
  id,
  topology_plan_id,
  external_id,
  type,
  source_external_id,
  target_external_id,
  properties,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000401',
  '10000000-0000-0000-0000-000000000201',
  'edge-dc-mgmt-domain',
  'contains',
  'dc-blr-1',
  'mgmt-domain-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000402',
  '10000000-0000-0000-0000-000000000201',
  'edge-dc-wld-domain',
  'contains',
  'dc-blr-1',
  'wld-domain-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000403',
  '10000000-0000-0000-0000-000000000201',
  'edge-mgmt-domain-sddc',
  'contains',
  'mgmt-domain-1',
  'sddc-manager-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000404',
  '10000000-0000-0000-0000-000000000201',
  'edge-mgmt-domain-vcenter',
  'contains',
  'mgmt-domain-1',
  'vcenter-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000405',
  '10000000-0000-0000-0000-000000000201',
  'edge-mgmt-domain-vcf-ops',
  'contains',
  'mgmt-domain-1',
  'vcf-operations-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000406',
  '10000000-0000-0000-0000-000000000201',
  'edge-vcf-ops-contains-license-server',
  'contains',
  'vcf-operations-1',
  'license-server-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000407',
  '10000000-0000-0000-0000-000000000201',
  'edge-vcf-ops-license',
  'licensed_by',
  'vcf-operations-1',
  'license-server-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000408',
  '10000000-0000-0000-0000-000000000201',
  'edge-mgmt-domain-nsx-manager',
  'contains',
  'mgmt-domain-1',
  'nsx-manager-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000409',
  '10000000-0000-0000-0000-000000000201',
  'edge-wld-domain-edge',
  'contains',
  'wld-domain-1',
  'nsx-edge-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000410',
  '10000000-0000-0000-0000-000000000201',
  'edge-mgmt-domain-cluster',
  'contains',
  'mgmt-domain-1',
  'mgmt-cluster-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000411',
  '10000000-0000-0000-0000-000000000201',
  'edge-wld-domain-cluster',
  'contains',
  'wld-domain-1',
  'wld-cluster-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000412',
  '10000000-0000-0000-0000-000000000201',
  'edge-mgmt-cluster-host-1',
  'contains',
  'mgmt-cluster-1',
  'esxi-host-1',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000413',
  '10000000-0000-0000-0000-000000000201',
  'edge-mgmt-cluster-host-2',
  'contains',
  'mgmt-cluster-1',
  'esxi-host-2',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000414',
  '10000000-0000-0000-0000-000000000201',
  'edge-wld-cluster-host-3',
  'contains',
  'wld-cluster-1',
  'esxi-host-3',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000415',
  '10000000-0000-0000-0000-000000000201',
  'edge-wld-cluster-host-4',
  'contains',
  'wld-cluster-1',
  'esxi-host-4',
  '{}'::jsonb,
  '{"generated": true}'::jsonb
);

insert into dr_plans (
  id,
  customer_id,
  site_id,
  tenant_id,
  topology_plan_id,
  template_definition_id,
  name,
  description,
  version,
  status,
  source_site_id,
  target_site_id,
  rpo_target_minutes,
  rto_target_minutes,
  failback_mode,
  notes,
  tags,
  metadata,
  created_by
)
values
(
  '10000000-0000-0000-0000-000000000501',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000201',
  '10000000-0000-0000-0000-000000000102',
  'Customer A Site Failover Plan',
  'Failover plan for the shared site infrastructure.',
  1,
  'validated',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000012',
  15,
  60,
  'planned',
  'Recovery site infrastructure is pre-provisioned.',
  '["site-failover"]'::jsonb,
  '{"generated_from_template": true}'::jsonb,
  'abhijit.patil'
);

insert into dr_plan_groups (
  id,
  dr_plan_id,
  external_id,
  name,
  sequence_order,
  group_type,
  protected_node_ids,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000511',
  '10000000-0000-0000-0000-000000000501',
  'group-management-services',
  'Management Services Recovery',
  1,
  'infrastructure',
  '["sddc-manager-1", "vcenter-1", "vcf-operations-1", "nsx-manager-1"]'::jsonb,
  '{"priority": "high"}'::jsonb
);

insert into dr_plan_steps (
  id,
  dr_plan_id,
  dr_plan_group_id,
  external_id,
  stage_name,
  sequence_order,
  step_type,
  action,
  target_node_ids,
  manual_approval_required,
  estimated_duration_minutes,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000521',
  '10000000-0000-0000-0000-000000000501',
  '10000000-0000-0000-0000-000000000511',
  'step-precheck-site-failure',
  'Precheck Site Failure',
  1,
  'precheck',
  'Validate outage and replication health before failover.',
  '["dc-blr-1"]'::jsonb,
  true,
  10,
  '{"owner_role": "operations"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000522',
  '10000000-0000-0000-0000-000000000501',
  '10000000-0000-0000-0000-000000000511',
  'step-recover-management-services',
  'Recover Management Services',
  2,
  'failover',
  'Recover management stack at the target site.',
  '["sddc-manager-1", "vcenter-1", "vcf-operations-1", "nsx-manager-1"]'::jsonb,
  false,
  25,
  '{"owner_role": "platform"}'::jsonb
);

insert into validation_runs (
  id,
  customer_id,
  site_id,
  tenant_id,
  topology_plan_id,
  dr_plan_id,
  upgrade_plan_id,
  validation_scope,
  status,
  summary,
  created_at,
  completed_at
)
values
(
  '10000000-0000-0000-0000-000000000601',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000201',
  '10000000-0000-0000-0000-000000000501',
  null,
  'dr',
  'completed',
  '{"errors": 0, "warnings": 1}'::jsonb,
  '2026-03-28T09:00:00Z',
  '2026-03-28T09:01:00Z'
);

insert into validation_issues (
  id,
  validation_run_id,
  severity,
  code,
  node_external_id,
  edge_external_id,
  message,
  remediation,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000611',
  '10000000-0000-0000-0000-000000000601',
  'warning',
  'RECOVERY_CAPACITY_MARGIN_LOW',
  'wld-cluster-1',
  null,
  'Recovery capacity margin is lower than the preferred threshold.',
  'Add spare host capacity at the recovery site or reduce protected load assumptions.',
  '{"capacity_margin_percent": 12}'::jsonb
);

insert into simulation_scenarios (
  id,
  customer_id,
  site_id,
  tenant_id,
  topology_plan_id,
  name,
  scenario_type,
  target_node_ids,
  rule_categories,
  parameters,
  metadata,
  created_by,
  created_at
)
values
(
  '10000000-0000-0000-0000-000000000701',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000201',
  'Primary Datacenter Outage',
  'datacenter-outage',
  '["dc-blr-1"]'::jsonb,
  '["failure-propagation", "dependency", "dr-mapping", "capacity-policy", "ownership-policy"]'::jsonb,
  '{"recovery_target_site_code": "hyd-recovery"}'::jsonb,
  '{"severity": "critical"}'::jsonb,
  'abhijit.patil',
  '2026-03-28T09:10:00Z'
);

insert into simulation_runs (
  id,
  customer_id,
  site_id,
  tenant_id,
  topology_plan_id,
  scenario_id,
  dr_plan_id,
  status,
  engine_version,
  summary,
  recommended_actions,
  started_at,
  finished_at,
  created_at
)
values
(
  '10000000-0000-0000-0000-000000000711',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000201',
  '10000000-0000-0000-0000-000000000701',
  '10000000-0000-0000-0000-000000000501',
  'completed',
  'mvp-rule-engine-v1',
  '{"failed_nodes": 8, "recovered_nodes": 4, "blocked_nodes": 1, "rto_compliance": "met", "critical_path_duration_minutes": 26, "remediation_count": 3}'::jsonb,
  '["Validate control-plane recovery ordering.", "Add recovery-site capacity headroom.", "Confirm topology and tenant ownership alignment."]'::jsonb,
  '2026-03-28T09:11:00Z',
  '2026-03-28T09:12:00Z',
  '2026-03-28T09:11:00Z'
);

insert into simulation_object_results (
  id,
  simulation_run_id,
  node_external_id,
  result_state,
  reason_codes,
  blocker_node_ids,
  estimated_recovery_time_minutes,
  estimated_downtime_minutes,
  recommended_action,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000721',
  '10000000-0000-0000-0000-000000000711',
  'dc-blr-1',
  'failed',
  '["DATACENTER_OUTAGE"]'::jsonb,
  '[]'::jsonb,
  null,
  30,
  'Validate failover scope and datacenter recovery sequencing.',
  '{"final_state": "unavailable"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000722',
  '10000000-0000-0000-0000-000000000711',
  'vcenter-1',
  'recovered',
  '["RECOVERED_AT_TARGET_SITE"]'::jsonb,
  '[]'::jsonb,
  20,
  20,
  'Verify control-plane health before continuing application recovery.',
  '{"target_site_code": "hyd-recovery"}'::jsonb
);

insert into simulation_blockers (
  id,
  simulation_run_id,
  code,
  severity,
  summary,
  blocking_node_ids,
  remediation,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000723',
  '10000000-0000-0000-0000-000000000711',
  'TENANT_SCOPE_REVIEW',
  'warning',
  'Ownership scope validation is enabled for this simulation run.',
  '[]'::jsonb,
  'Confirm topology, site, tenant, and DR plan belong to the same operational context.',
  '{"rule_category": "ownership-policy"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000724',
  '10000000-0000-0000-0000-000000000711',
  'RECOVERY_CAPACITY_HEADROOM_LOW',
  'critical',
  'Recovery cluster headroom is below the recommended threshold.',
  '["wld-cluster-1"]'::jsonb,
  'Add one more recovery-site host or reduce protected workload assumptions.',
  '{"rule_category": "capacity-policy"}'::jsonb
);

insert into simulation_impacts (
  id,
  simulation_run_id,
  node_external_id,
  impact_type,
  severity,
  details,
  estimated_duration_minutes,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000725',
  '10000000-0000-0000-0000-000000000711',
  'dc-blr-1',
  'unavailable',
  'critical',
  'Primary datacenter becomes unavailable for the duration of the outage simulation.',
  30,
  '{"scenario_type": "datacenter-outage"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000726',
  '10000000-0000-0000-0000-000000000711',
  'vcenter-1',
  'restarted',
  'warning',
  'vCenter control plane restarts during the simulated recovery path.',
  20,
  '{"rule_category": "dependency"}'::jsonb
);

insert into simulation_timeline_steps (
  id,
  simulation_run_id,
  sequence_order,
  stage_name,
  action,
  node_external_ids,
  status,
  duration_minutes,
  rule_categories,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000731',
  '10000000-0000-0000-0000-000000000711',
  1,
  'Mark Datacenter Down',
  'Mark Bangalore datacenter resources unavailable.',
  '["dc-blr-1", "mgmt-domain-1", "wld-domain-1"]'::jsonb,
  'completed',
  1,
  '["failure-propagation"]'::jsonb,
  '{"rule": "datacenter-down"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000732',
  '10000000-0000-0000-0000-000000000711',
  2,
  'Recover Management Services',
  'Recover management stack at the target site.',
  '["sddc-manager-1", "vcenter-1", "vcf-operations-1", "nsx-manager-1"]'::jsonb,
  'completed',
  25,
  '["dependency", "dr-mapping", "capacity-policy"]'::jsonb,
  '{"dr_group": "group-management-services"}'::jsonb
);

insert into upgrade_plans (
  id,
  customer_id,
  site_id,
  tenant_id,
  topology_plan_id,
  template_definition_id,
  name,
  description,
  version,
  status,
  source_vcf_version,
  target_vcf_version,
  maintenance_window,
  notes,
  metadata,
  created_by
)
values
(
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000201',
  '10000000-0000-0000-0000-000000000103',
  'Customer A Shared Infra Upgrade Plan',
  'Upgrade shared infrastructure from VCF 5.1.0 to 5.2.0.',
  1,
  'validated',
  '5.1.0',
  '5.2.0',
  '{"start": "2026-04-05T22:00:00Z", "duration_hours": 4}'::jsonb,
  'Upgrade plan assumes maintenance window approval has already been granted.',
  '{"runbook_template": "vcf-upgrade-runbook-standard"}'::jsonb,
  'abhijit.patil'
);

insert into upgrade_plan_components (
  id,
  upgrade_plan_id,
  topology_node_external_id,
  component_type,
  component_name,
  current_version,
  target_version,
  upgrade_group,
  sequence_order,
  status,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000811',
  '10000000-0000-0000-0000-000000000801',
  'sddc-manager-1',
  'sddc-manager',
  'SDDC Manager 1',
  '5.1.0',
  '5.2.0',
  'management-core',
  1,
  'ready',
  '{}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000812',
  '10000000-0000-0000-0000-000000000801',
  'vcenter-1',
  'vcenter',
  'vCenter 1',
  '8.0u2',
  '8.0u3',
  'management-core',
  2,
  'ready',
  '{}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000813',
  '10000000-0000-0000-0000-000000000801',
  'nsx-manager-1',
  'nsx-manager',
  'NSX Manager 1',
  '4.1.0',
  '4.2.0',
  'network-core',
  3,
  'ready',
  '{}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000814',
  '10000000-0000-0000-0000-000000000801',
  'esxi-host-1',
  'esxi-host',
  'ESXi Host 1',
  '8.0u2',
  '8.0u3',
  'compute-batch-1',
  4,
  'ready',
  '{}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000815',
  '10000000-0000-0000-0000-000000000801',
  'license-server-1',
  'license-server',
  'License Server 1',
  '1.0',
  '1.1',
  'management-core',
  5,
  'ready',
  '{}'::jsonb
);

insert into upgrade_plan_steps (
  id,
  upgrade_plan_id,
  component_id,
  external_id,
  step_name,
  step_type,
  sequence_order,
  instructions,
  target_node_ids,
  prerequisite_step_ids,
  manual_approval_required,
  estimated_duration_minutes,
  rollback_instructions,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000821',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000811',
  'step-upgrade-precheck',
  'Run Upgrade Prechecks',
  'precheck',
  1,
  'Run SDDC Manager prechecks for the target release and verify backups.',
  '["sddc-manager-1", "vcenter-1", "nsx-manager-1"]'::jsonb,
  '[]'::jsonb,
  true,
  15,
  'N/A',
  '{"stage": "preparation"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000822',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000811',
  'step-sddc-backup',
  'Backup SDDC Manager',
  'backup',
  2,
  'Create a full backup of SDDC Manager and export configuration state.',
  '["sddc-manager-1"]'::jsonb,
  '["step-upgrade-precheck"]'::jsonb,
  false,
  10,
  'Restore the last successful SDDC Manager backup.',
  '{"stage": "preparation"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000823',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000811',
  'step-upgrade-sddc-manager',
  'Upgrade SDDC Manager',
  'upgrade',
  3,
  'Upgrade SDDC Manager from 5.1.0 to 5.2.0.',
  '["sddc-manager-1"]'::jsonb,
  '["step-sddc-backup"]'::jsonb,
  true,
  30,
  'Rollback using the SDDC Manager backup and stop further upgrade steps.',
  '{"stage": "management-core"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000824',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000812',
  'step-upgrade-vcenter',
  'Upgrade vCenter',
  'upgrade',
  4,
  'Upgrade vCenter after SDDC Manager upgrade validation completes.',
  '["vcenter-1"]'::jsonb,
  '["step-upgrade-sddc-manager"]'::jsonb,
  true,
  35,
  'Rollback vCenter snapshot and pause the maintenance window.',
  '{"stage": "management-core"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000825',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000813',
  'step-upgrade-nsx-manager',
  'Upgrade NSX Manager',
  'upgrade',
  5,
  'Upgrade NSX Manager after vCenter is stable on the target release.',
  '["nsx-manager-1"]'::jsonb,
  '["step-upgrade-vcenter"]'::jsonb,
  false,
  30,
  'Rollback the NSX Manager appliance to the last validated snapshot.',
  '{"stage": "network-core"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000826',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000814',
  'step-upgrade-esxi-host-1',
  'Upgrade ESXi Host 1',
  'upgrade',
  6,
  'Place ESXi Host 1 into maintenance mode and apply the target image.',
  '["esxi-host-1"]'::jsonb,
  '["step-upgrade-nsx-manager"]'::jsonb,
  false,
  25,
  'Revert host image if remediation is supported, otherwise halt batch progression.',
  '{"stage": "compute-batch-1"}'::jsonb
);

insert into upgrade_simulation_scenarios (
  id,
  customer_id,
  site_id,
  tenant_id,
  upgrade_plan_id,
  name,
  scenario_type,
  rule_categories,
  parameters,
  metadata,
  created_by,
  created_at
)
values
(
  '10000000-0000-0000-0000-000000000901',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000801',
  'Standard Upgrade Dry Run',
  'standard-upgrade',
  '["upgrade-execution", "dependency", "capacity-policy", "ownership-policy"]'::jsonb,
  '{"maintenance_window_hours": 4}'::jsonb,
  '{"simulation_goal": "timeline-and-impact"}'::jsonb,
  'abhijit.patil',
  '2026-03-28T09:20:00Z'
),
(
  '10000000-0000-0000-0000-000000000902',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000801',
  'Midway Failure Dry Run',
  'midway-failure',
  '["upgrade-execution", "dependency", "capacity-policy"]'::jsonb,
  '{"fail_step_external_id": "step-upgrade-vcenter"}'::jsonb,
  '{"simulation_goal": "rollback-evaluation"}'::jsonb,
  'abhijit.patil',
  '2026-03-28T09:22:00Z'
),
(
  '10000000-0000-0000-0000-000000000903',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000801',
  'Maintenance Window Overrun Dry Run',
  'maintenance-window-overrun',
  '["upgrade-execution", "capacity-policy"]'::jsonb,
  '{"maintenance_window_hours": 1}'::jsonb,
  '{"simulation_goal": "window-overrun"}'::jsonb,
  'abhijit.patil',
  '2026-03-28T09:23:00Z'
);

insert into upgrade_simulation_runs (
  id,
  customer_id,
  site_id,
  tenant_id,
  upgrade_plan_id,
  scenario_id,
  status,
  engine_version,
  summary,
  recommended_actions,
  started_at,
  finished_at,
  created_at
)
values
(
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000901',
  'completed',
  'mvp-upgrade-sim-v1',
  '{"completed_steps": 6, "blocked_steps": 0, "rollback_events": 0, "total_duration_minutes": 145}'::jsonb,
  '["Confirm version compatibility before execution.", "Validate rollback paths for management components."]'::jsonb,
  '2026-03-28T09:25:00Z',
  '2026-03-28T09:26:00Z',
  '2026-03-28T09:25:00Z'
),
(
  '10000000-0000-0000-0000-000000000912',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000902',
  'completed',
  'mvp-upgrade-sim-v1',
  '{"completed_steps": 3, "blocked_steps": 2, "rollback_events": 1, "total_duration_minutes": 90, "critical_path_duration_minutes": 90}'::jsonb,
  '["Pause downstream steps.", "Trigger vCenter rollback.", "Review prerequisite validation before reattempting the upgrade."]'::jsonb,
  '2026-03-28T09:27:00Z',
  '2026-03-28T09:28:00Z',
  '2026-03-28T09:27:00Z'
),
(
  '10000000-0000-0000-0000-000000000913',
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000011',
  '10000000-0000-0000-0000-000000000031',
  '10000000-0000-0000-0000-000000000801',
  '10000000-0000-0000-0000-000000000903',
  'completed',
  'mvp-upgrade-sim-v1',
  '{"completed_steps": 6, "blocked_steps": 0, "rollback_events": 0, "total_duration_minutes": 145, "maintenance_window_overrun_minutes": 85}'::jsonb,
  '["Increase the maintenance window.", "Split compute-host upgrades into multiple batches."]'::jsonb,
  '2026-03-28T09:29:00Z',
  '2026-03-28T09:30:00Z',
  '2026-03-28T09:29:00Z'
);

insert into upgrade_simulation_step_results (
  id,
  upgrade_simulation_run_id,
  upgrade_plan_step_id,
  sequence_order,
  predicted_status,
  precheck_status,
  estimated_duration_minutes,
  started_offset_minutes,
  ended_offset_minutes,
  blocking_reason,
  rollback_required,
  recommended_action,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000921',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000821',
  1,
  'completed',
  'passed',
  15,
  0,
  15,
  null,
  false,
  'Resolve any precheck failures before scheduling the window.',
  '{"step_external_id": "step-upgrade-precheck"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000922',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000822',
  2,
  'completed',
  'not_applicable',
  10,
  15,
  25,
  null,
  false,
  'Verify backup retention and restore readiness.',
  '{"step_external_id": "step-sddc-backup"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000923',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000823',
  3,
  'completed',
  'not_applicable',
  30,
  25,
  55,
  null,
  false,
  'Validate SDDC Manager health before proceeding to dependent components.',
  '{"step_external_id": "step-upgrade-sddc-manager"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000924',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000824',
  4,
  'completed',
  'not_applicable',
  35,
  55,
  90,
  null,
  false,
  'Confirm vCenter services are healthy before continuing the upgrade.',
  '{"step_external_id": "step-upgrade-vcenter"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000925',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000825',
  5,
  'completed',
  'not_applicable',
  30,
  90,
  120,
  null,
  false,
  'Verify NSX Manager cluster health before beginning host upgrades.',
  '{"step_external_id": "step-upgrade-nsx-manager"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000926',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000826',
  6,
  'completed',
  'not_applicable',
  25,
  120,
  145,
  null,
  false,
  'Check workload evacuation and maintenance mode completion.',
  '{"step_external_id": "step-upgrade-esxi-host-1"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000927',
  '10000000-0000-0000-0000-000000000912',
  '10000000-0000-0000-0000-000000000821',
  1,
  'completed',
  'passed',
  15,
  0,
  15,
  null,
  false,
  'Resolve any precheck failures before resuming the plan.',
  '{"step_external_id": "step-upgrade-precheck"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000928',
  '10000000-0000-0000-0000-000000000912',
  '10000000-0000-0000-0000-000000000822',
  2,
  'completed',
  'not_applicable',
  10,
  15,
  25,
  null,
  false,
  'Ensure backup integrity before retrying the maintenance sequence.',
  '{"step_external_id": "step-sddc-backup"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000929',
  '10000000-0000-0000-0000-000000000912',
  '10000000-0000-0000-0000-000000000823',
  3,
  'completed',
  'not_applicable',
  30,
  25,
  55,
  null,
  false,
  'Validate management-plane health before dependent steps.',
  '{"step_external_id": "step-upgrade-sddc-manager"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000930',
  '10000000-0000-0000-0000-000000000912',
  '10000000-0000-0000-0000-000000000824',
  4,
  'failed',
  'not_applicable',
  35,
  55,
  90,
  'vCenter upgrade validation failed in the simulated midway failure scenario.',
  true,
  'Trigger rollback and halt downstream steps.',
  '{"step_external_id": "step-upgrade-vcenter"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000931',
  '10000000-0000-0000-0000-000000000912',
  '10000000-0000-0000-0000-000000000825',
  5,
  'blocked',
  'not_applicable',
  30,
  null,
  null,
  'Blocked because step-upgrade-vcenter failed.',
  false,
  'Wait for successful rollback of the failed vCenter step.',
  '{"step_external_id": "step-upgrade-nsx-manager"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000932',
  '10000000-0000-0000-0000-000000000912',
  '10000000-0000-0000-0000-000000000826',
  6,
  'skipped',
  'not_applicable',
  25,
  null,
  null,
  'Skipped after upstream failure halted the upgrade batch.',
  false,
  'Reschedule the host upgrade after the failed management-plane step is resolved.',
  '{"step_external_id": "step-upgrade-esxi-host-1"}'::jsonb
);

insert into upgrade_simulation_blockers (
  id,
  upgrade_simulation_run_id,
  code,
  severity,
  summary,
  blocking_node_ids,
  remediation,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000933',
  '10000000-0000-0000-0000-000000000912',
  'UPGRADE_STEP_FAILED',
  'critical',
  'The upgrade sequence is blocked after the simulated vCenter failure.',
  '["vcenter-1"]'::jsonb,
  'Rollback vCenter and re-run prerequisite validation before resuming downstream steps.',
  '{"step_external_id": "step-upgrade-vcenter"}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000934',
  '10000000-0000-0000-0000-000000000913',
  'MAINTENANCE_WINDOW_OVERRUN',
  'warning',
  'The simulated upgrade sequence exceeds the allowed maintenance window.',
  '["sddc-manager-1", "vcenter-1", "nsx-manager-1", "esxi-host-1"]'::jsonb,
  'Increase the maintenance window or split the plan into multiple execution batches.',
  '{"maintenance_window_overrun_minutes": 85}'::jsonb
);

insert into upgrade_simulation_impacts (
  id,
  upgrade_simulation_run_id,
  upgrade_plan_step_id,
  node_external_id,
  impact_type,
  severity,
  details,
  estimated_duration_minutes,
  metadata
)
values
(
  '10000000-0000-0000-0000-000000000941',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000823',
  'sddc-manager-1',
  'restarted',
  'warning',
  'SDDC Manager is temporarily unavailable during the upgrade step.',
  30,
  '{}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000942',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000824',
  'vcenter-1',
  'unavailable',
  'warning',
  'vCenter control plane is unavailable during the simulated upgrade window.',
  35,
  '{}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000943',
  '10000000-0000-0000-0000-000000000911',
  '10000000-0000-0000-0000-000000000826',
  'esxi-host-1',
  'degraded',
  'warning',
  'One host is in maintenance mode during the upgrade batch.',
  25,
  '{}'::jsonb
),
(
  '10000000-0000-0000-0000-000000000944',
  '10000000-0000-0000-0000-000000000912',
  '10000000-0000-0000-0000-000000000824',
  'vcenter-1',
  'blocked',
  'critical',
  'vCenter remains in failed-upgrade state pending rollback.',
  35,
  '{"rollback_required": true}'::jsonb
);

commit;
