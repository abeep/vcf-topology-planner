begin;

create table if not exists customers (
  id uuid primary key,
  external_ref text unique,
  name text not null,
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sites (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  code text not null,
  name text not null,
  region text,
  site_role text check (site_role in ('primary', 'recovery', 'secondary', 'shared')),
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, code)
);

create table if not exists departments (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, code)
);

create table if not exists tenants (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  department_id uuid references departments(id) on delete set null,
  name text not null,
  tenant_type text not null check (tenant_type in ('default', 'department')),
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists template_definitions (
  id uuid primary key,
  slug text not null unique,
  name text not null,
  description text,
  category text not null check (category in ('topology', 'dr', 'upgrade')),
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'active', 'deprecated', 'archived')),
  owner text,
  tags jsonb not null default '[]'::jsonb,
  input_schema jsonb not null default '{}'::jsonb,
  defaults jsonb not null default '{}'::jsonb,
  policy_rules jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists template_instances (
  id uuid primary key,
  template_definition_id uuid not null references template_definitions(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'generated', 'saved', 'archived')),
  inputs jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists topology_plans (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  description text,
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'active', 'validated', 'archived')),
  source_type text not null check (source_type in ('template', 'manual', 'imported')),
  template_definition_id uuid references template_definitions(id) on delete set null,
  template_instance_id uuid references template_instances(id) on delete set null,
  created_by text,
  tags jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists topology_nodes (
  id uuid primary key,
  topology_plan_id uuid not null references topology_plans(id) on delete cascade,
  external_id text not null,
  type text not null check (
    type in (
      'datacenter',
      'management-domain',
      'workload-domain',
      'cluster',
      'host',
      'datastore',
      'network-segment',
      'virtual-machine',
      'application-group',
      'protection-group',
      'recovery-plan',
      'vcenter',
      'vcf-operations',
      'license-server',
      'sddc-manager',
      'nsx-manager',
      'nsx-edge'
    )
  ),
  name text not null,
  site_ref uuid references sites(id) on delete set null,
  tenant_ref uuid references tenants(id) on delete set null,
  parent_external_id text,
  properties jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  position_x numeric(12,2),
  position_y numeric(12,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (topology_plan_id, external_id)
);

create table if not exists topology_edges (
  id uuid primary key,
  topology_plan_id uuid not null references topology_plans(id) on delete cascade,
  external_id text not null,
  type text not null check (
    type in (
      'contains',
      'connected_to',
      'depends_on',
      'protected_by',
      'recovers_to',
      'member_of',
      'manages',
      'observes',
      'licensed_by'
    )
  ),
  source_external_id text not null,
  target_external_id text not null,
  properties jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (topology_plan_id, external_id),
  unique (topology_plan_id, type, source_external_id, target_external_id),
  check (source_external_id <> target_external_id)
);

create table if not exists dr_plans (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  topology_plan_id uuid not null references topology_plans(id) on delete cascade,
  template_definition_id uuid references template_definitions(id) on delete set null,
  name text not null,
  description text,
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'active', 'validated', 'archived')),
  source_site_id uuid references sites(id) on delete set null,
  target_site_id uuid references sites(id) on delete set null,
  rpo_target_minutes integer check (rpo_target_minutes is null or rpo_target_minutes >= 0),
  rto_target_minutes integer check (rto_target_minutes is null or rto_target_minutes >= 0),
  failback_mode text check (failback_mode in ('manual', 'planned', 'automatic')),
  notes text,
  tags jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists dr_plan_groups (
  id uuid primary key,
  dr_plan_id uuid not null references dr_plans(id) on delete cascade,
  external_id text not null,
  name text not null,
  sequence_order integer not null check (sequence_order > 0),
  group_type text not null check (group_type in ('application', 'infrastructure', 'recovery')),
  protected_node_ids jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (dr_plan_id, external_id),
  unique (dr_plan_id, sequence_order)
);

create table if not exists dr_plan_steps (
  id uuid primary key,
  dr_plan_id uuid not null references dr_plans(id) on delete cascade,
  dr_plan_group_id uuid references dr_plan_groups(id) on delete set null,
  external_id text not null,
  stage_name text not null,
  sequence_order integer not null check (sequence_order > 0),
  step_type text not null check (step_type in ('precheck', 'failover', 'postcheck', 'failback', 'manual')),
  action text not null,
  target_node_ids jsonb not null default '[]'::jsonb,
  manual_approval_required boolean not null default false,
  estimated_duration_minutes integer check (estimated_duration_minutes is null or estimated_duration_minutes >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (dr_plan_id, external_id),
  unique (dr_plan_id, sequence_order)
);

create table if not exists validation_runs (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  topology_plan_id uuid not null references topology_plans(id) on delete cascade,
  dr_plan_id uuid references dr_plans(id) on delete cascade,
  upgrade_plan_id uuid,
  validation_scope text not null check (validation_scope in ('topology', 'dr', 'upgrade')),
  status text not null check (status in ('pending', 'completed', 'failed')),
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists validation_issues (
  id uuid primary key,
  validation_run_id uuid not null references validation_runs(id) on delete cascade,
  severity text not null check (severity in ('error', 'warning', 'info')),
  code text not null,
  node_external_id text,
  edge_external_id text,
  message text not null,
  remediation text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists simulation_scenarios (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  topology_plan_id uuid not null references topology_plans(id) on delete cascade,
  name text not null,
  scenario_type text not null check (
    scenario_type in (
      'site-outage',
      'datacenter-outage',
      'cluster-outage',
      'host-outage',
      'network-segment-outage',
      'storage-target-outage',
      'vcenter-outage',
      'sddc-manager-outage',
      'nsx-manager-outage',
      'nsx-edge-outage',
      'partial-control-plane-outage',
      'partial-capacity-exhaustion',
      'planned-maintenance-mode'
    )
  ),
  target_node_ids jsonb not null default '[]'::jsonb,
  rule_categories jsonb not null default '[]'::jsonb,
  parameters jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists simulation_runs (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  topology_plan_id uuid not null references topology_plans(id) on delete cascade,
  scenario_id uuid not null references simulation_scenarios(id) on delete cascade,
  dr_plan_id uuid references dr_plans(id) on delete set null,
  status text not null check (status in ('pending', 'running', 'completed', 'failed')),
  engine_version text not null default 'mvp-rule-engine-v1',
  summary jsonb not null default '{}'::jsonb,
  recommended_actions jsonb not null default '[]'::jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists simulation_object_results (
  id uuid primary key,
  simulation_run_id uuid not null references simulation_runs(id) on delete cascade,
  node_external_id text not null,
  result_state text not null check (
    result_state in (
      'healthy',
      'failed',
      'impacted',
      'recoverable',
      'recovered',
      'blocked',
      'unprotected'
    )
  ),
  reason_codes jsonb not null default '[]'::jsonb,
  blocker_node_ids jsonb not null default '[]'::jsonb,
  estimated_recovery_time_minutes integer check (estimated_recovery_time_minutes is null or estimated_recovery_time_minutes >= 0),
  estimated_downtime_minutes integer check (estimated_downtime_minutes is null or estimated_downtime_minutes >= 0),
  recommended_action text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (simulation_run_id, node_external_id)
);

create table if not exists simulation_blockers (
  id uuid primary key,
  simulation_run_id uuid not null references simulation_runs(id) on delete cascade,
  code text not null,
  severity text not null check (severity in ('info', 'warning', 'critical')),
  summary text not null,
  blocking_node_ids jsonb not null default '[]'::jsonb,
  remediation text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists simulation_impacts (
  id uuid primary key,
  simulation_run_id uuid not null references simulation_runs(id) on delete cascade,
  node_external_id text not null,
  impact_type text not null check (impact_type in ('degraded', 'unavailable', 'restarted', 'blocked', 'validated')),
  severity text not null check (severity in ('info', 'warning', 'critical')),
  details text not null,
  estimated_duration_minutes integer check (estimated_duration_minutes is null or estimated_duration_minutes >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists simulation_timeline_steps (
  id uuid primary key,
  simulation_run_id uuid not null references simulation_runs(id) on delete cascade,
  sequence_order integer not null check (sequence_order > 0),
  stage_name text not null,
  action text not null,
  node_external_ids jsonb not null default '[]'::jsonb,
  status text not null check (status in ('completed', 'blocked', 'skipped', 'simulated')),
  duration_minutes integer check (duration_minutes is null or duration_minutes >= 0),
  rule_categories jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (simulation_run_id, sequence_order)
);

create table if not exists upgrade_plans (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  topology_plan_id uuid not null references topology_plans(id) on delete cascade,
  template_definition_id uuid references template_definitions(id) on delete set null,
  name text not null,
  description text,
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'validated', 'approved', 'scheduled', 'in_progress', 'completed', 'archived')),
  source_vcf_version text not null,
  target_vcf_version text not null,
  maintenance_window jsonb not null default '{}'::jsonb,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists upgrade_plan_components (
  id uuid primary key,
  upgrade_plan_id uuid not null references upgrade_plans(id) on delete cascade,
  topology_node_external_id text,
  component_type text not null check (
    component_type in (
      'sddc-manager',
      'vcenter',
      'nsx-manager',
      'nsx-edge',
      'esxi-host',
      'vcf-operations',
      'license-server'
    )
  ),
  component_name text not null,
  current_version text not null,
  target_version text not null,
  upgrade_group text,
  sequence_order integer not null check (sequence_order > 0),
  status text not null default 'planned' check (status in ('planned', 'ready', 'blocked', 'completed', 'skipped')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (upgrade_plan_id, sequence_order, component_name)
);

create table if not exists upgrade_plan_steps (
  id uuid primary key,
  upgrade_plan_id uuid not null references upgrade_plans(id) on delete cascade,
  component_id uuid references upgrade_plan_components(id) on delete set null,
  external_id text not null,
  step_name text not null,
  step_type text not null check (step_type in ('precheck', 'backup', 'upgrade', 'validate', 'rollback', 'postcheck', 'manual')),
  sequence_order integer not null check (sequence_order > 0),
  instructions text not null,
  target_node_ids jsonb not null default '[]'::jsonb,
  prerequisite_step_ids jsonb not null default '[]'::jsonb,
  manual_approval_required boolean not null default false,
  estimated_duration_minutes integer check (estimated_duration_minutes is null or estimated_duration_minutes >= 0),
  rollback_instructions text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (upgrade_plan_id, external_id),
  unique (upgrade_plan_id, sequence_order)
);

create table if not exists upgrade_simulation_scenarios (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  upgrade_plan_id uuid not null references upgrade_plans(id) on delete cascade,
  name text not null,
  scenario_type text not null check (
    scenario_type in (
      'standard-upgrade',
      'missing-prerequisite',
      'midway-failure',
      'unsupported-version-jump',
      'maintenance-window-overrun'
    )
  ),
  rule_categories jsonb not null default '[]'::jsonb,
  parameters jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists upgrade_simulation_runs (
  id uuid primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  site_id uuid not null references sites(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  upgrade_plan_id uuid not null references upgrade_plans(id) on delete cascade,
  scenario_id uuid not null references upgrade_simulation_scenarios(id) on delete cascade,
  status text not null check (status in ('pending', 'running', 'completed', 'failed')),
  engine_version text not null default 'mvp-upgrade-sim-v1',
  summary jsonb not null default '{}'::jsonb,
  recommended_actions jsonb not null default '[]'::jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists upgrade_simulation_step_results (
  id uuid primary key,
  upgrade_simulation_run_id uuid not null references upgrade_simulation_runs(id) on delete cascade,
  upgrade_plan_step_id uuid not null references upgrade_plan_steps(id) on delete cascade,
  sequence_order integer not null check (sequence_order > 0),
  predicted_status text not null check (predicted_status in ('ready', 'completed', 'blocked', 'failed', 'skipped')),
  precheck_status text check (precheck_status in ('passed', 'failed', 'not_applicable')),
  estimated_duration_minutes integer check (estimated_duration_minutes is null or estimated_duration_minutes >= 0),
  started_offset_minutes integer check (started_offset_minutes is null or started_offset_minutes >= 0),
  ended_offset_minutes integer check (ended_offset_minutes is null or ended_offset_minutes >= 0),
  blocking_reason text,
  rollback_required boolean not null default false,
  recommended_action text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (upgrade_simulation_run_id, upgrade_plan_step_id),
  unique (upgrade_simulation_run_id, sequence_order)
);

create table if not exists upgrade_simulation_blockers (
  id uuid primary key,
  upgrade_simulation_run_id uuid not null references upgrade_simulation_runs(id) on delete cascade,
  code text not null,
  severity text not null check (severity in ('info', 'warning', 'critical')),
  summary text not null,
  blocking_node_ids jsonb not null default '[]'::jsonb,
  remediation text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists upgrade_simulation_impacts (
  id uuid primary key,
  upgrade_simulation_run_id uuid not null references upgrade_simulation_runs(id) on delete cascade,
  upgrade_plan_step_id uuid references upgrade_plan_steps(id) on delete cascade,
  node_external_id text not null,
  impact_type text not null check (impact_type in ('degraded', 'unavailable', 'restarted', 'blocked', 'validated')),
  severity text not null check (severity in ('info', 'warning', 'critical')),
  details text,
  estimated_duration_minutes integer check (estimated_duration_minutes is null or estimated_duration_minutes >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table upgrade_simulation_impacts
  add column if not exists estimated_duration_minutes integer;

alter table upgrade_simulation_impacts
  drop constraint if exists upgrade_simulation_impacts_estimated_duration_minutes_check;

alter table upgrade_simulation_impacts
  add constraint upgrade_simulation_impacts_estimated_duration_minutes_check
  check (estimated_duration_minutes is null or estimated_duration_minutes >= 0);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'fk_validation_runs_upgrade_plan'
  ) then
    alter table validation_runs
      add constraint fk_validation_runs_upgrade_plan
      foreign key (upgrade_plan_id) references upgrade_plans(id) on delete cascade;
  end if;
end $$;

create index if not exists idx_sites_customer on sites(customer_id);
create index if not exists idx_departments_customer on departments(customer_id);
create index if not exists idx_tenants_customer on tenants(customer_id);
create index if not exists idx_tenants_site on tenants(site_id);
create index if not exists idx_tenants_department on tenants(department_id);
create unique index if not exists uq_tenants_default_per_site
  on tenants(site_id)
  where tenant_type = 'default';
create unique index if not exists uq_tenants_department_per_site
  on tenants(site_id, department_id)
  where tenant_type = 'department';

create index if not exists idx_template_instances_definition on template_instances(template_definition_id);
create index if not exists idx_template_instances_customer_site_tenant on template_instances(customer_id, site_id, tenant_id);

create index if not exists idx_topology_plans_customer_site_tenant on topology_plans(customer_id, site_id, tenant_id);
create index if not exists idx_topology_nodes_plan on topology_nodes(topology_plan_id);
create index if not exists idx_topology_nodes_plan_type on topology_nodes(topology_plan_id, type);
create index if not exists idx_topology_nodes_plan_parent on topology_nodes(topology_plan_id, parent_external_id);
create index if not exists idx_topology_nodes_site_ref on topology_nodes(site_ref);
create index if not exists idx_topology_nodes_tenant_ref on topology_nodes(tenant_ref);
create index if not exists idx_topology_edges_plan on topology_edges(topology_plan_id);
create index if not exists idx_topology_edges_plan_source on topology_edges(topology_plan_id, source_external_id);
create index if not exists idx_topology_edges_plan_target on topology_edges(topology_plan_id, target_external_id);
create index if not exists idx_topology_edges_plan_type on topology_edges(topology_plan_id, type);

create index if not exists idx_dr_plans_scope on dr_plans(customer_id, site_id, tenant_id);
create index if not exists idx_dr_plan_groups_plan on dr_plan_groups(dr_plan_id);
create index if not exists idx_dr_plan_steps_plan on dr_plan_steps(dr_plan_id);

create index if not exists idx_validation_runs_scope on validation_runs(customer_id, site_id, tenant_id);
create index if not exists idx_validation_runs_topology on validation_runs(topology_plan_id);
create index if not exists idx_validation_issues_run on validation_issues(validation_run_id);

create index if not exists idx_simulation_scenarios_scope on simulation_scenarios(customer_id, site_id, tenant_id);
create index if not exists idx_simulation_runs_scope on simulation_runs(customer_id, site_id, tenant_id);
create index if not exists idx_simulation_runs_scenario on simulation_runs(scenario_id);
create index if not exists idx_simulation_object_results_run on simulation_object_results(simulation_run_id);
create index if not exists idx_simulation_blockers_run on simulation_blockers(simulation_run_id);
create index if not exists idx_simulation_impacts_run on simulation_impacts(simulation_run_id);
create index if not exists idx_simulation_timeline_steps_run on simulation_timeline_steps(simulation_run_id);

create index if not exists idx_upgrade_plans_scope on upgrade_plans(customer_id, site_id, tenant_id);
create index if not exists idx_upgrade_plan_components_plan on upgrade_plan_components(upgrade_plan_id);
create index if not exists idx_upgrade_plan_steps_plan on upgrade_plan_steps(upgrade_plan_id);
create index if not exists idx_upgrade_sim_scenarios_scope on upgrade_simulation_scenarios(customer_id, site_id, tenant_id);
create index if not exists idx_upgrade_sim_runs_scope on upgrade_simulation_runs(customer_id, site_id, tenant_id);
create index if not exists idx_upgrade_sim_runs_scenario on upgrade_simulation_runs(scenario_id);
create index if not exists idx_upgrade_sim_step_results_run on upgrade_simulation_step_results(upgrade_simulation_run_id);
create index if not exists idx_upgrade_sim_blockers_run on upgrade_simulation_blockers(upgrade_simulation_run_id);
create index if not exists idx_upgrade_sim_impacts_run on upgrade_simulation_impacts(upgrade_simulation_run_id);

commit;
