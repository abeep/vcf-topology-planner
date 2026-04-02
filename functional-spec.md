# VCF Topology Planner MVP Functional Specification

## 1. Purpose

This document refines the product requirements into an implementation-ready MVP specification for `vcf-topology-planner`.

The goal of the MVP is to provide:

- A visual VCF topology editor
- A customer, site, department, and tenant-aware ownership model
- A palette of supported infrastructure and DR objects
- Topology templates
- DR plan authoring
- DR templates
- Upgrade plan authoring
- Deterministic rule-based outage simulation
- Deterministic step-by-step upgrade simulation
- Validation of topology and DR plan completeness

## 2. MVP Scope

The MVP includes:

- Two-site VCF topology modeling
- Customer, site, department, and tenant ownership modeling
- Core infrastructure node types
- Typed relationships between nodes
- DR plan definition for protected workloads and groups
- Upgrade plan definition for VCF stack components
- Rule-based simulation for key outage scenarios
- Step-by-step upgrade simulation for planned maintenance flows
- Validation of modeling and DR plan rules
- Save and load support

The MVP excludes:

- Live discovery from VMware APIs
- Real-time telemetry-driven simulation
- Automated execution of DR runbooks
- Multi-user collaborative editing
- Deep VMware SRM or Live Site Recovery integration

## 3. MVP User Roles

The MVP assumes a single authenticated user model or a simple team model without advanced RBAC.

Authentication is not required for the first development milestone.

Advanced role-based access control is out of scope for MVP.

### 3.1 Ownership Model

The MVP shall support these ownership entities:

- Customer
- Site
- Department
- Tenant

Ownership rules:

- A customer may have multiple sites.
- A customer may have multiple departments.
- Each department shall be represented as a tenant.
- Each site shall have one default tenant for shared infrastructure topology.
- A topology shall belong to exactly one tenant and one site.
- Shared VCF infrastructure topology shall belong to the site default tenant.
- Department-specific topology, DR plans, and upgrade plans shall belong to the corresponding department tenant.
- Site is a scoping entity and is not required to be rendered as a top-level canvas node.
- The canvas shall render the topology for a selected site and tenant context.

## 4. Topology Modeling Scope

### 4.1 Supported Node Types

The MVP shall support the following node types (aligned with product requirements and template-driven generation):

- Site (ownership and scoping; not the default draggable canvas root)
- Datacenter
- Management Domain
- Workload Domain
- Cluster
- Host
- vCenter
- VCF Operations
- License Server (including for VCF Operations licensing relationships)
- NSX Manager
- NSX Edge
- SDDC Manager
- Datastore
- Network Segment
- Virtual Machine
- Application Group
- Protection Group
- Recovery Plan

### 4.2 Optional Future Node Types

The following node types may be added later without breaking the core schema:

- vSAN Cluster
- Gateway (generic)
- Edge (generic network edge beyond NSX Edge)
- Storage Policy
- Availability Zone

### 4.3 Required Node Properties

All nodes shall have:

- `id`
- `type`
- `name`
- `site_id` where applicable
- `tenant_id` where applicable
- `metadata`
- `position`
- `created_at`
- `updated_at`

Node-specific required properties:

1. Site
- `site_role` with values such as `primary` or `recovery`

2. Datacenter
- `site_id`

3. Management Domain
- `site_id`
- `datacenter_id`

4. Workload Domain
- `site_id`
- `datacenter_id`

5. Cluster
- `site_id`
- `domain_id`
- `capacity_cpu`
- `capacity_memory`

6. Host
- `cluster_id`
- `cpu_total`
- `memory_total`
- `status_assumption`

7. Datastore
- `site_id`
- `capacity_total`
- `capacity_used`
- `replication_enabled`

8. Network Segment
- `site_id`
- `cidr` or `logical_name`

9. Virtual Machine
- `cluster_id`
- `datastore_id`
- `network_segment_id`
- `cpu_required`
- `memory_required`
- `protection_level`

10. Application Group
- `member_vm_ids`
- `tier_type` optional
- `startup_order` optional
- `business_criticality` optional

11. Protection Group
- `protected_node_ids`
- `target_site_id`

12. Recovery Plan
- `protected_group_ids`
- `target_site_id`
- `rpo_target`
- `rto_target`

13. License Server
- `site_id`
- `license_scope`
- `serves_product` such as `vcf-operations`

### 4.4 Topology Ownership Properties

Saved topology plans shall include:

- `customer_id`
- `site_id`
- `tenant_id`
- `source_template_id` optional
- `version`
- `status`

### 4.5 Canvas Root Model

The visible infrastructure hierarchy on the canvas shall start at `Datacenter`.

Rules:

- `Site` remains part of the persisted topology ownership and filtering model.
- `Site` may be shown in page context, breadcrumbs, or filters, but not as the default draggable root object.
- `Datacenter` is the top visible infrastructure root for the selected site and tenant context.
- Child containment below `Datacenter` shall include domains, clusters, hosts, and other infrastructure objects.

## 5. Relationship Model

### 5.1 Supported Relationship Types

The MVP shall support these relationship types:

- `contains`
- `connected_to`
- `depends_on`
- `protected_by`
- `recovers_to`
- `member_of`

### 5.2 Relationship Rules

1. `contains`
- Site scopes Datacenter for ownership and filtering
- Datacenter contains Domain
- Domain contains Cluster
- Cluster contains Host
- Cluster contains Virtual Machine
- Datastore and Network Segment may be associated to a Site or Domain

2. `connected_to`
- Virtual Machine to Network Segment
- Cluster to Datastore

3. `depends_on`
- Virtual Machine to Datastore
- Application Group to Virtual Machine
- Application Group to Application Group
- Virtual Machine to Virtual Machine if needed for service ordering
- VCF Operations to License Server where licensing is modeled

4. `protected_by`
- Virtual Machine to Protection Group
- Application Group to Protection Group

5. `recovers_to`
- Protected object to target Site
- Protection Group to target Site

6. `member_of`
- Virtual Machine to Application Group
- Protected object to Protection Group

### 5.3 Validation For Relationships

The system shall reject:

- Invalid source-target type combinations
- Self-referential dependencies where not allowed
- Duplicate conflicting recovery mappings
- Circular `contains` relationships

## 6. DR Plan Scope

### 6.1 DR Coverage In MVP

The MVP DR model shall support:

- VM-level protection
- Application group protection
- Protection groups
- Recovery plans with ordered recovery groups

Application Group is mandatory in MVP.

An Application Group represents a logical service or workload grouping made up of one or more VMs that should be planned, protected, and recovered together. It is used to model business applications such as:

- A three-tier app consisting of web, app, and database VMs
- A middleware service with supporting worker VMs
- A business service that must start in a specific order

Application Groups allow the system to:

- Model service-level dependencies above raw infrastructure
- Protect multiple VMs as a logical unit
- Define recovery order between groups
- Simulate whether an application service comes back successfully after infrastructure recovery

Management domain recovery is not modeled in detail for MVP beyond topology representation.

### 6.2 DR Plan Data

A Recovery Plan shall include:

- `id`
- `name`
- `source_site_id`
- `target_site_id`
- `protection_group_ids`
- `recovery_sequence`
- `precheck_steps`
- `postcheck_steps`
- `manual_steps`
- `rpo_target`
- `rto_target`
- `status`

### 6.3 Recovery Sequence Model

The recovery sequence shall be modeled as ordered stages.

Each stage shall define:

- Stage name
- Protected objects or groups
- Optional prerequisite stage IDs
- Estimated recovery duration
- Manual approval required or not

### 6.4 Upgrade Plan Scope

The MVP shall support upgrade plans for modeled VCF environments.

An Upgrade Plan shall include:

- `id`
- `name`
- `customer_id`
- `site_id`
- `tenant_id`
- `topology_plan_id`
- `source_vcf_version`
- `target_vcf_version`
- `status`
- `component_ids`
- `step_ids`

The initial upgrade planning scope shall cover:

- SDDC Manager
- vCenter
- NSX Manager
- NSX Edge
- ESXi Host
- VCF Operations
- License Server

### 6.5 Upgrade Step Model

Upgrade execution shall be modeled as ordered steps.

Each upgrade step shall define:

- Step name
- Step type such as `precheck`, `backup`, `upgrade`, `validate`, `rollback`, or `postcheck`
- Target component or node IDs
- Sequence order
- Estimated duration
- Manual approval required or not
- Rollback instructions where required
- Prerequisite step IDs optional

## 7. Template Model

### 7.1 Template Types

The MVP shall support:

- Topology templates
- DR templates

### 7.2 Template Strategy

The MVP shall support both:

- Static predefined templates
- Parameterized templates with limited input variables

### 7.3 Template Inputs

Allowed MVP template parameters:

- Number of sites
- Number of workload domains
- Number of clusters per domain
- Number of hosts per cluster
- Number of vCenters
- Number of VCF Operations instances
- Number of License Server instances
- Whether DR is active-passive

Templates shall expose these quantity inputs through a simple parameter form or structured template input object so the user can generate a topology by count instead of creating each infrastructure object manually.

### 7.4 Template Input Validation

The system shall validate template parameters before topology generation.

Validation rules for MVP:

- All count fields must be integers
- All required count fields must be greater than zero
- Number of hosts must satisfy the minimum host rules for the selected template
- Number of clusters and hosts must be compatible with the selected management domain and workload domain layout
- Number of vCenters and VCF Operations instances must stay within limits defined by the selected template
- Number of License Server instances must satisfy the selected VCF Operations licensing model where enabled

### 7.5 Example Template Input Shape

The topology template engine should support an input structure such as:

```json
{
  "site_count": 2,
  "management_domain_count": 1,
  "workload_domain_count": 2,
  "cluster_count_per_domain": 1,
  "host_count_per_cluster": 4,
  "vcenter_count": 1,
  "vcf_operations_count": 1,
  "license_server_count": 1,
  "dr_mode": "active-passive"
}
```

### 7.6 Custom Templates

Users shall be able to save a topology or DR plan as a custom template in MVP.

### 7.7 Ownership-Aware Template Instantiation

Template instantiation shall require:

- `customer_id`
- `site_id`
- `tenant_id`

The system shall ensure topology generated for shared infrastructure is associated with the site default tenant unless the user explicitly selects a department tenant context.

## 8. Validation Rules

### 8.1 Topology Validation

The system shall validate:

- Required node properties present
- Valid parent-child relationships
- Valid network and datastore assignments for VMs
- No orphaned nodes
- No invalid site assignments

### 8.2 DR Validation

The system shall validate:

- Protected objects exist
- Every protected object has a valid target site mapping
- Required network dependencies are mapped
- Required datastore dependencies are available
- Recovery sequence is valid
- No cyclic dependencies in recovery order
- RPO and RTO targets are defined where required

### 8.3 Upgrade Validation

The system shall validate:

- Upgrade steps are in a valid dependency order
- Required prerequisite and rollback steps exist where mandated
- Target components exist in the referenced topology version
- Upgrade plan ownership matches the referenced topology ownership
- Unsupported component version jumps are rejected where rules exist

### 8.4 Validation Severity

The MVP shall support two severity levels:

- Error
- Warning

Errors block simulation execution.
Warnings allow simulation execution with explicit notice.

## 9. Simulation Specification

### 9.1 Supported Simulation Scenarios

The MVP shall support:

- Site down
- Datacenter down
- Cluster down
- Host down
- Network segment isolated
- Storage target unavailable
- vCenter unavailable
- License Server unavailable
- SDDC Manager unavailable
- NSX Manager unavailable
- NSX Edge unavailable

The first implementation shall prioritize:

- Site down
- Datacenter down
- Cluster down
- vCenter unavailable
- SDDC Manager unavailable
- License Server unavailable

### 9.2 Failure Propagation Rules

1. Site down
- All nodes assigned to the failed site become unavailable.
- All child objects under the site become unavailable.

2. Datacenter down
- All nodes contained by the datacenter become unavailable.

3. Cluster down
- The cluster and directly hosted workloads become unavailable.

### 9.3 Recovery Eligibility Rules

A protected object is recoverable only if:

- It belongs to a protection group or recovery plan
- A valid target site exists
- Required network mapping exists
- Required datastore or storage target exists
- Required dependent objects can also recover
- Capacity assumptions at the target are sufficient

### 9.4 Dependency Rules

- A VM depends on its datastore and network segment.
- An Application Group depends on its member VMs.
- Additional explicit dependencies must recover before dependent workloads recover.
- If a dependency fails recovery, the dependent object is blocked.

### 9.5 Capacity Rules

The MVP shall use simplified capacity assumptions:

- Recovery target cluster must have enough CPU and memory capacity for assigned recovered VMs.
- Capacity is computed from modeled totals minus reserved or used values if provided.
- If capacity is insufficient, the affected recovery step fails.

### 9.6 Additional Operational Constraint Rules

The simulator should support these additional rule families as the domain model expands:

- Manual approval delay rules
- Maintenance mode rules for planned infrastructure work
- Maintenance window overrun rules
- Tenant and site ownership scope rules
- Shared dependency contention rules
- License dependency rules for VCF Operations

### 9.7 Simulation Matrix

The simulation engine shall be structured to support these categories:

1. Infrastructure failure simulations
- Datacenter loss
- Cluster loss
- Host loss
- Network isolation
- Storage target outage
- vCenter loss
- License Server loss
- SDDC Manager loss
- NSX Manager loss
- NSX Edge loss

2. DR behavior simulations
- Missing recovery mapping
- Invalid recovery sequence
- Capacity-constrained failover
- Planned migration
- Failback validation

3. Upgrade behavior simulations
- Standard planned upgrade
- Missing prerequisite
- Unsupported version jump
- Mid-sequence step failure
- Rollback required
- Maintenance window overrun

4. Policy and ownership simulations
- Tenant mismatch
- Site mismatch
- Placement policy violation
- Dependency policy violation

### 9.8 Simulation Output

Simulation output shall include:

- Scenario type
- Failed objects
- Impacted objects
- Recovered objects
- Blocked objects
- Failure reasons
- Ordered recovery timeline
- Estimated total recovery time
- RPO and RTO compliance summary
- Final simulated topology state
- Predicted downtime or degraded duration by affected component where modeled
- Critical path summary for blocked or delayed recovery

### 9.9 Upgrade Simulation Scenarios

The MVP shall support:

- Standard planned upgrade
- Upgrade blocked by missing prerequisite
- Mid-sequence upgrade failure
- Unsupported version jump
- Maintenance window overrun
- License dependency validation failure

### 9.10 Upgrade Simulation Rules

Upgrade simulation shall evaluate:

- Step ordering rules
- Component dependency rules
- Tenant and site ownership context
- Capacity and availability assumptions during maintenance windows
- Rollback requirements when a simulated step fails
- Version compatibility rules between source and target component versions
- Manual approval gates where configured
- License dependency rules for VCF Operations where License Server is modeled

### 9.11 Upgrade Simulation Output

Upgrade simulation output shall include:

- Step-by-step predicted execution status
- Ordered upgrade timeline
- Blocked or failed steps with reasons
- Predicted impact on affected components and services
- Rollback points and operator actions
- Final simulated upgrade completion state
- Predicted maintenance window overrun if the timeline exceeds the allowed window
- Critical path duration across upgrade steps

## 10. Persistence And Versioning

The MVP shall support:

- Save topology
- Save DR plan
- Save upgrade plan
- Save templates
- Update existing records
- Versioned topology plans, DR plans, and upgrade plans

Versioning behavior:

- A saved topology plan has a version.
- When the topology is modified and saved, a new version is created.
- DR plans associated with a topology shall also be saved with version awareness.
- Upgrade plans associated with a topology shall also be saved with version awareness.
- The system shall preserve prior versions for reference.
- The MVP does not require branching or merge workflows.

The MVP does not require:

- Full draft/publish workflow
- Complex change approval workflow
- Formal migration workflow during the current reset-friendly development phase

## 11. API Requirements

### 11.1 Core API Areas

The backend API shall support:

- Topology create, read, update, list
- Template create, read, update, list
- DR plan create, read, update, list
- Upgrade plan create, read, update, list
- Validation request and response
- Simulation request and response

### 11.2 MVP API Style

- REST
- JSON request and response bodies
- Versioned endpoint prefix such as `/api/v1`

## 12. Frontend Requirements

The MVP frontend shall provide:

- Canvas for topology editing
- Palette for node creation
- Property panel for selected object editing
- Relationship creation workflow
- Validation panel
- Template picker
- DR plan editor
- Upgrade plan editor
- Simulation scenario selector
- Simulation result panel with timeline and status summaries

### 12.1 Deferred Frontend Features

The following are optional or deferred:

- Undo and redo
- Autosave
- Advanced keyboard shortcuts
- Real-time collaboration

## 13. Reporting And Export

The MVP should support JSON export and import for:

- Topology definitions
- DR plans
- Upgrade plans
- Templates
- Simulation result snapshots

PDF or operational runbook export is deferred.

## 14. Implementation Gaps Still To Confirm

The following decisions have been confirmed for MVP:

1. `Application Group` is mandatory
2. Custom templates are included
3. `Cluster-down` simulation is included on day one
4. Authentication is not required for the first development milestone
5. Topology plans and DR plans are versioned on save after modifications
6. Upgrade plans are included in the domain model and persistence layer
7. Step-by-step upgrade simulation is included for MVP planning workflows

## 15. Recommended Build Order

1. Freeze this functional spec.
2. Define backend Pydantic schemas and database entities.
3. Define simulation engine input and output structures.
4. Define upgrade plan and upgrade simulation schemas.
5. Scaffold backend APIs.
6. Scaffold frontend topology editor shell.
7. Integrate validation and simulation.
