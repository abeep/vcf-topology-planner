# VCF Topology Editor Requirements

## 1. Product Overview

The product is a visual topology editor for VMware Cloud Foundation (VCF) that allows users to model infrastructure, define Disaster Recovery (DR) plans, apply reusable templates, and run deterministic simulations for outage and failover scenarios.

The editor is intended to support design-time planning and validation of VCF environments and associated DR strategies. The first version will use a rule-based simulation engine rather than live infrastructure telemetry.

## 2. Goals

- Provide a visual editor for modeling VCF topology.
- Support customer, site, department, and tenant-aware ownership of topology and plans.
- Provide a palette of VCF infrastructure objects and DR objects.
- Support reusable topology templates and DR templates.
- Allow users to define DR mappings, dependencies, and recovery order.
- Allow users to define step-by-step upgrade plans for VCF stack components.
- Simulate failure scenarios such as site or datacenter outage using deterministic rules.
- Simulate upgrade plans step by step before execution.
- Validate whether the modeled DR plan can recover workloads and infrastructure according to defined constraints.

## 3. Non-Goals For MVP

- Real-time synchronization with live VCF inventory.
- Automated execution of DR actions against production infrastructure.
- Full fidelity runtime simulation based on telemetry or live performance data.
- Advanced collaborative editing.
- Deep integration with VMware SRM or Live Site Recovery in the first release.

## 4. Primary Users

- Cloud administrators
- Infrastructure architects
- Platform operations teams
- SRE teams
- DR planners
- Compliance and audit stakeholders

## 5. Core User Scenarios

1. A user creates a VCF topology from scratch using a visual palette.
2. A user starts from a predefined topology template and customizes it.
3. A user defines a DR plan for a modeled topology.
4. A user applies a DR template to accelerate DR plan creation.
5. A user simulates a site failure or datacenter outage.
6. A user reviews recovery order, blockers, and expected recovered state.
7. A user updates the topology and re-validates the DR plan.
8. A user exports the topology and DR plan for review, operations, or audit.

## 6. Functional Requirements

### 6.0 Customer, Site, Department, And Tenant Model

The system shall support a business ownership hierarchy above the topology model.

Required business entities:

- Customer
- Site
- Department
- Tenant

Rules:

- A customer can have multiple sites.
- A customer can have multiple departments.
- Each department shall be represented as a tenant for application, DR, and upgrade ownership.
- Each site shall have a default tenant used for shared infrastructure topology and site-level planning.
- A topology shall belong to a tenant and shall also be associated with a site.
- Shared VCF infrastructure topology should belong to the site's default tenant.
- Department-specific topologies, DR plans, simulations, and upgrade plans shall belong to the corresponding department tenant.
- Site is a scoping and ownership entity and does not need to be rendered as the top-level canvas node.
- The top visible infrastructure hierarchy on the canvas shall start at Datacenter for the selected site and tenant context.

### 6.1 Topology Editor

The system shall:

- Provide a drag-and-drop canvas for creating and editing topology.
- Provide zoom, pan, selection, alignment, and grouping capabilities.
- Allow users to create, edit, delete, and move topology objects.
- Allow users to connect objects using typed relationships.
- Support hierarchical containment of infrastructure components.
- Support labels, annotations, tags, and custom properties.
- Support save, load, clone, and versioned updates of topology definitions.
- Support customer, site, and tenant ownership metadata for saved topologies.
- Render the infrastructure canvas for the selected customer, site, and tenant context with Datacenter as the top visible root.

#### 6.1.1 Application groups (containment and canvas)

- An **application group** is a first-class topology node (`application-group`) that **contains** member nodes: `parent_external_id` and **`contains`** edges must align with validation rules.
- **Virtual machines** may be placed directly under a **cluster** or under an **application group** that is itself under a cluster (`cluster → application-group → virtual-machine`).
- On the **canvas**, member nodes must be **visually nested inside** the application-group frame (e.g. parent–child layout in the editor), not only linked by edges below a floating group box.
- Users may **multi-select** eligible sibling nodes (same logical parent, MVP: virtual machines under the same cluster) and **Group selection** to create an application-group and reparent members under it.
- The palette shall include **Application group** so users may place an empty group and add members later.
- The application-group node shall support **expand/collapse** (+ / −) to hide or show members on the canvas; the left tree continues to show full containment unless otherwise specified. Collapsed state may be stored in node metadata or properties.

#### 6.1.2 Domain scope, visual modes, and edit vs view

- Users shall be able to **focus the canvas** on a **management domain**, **workload domain**, or the **full datacenter** (scope selector or equivalent), with behavior such as filtering, dimming non-scope nodes, or fit-to-subtree (exact behavior configurable per release).
- Users shall be able to switch **visual modes** for the same topology (e.g. standard freeform layout vs layered reference layout) where implemented; preference may be stored in session or plan metadata.
- **View mode** restricts editing (read-only canvas); **Edit mode** allows palette and structural changes. A mode toggle shall be available in the topology workspace when implemented.

### 6.2 Palette

The system shall provide a palette of reusable objects for topology modeling.

Initial palette should include:

- Site
- Datacenter
- VCF instance
- Management domain
- Workload domain
- vCenter
- NSX components
- License server
- Cluster
- Host
- Datastore
- vSAN cluster
- Network segment
- Edge or gateway
- Virtual machine
- Application group
- Protection group
- Recovery target or recovery site mapping

The system should allow future extension of the palette without major schema redesign.

### 6.3 Relationship Modeling

The system shall support the following relationship types:

- Containment
- Network connectivity
- Storage dependency
- Compute dependency
- Service dependency
- Replication mapping
- Recovery mapping
- Recovery order dependency

The system shall enforce relationship validity rules based on object types.

### 6.4 Topology Templates

The system shall support reusable topology templates.

Requirements:

- Users can create a new topology from a predefined template.
- Users can save an existing topology as a reusable template.
- Templates can contain parameterized values such as number of sites, domains, clusters, or hosts.
- Templates shall provide quantity-based infrastructure inputs so a user can specify how many core VCF components to generate from the template.
- The initial quantity inputs must support at least:
  - Number of vCenters
  - Number of VCF Operations instances
  - Number of License Server instances where VCF Operations licensing is modeled
  - Number of hosts
  - Number of management domains
  - Number of workload domains
  - Number of clusters per domain where applicable
- The system shall validate template inputs before generating the topology and reject invalid values such as zero, negative numbers, or unsupported combinations.
- Templates shall support versioning.
- Templates shall support organization-specific standards.

Initial topology templates should include:

- Single-site VCF deployment
- Dual-site VCF deployment
- Management domain plus workload domain layout
- Stretched cluster topology
- Active-passive site topology

### 6.5 DR Plan Authoring

The system shall allow users to define a DR plan associated with a topology.

Requirements:

- Define source and target site.
- Define protected objects and groups.
- Define failover groups.
- Define recovery order and startup sequencing.
- Define dependencies between protected objects.
- Define pre-check and post-check steps.
- Define manual and automated steps.
- Define RPO and RTO targets.
- Define failback behavior.
- Define runbook notes and operator guidance.
- Associate the DR plan with a customer, site, and tenant context.

### 6.6 DR Templates

The system shall support reusable DR templates.

Requirements:

- Users can create a DR plan from a predefined DR template.
- Users can save an existing DR plan as a reusable template.
- DR templates can define standard mappings, groups, sequences, and policy rules.
- DR templates shall support versioning.

Initial DR templates should include:

- Site failover
- Datacenter outage
- Planned migration
- Unplanned failover
- Application-tier recovery
- Failback

### 6.7 Upgrade Plan Authoring

The system shall allow users to define a step-by-step upgrade plan associated with a topology.

Requirements:

- Define source VCF version and target VCF version.
- Define whether the upgrade applies at the site default tenant level or a department tenant level.
- Define the ordered upgrade sequence for relevant stack components.
- Define pre-check, backup, upgrade, validation, rollback, and post-check steps.
- Associate upgrade steps with modeled infrastructure components where applicable.
- Define estimated duration and manual approval requirements for each step.
- Define operator guidance and rollback instructions for each step.

Initial upgrade plan coverage should include:

- SDDC Manager
- vCenter
- NSX Manager
- NSX Edge
- ESXi hosts
- VCF Operations
- License Server

### 6.8 Validation

The system shall validate the topology, DR plan, and upgrade plan.

Validation rules shall include:

- Missing recovery mappings
- Missing network mappings
- Missing storage or replication dependencies
- Invalid recovery sequence
- Cyclic dependencies
- Unprotected critical objects
- Invalid object relationships
- Policy constraint violations
- Capacity shortfalls where capacity assumptions are modeled
- Invalid tenant ownership assignments
- Invalid upgrade sequence ordering
- Missing upgrade prerequisites or rollback instructions for required steps

Validation results shall identify:

- Error or warning severity
- Affected objects
- Reason for failure
- Suggested remediation

## 7. Rule-Based Simulation Requirements

### 7.1 Simulation Approach

The simulator shall be deterministic and rule-based.

This means:

- Simulation shall not depend on live runtime telemetry.
- Identical topology, DR plan, and scenario inputs shall produce identical outputs.
- Recovery results shall be computed from modeled rules, dependencies, mappings, and policy constraints.

### 7.2 Simulation Inputs

The simulator shall evaluate:

- The topology model
- The selected outage scenario
- The DR plan or DR template
- The dependency graph
- Recovery mappings
- Capacity assumptions
- Recovery policies
- Recovery ordering rules
- Upgrade plan steps and component dependencies

### 7.3 Simulation Scenarios

The system shall support simulation of:

- Site outage
- Datacenter outage
- Cluster outage
- Host outage
- Network segment outage
- Storage target outage
- vCenter outage
- License Server outage
- SDDC Manager outage
- NSX Manager outage
- NSX Edge outage
- Partial control-plane outage
- Partial capacity exhaustion
- Planned maintenance mode
- Upgrade blocked by missing prerequisite
- Upgrade failure midway through the sequence
- Upgrade rollback path activation
- Maintenance window overrun

The MVP must include at least:

- Site outage
- Datacenter outage
- Cluster outage

### 7.4 Rule Types

The simulation engine shall support the following rule categories:

1. Failure propagation rules
- If a site fails, all contained objects at that site become unavailable.
- If a datacenter fails, all contained infrastructure becomes unavailable.
- If a cluster fails, workloads depending only on that cluster become impacted.

2. Dependency rules
- A workload can recover only if required compute, storage, and network targets are available.
- An application group can recover only after prerequisite dependencies are recovered.
- Required management or control-plane dependencies must be available if explicitly modeled.

3. DR mapping rules
- Every protected object must map to a valid recovery target.
- Required network mappings must exist.
- Required storage or replication mappings must exist.
- Recovery groups must have valid sequence definitions.

4. Capacity and policy rules
- Target site must satisfy required capacity assumptions.
- Placement rules must be honored.
- Policy violations shall block or warn according to rule configuration.
- RPO and RTO compliance shall be estimated using predefined rule inputs.

5. Upgrade planning and execution rules
- Component version compatibility must be checked before a simulated upgrade step can proceed.
- Upgrade steps must honor prerequisite ordering and manual approval gates where defined.
- Rollback requirements shall be evaluated when a simulated upgrade step fails.
- Maintenance window limits shall be evaluated against the simulated upgrade timeline.
- License dependency requirements shall be evaluated for VCF Operations where License Server is modeled.

### 7.5 Simulation Outputs

The simulator shall produce:

- Impacted objects
- Recovered objects
- Unrecovered objects
- Recovery timeline
- Blocking dependencies
- Policy violations
- Estimated RTO and RPO compliance
- Final simulated state of the topology
- Human-readable explanation of why recovery succeeded or failed
- Predicted downtime or degradation duration per affected component where modeled
- Critical path or longest blocking sequence where applicable
- Recommended remediation or operator action where a scenario is blocked or fails

### 7.5A Simulation Matrix

The simulation model should support these scenario categories beyond the initial outage set:

- Infrastructure failure scenarios:
  - Control-plane failure such as vCenter, NSX Manager, SDDC Manager, VCF Operations, or License Server outage
  - Network path or network segment isolation
  - Storage capacity exhaustion or replication lag
  - Host maintenance mode or rolling host disruption
- DR behavior scenarios:
  - Missing mapping or invalid recovery sequence
  - Capacity-constrained failover
  - Shared dependency contention across applications
  - Planned migration and failback validation
- Upgrade behavior scenarios:
  - Unsupported version jump
  - Missing prerequisite or approval gate
  - Mid-sequence failure and rollback decision point
  - Maintenance window overrun
- Ownership and policy scenarios:
  - Tenant scope mismatch
  - Site ownership mismatch
  - Policy or placement violation during recovery or upgrade

### 7.6 Upgrade Simulation Requirements

The system shall support deterministic step-by-step simulation of upgrade plans.

The upgrade simulator shall evaluate:

- The selected topology version
- The upgrade plan
- The ordered upgrade steps
- Component dependencies
- Site and tenant ownership context
- Capacity and availability assumptions
- Rollback and blocking conditions

The upgrade simulator shall support at least these scenario types:

- Standard upgrade execution
- Upgrade blocked by missing prerequisite
- Upgrade failure midway through the sequence
- Capacity-constrained upgrade window

The upgrade simulator shall produce:

- Step-by-step predicted execution status
- Estimated timeline for each upgrade step
- Blocked or failed steps with reasons
- Predicted service impact for each step
- Rollback points and operator actions where applicable
- Upgrade completion summary for the selected plan
- Critical path duration for the upgrade sequence
- Predicted maintenance window overrun where applicable

### 7.7 Simulation UX

The system shall provide:

- A way to select a failure scenario from the canvas or side panel
- Visual highlighting for failed, impacted, recovering, and recovered states
- A timeline or sequence view of recovery steps
- A details panel showing blockers and rule evaluations
- A summary of simulation outcome and compliance status

## 8. Domain Model Requirements

The domain model shall support:

- Customer ownership state
- Site ownership state
- Department tenant state
- Infrastructure entities
- Relationship types
- DR entities
- Upgrade planning state
- Simulation state
- Validation state
- Template definitions

Core entities should include:

- Customer
- Site
- Department
- Tenant
- Datacenter
- Domain
- Cluster
- Host
- Storage entity
- Network entity
- Workload or VM
- Application group
- Protection group
- Recovery plan
- Recovery group
- Mapping
- Dependency
- Policy
- Simulation scenario
- Simulation result
- Upgrade plan
- Upgrade step
- Upgrade simulation scenario
- Upgrade simulation result

For visualization purposes:

- Site remains a domain scoping entity in the backend model.
- Datacenter is the top visible root of the infrastructure canvas.

## 9. Non-Functional Requirements

- The editor should remain usable for large topologies.
- The UI should remain readable across different zoom levels.
- The system should support extensible schema evolution for future VCF versions.
- The system should support auditability of topology, DR plan, and upgrade plan changes.
- The backend should expose APIs for save, load, validation, template management, simulation, and upgrade planning.
- The product should be designed to support role-based access control in later phases.
- During the current early stage, schema reset and rebuild is acceptable in development environments in place of formal migration workflows.

## 10. MVP Scope

The MVP shall include:

- Visual topology editor
- Palette with core VCF objects
- Two-site topology modeling
- Relationship and dependency modeling
- Topology templates
- DR templates
- DR plan authoring
- Validation for mappings and dependency issues
- Deterministic simulation for site and datacenter failure scenarios
- Recovery sequence visualization
- Save and load support

The MVP shall exclude:

- Live infrastructure discovery
- Automated DR execution
- Real-time collaboration
- Advanced analytics based on production telemetry

## 11. Open Questions

- Which exact VCF object types are required in the first release?
- Should management domain recovery be modeled separately from workload recovery?
- How detailed should capacity modeling be in MVP?
- Are application dependencies manually entered or template-driven?
- What export formats are required for DR plans and simulation reports?
- Which approval workflow is needed for template publishing and DR plan changes?
- What level of customization is allowed for simulation rules?

## 12. Recommended Next Steps

1. Finalize the domain model and object taxonomy.
2. Define the topology and DR template schemas.
3. Define the rule engine input and output contract.
4. Define wireframes for the editor, validation panel, and simulation views.
5. Break MVP into epics and implementation milestones.

## 13. Proposed Tech Stack

### 13.1 Frontend

Recommended frontend stack:

- React with TypeScript
- Next.js
- React Flow for topology canvas and graph editing
- Zustand for editor state management
- Tailwind CSS for styling
- shadcn/ui for reusable UI components

Frontend responsibilities:

- Visual topology editing
- Palette and drag-and-drop interactions
- Template selection and editing
- DR plan authoring UI
- Validation views
- Simulation scenario selection
- Simulation result visualization

### 13.2 Backend

Recommended backend stack:

- Python
- FastAPI
- Pydantic for request and response schema validation
- SQLAlchemy or SQLModel for persistence
- Alembic for schema migrations
- PostgreSQL as the primary database

Optional backend components for later phases:

- Redis for caching and background job coordination
- Celery or RQ for long-running simulation tasks

Backend responsibilities:

- Topology persistence
- Template management
- DR plan persistence
- Validation logic
- Rule-based simulation
- Versioning and audit support
- API exposure for frontend and external integrations

### 13.3 Simulation Engine

The simulation engine should be implemented as a Python backend module in MVP.

Requirements:

- Deterministic execution
- Rule-based evaluation
- Data-driven rule definitions
- Clear input and output contracts
- Easy extensibility for new outage scenarios and policy rules

The simulation engine should evaluate:

- Topology structure
- Dependencies
- DR mappings
- Recovery groups
- Recovery order
- Capacity assumptions
- Policy constraints

### 13.4 API Approach

Recommended API approach:

- REST APIs for MVP
- OpenAPI-based contract generation
- JSON payloads for topology, templates, DR plans, and simulation results

Core API areas:

- Topology CRUD
- Template CRUD
- DR plan CRUD
- Validation endpoints
- Simulation endpoints
- Version and audit endpoints

### 13.5 Testing Stack

Recommended testing stack:

- pytest for backend unit and integration tests
- httpx for API tests
- React Testing Library for frontend component tests
- Playwright for end-to-end UI tests

### 13.6 Deployment Approach

Recommended deployment approach:

- Dockerized frontend and backend services
- PostgreSQL as managed or containerized database
- CI/CD with GitHub Actions
- Container-based deployment for staging and production

## 14. Architecture Recommendation

Recommended MVP architecture:

- Web frontend built with React and Next.js
- Python FastAPI backend
- PostgreSQL database
- Rule-based simulation engine embedded in the backend application

This architecture is recommended because:

- the frontend needs a rich interactive graph editor
- the backend must support structured modeling and deterministic simulation
- Python is a good fit for rule evaluation and future analytical expansion
- keeping simulation in the main backend reduces MVP complexity

## 15. Future Architecture Considerations

The following can be deferred until later phases:

- Separate simulation service for scale
- Live VCF discovery and synchronization
- Integration with VMware DR tooling
- Background execution pipelines for large simulations
- Multi-user collaboration and conflict resolution
