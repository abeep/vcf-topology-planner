# VCF Topology Planner Task Tracker

This file tracks execution status against the current requirements and functional specification.

Status legend:

- `[x]` Done
- `[-]` In progress or partially done
- `[ ]` Not started

## 1. Product Baseline

- `[x]` Capture product requirements in [requirement.md](/Users/abhijitpatil/Documents/vcf-topology-planner/requirement.md)
- `[x]` Capture implementation-oriented scope in [functional-spec.md](/Users/abhijitpatil/Documents/vcf-topology-planner/functional-spec.md)
- `[x]` Align docs on ownership model: `Customer -> Site -> Department/Tenant`
- `[x]` Align docs on canvas model: `Datacenter` is the top visible infrastructure root
- `[x]` Align docs on upgrade planning and step-by-step upgrade simulation
- `[x]` Align docs on expanded outage and upgrade simulation matrix

## 2. Ownership And Domain Model

- `[x]` Define ownership model in the requirements/spec
- `[x]` Define relational ownership schema for `customers`, `sites`, `departments`, and `tenants`
- `[x]` Define topology ownership linkage through `customer_id`, `site_id`, and `tenant_id`
- `[x]` Add backend Pydantic/domain models for ownership entities
- `[x]` Add backend CRUD APIs for ownership entities
- `[x]` Add frontend customer/site/tenant selection context

## 3. Topology Graph Model

- `[x]` Define canonical graph model for `nodes` and `edges`
- `[x]` Add backend topology graph schema contracts in [topology.py](/Users/abhijitpatil/Documents/vcf-topology-planner/backend/app/schemas/topology.py)
- `[x]` Implement deterministic template-to-graph preview generation
- `[x]` Add `POST /api/v1/template-preview`
- `[x]` Define Postgres graph persistence tables in [001_schema.sql](/Users/abhijitpatil/Documents/vcf-topology-planner/infra/sql/001_schema.sql)
- `[x]` Seed sample topology graph data in [002_seed.sql](/Users/abhijitpatil/Documents/vcf-topology-planner/infra/sql/002_seed.sql)
- `[x]` Add topology CRUD backed by PostgreSQL
- `[ ]` Add topology version history APIs (immutable snapshots / list prior versions)
- `[x]` Add topology graph retrieval by `customer/site/tenant`
- `[-]` Add topology editing persistence from frontend changes (PATCH/DELETE + [topology API client](frontend/src/app/lib/api/topology.ts); canvas save UI still TODO)

## 4. Template System

- `[x]` Add template quantity requirements for `vCenter`, `VCF Operations`, `License Server`, hosts, domains, and clusters
- `[x]` Add backend template input schema in [template.py](/Users/abhijitpatil/Documents/vcf-topology-planner/backend/app/schemas/template.py)
- `[x]` Add backend template preview service in [template_generator.py](/Users/abhijitpatil/Documents/vcf-topology-planner/backend/app/services/template_generator.py)
- `[x]` Add frontend template builder UI (template panel under topology workspace; see [frontend/src/app/components/TemplateBuilderPanel.tsx](/Users/abhijitpatil/Documents/vcf-topology-planner/frontend/src/app/components/TemplateBuilderPanel.tsx))
- `[x]` Add Postgres template definition and template instance tables
- `[x]` Seed sample topology, DR, and upgrade templates
- `[x]` Frontend calls backend preview API and shows generated graph summary
- `[x]` Add template CRUD APIs
- `[-]` Add custom template save flow
- `[ ]` Add template versioning behavior in backend services
- `[ ]` Add tenant-aware template creation and listing

## 5. Topology Editor UI

- `[x]` Create initial frontend app shell with layout and base styling
- `[x]` Create initial template builder page
- `[x]` Add actual drag-and-drop canvas (React Flow graph editor + column layout toggle)
- `[-]` Add palette for infrastructure and DR objects (quick-add chips in graph view; full DR palette later)
- `[x]` Ensure palette explicitly includes `License Server` for VCF Operations dependency modeling (template builder + graph palette)
- `[ ]` Add node property editor
- `[ ]` Add edge creation workflow
- `[x]` Add datacenter-rooted hierarchical rendering (tree + column levels; graph shows all nodes)
- `[-]` Add save/load from backend
- `[ ]` Add validation panel integration
- `[ ]` Add simulation result panel integration

## 6. DR Planning

- `[x]` Capture DR plan scope in requirements/spec
- `[x]` Define DR persistence tables: plans, groups, steps
- `[x]` Seed sample DR plan data
- `[-]` Add backend DR plan schema contracts
- `[x]` Add DR plan CRUD APIs
- `[ ]` Add protection group and recovery mapping editing
- `[ ]` Add DR template application flow
- `[-]` Add DR plan editor UI
- `[ ]` Add DR validation service implementation

## 7. Upgrade Planning

- `[x]` Capture upgrade plan requirements and step model in requirements/spec
- `[x]` Define upgrade persistence tables: plans, components, steps
- `[x]` Seed sample upgrade plan data
- `[-]` Add backend upgrade plan schema contracts
- `[x]` Add upgrade plan CRUD APIs
- `[ ]` Add upgrade runbook/template application flow
- `[-]` Add upgrade plan editor UI
- `[ ]` Add compatibility-rule validation engine
- `[ ]` Add maintenance-window validation logic

## 8. Outage And DR Simulation

- `[x]` Capture deterministic simulation scope in requirements/spec
- `[x]` Expand simulation scenario matrix in the docs
- `[x]` Add backend simulation API contracts in [simulation.py](/Users/abhijitpatil/Documents/vcf-topology-planner/backend/app/schemas/simulation.py)
- `[x]` Add `POST /api/v1/simulation-preview`
- `[x]` Add simulation preview service in [simulation_preview.py](/Users/abhijitpatil/Documents/vcf-topology-planner/backend/app/services/simulation_preview.py) (rule-style; evolving)
- `[x]` Define simulation persistence tables for scenarios, runs, object results, timeline, blockers, and impacts
- `[x]` Seed sample outage simulation data
- `[-]` Implement real rule engine for outage scenarios
- `[-]` Implement control-plane failure logic for `vCenter`, `SDDC Manager`, `NSX Manager`, and `NSX Edge`
- `[-]` Implement `License Server` dependency and outage logic for `VCF Operations`
- `[ ]` Implement capacity-aware recovery logic
- `[ ]` Implement tenant/site ownership policy checks during simulation
- `[ ]` Implement DB-backed simulation run creation and retrieval
- `[ ]` Render simulation timeline and impacts in the frontend

## 9. Upgrade Simulation

- `[x]` Capture step-by-step upgrade simulation scope in requirements/spec
- `[x]` Add backend upgrade simulation API contracts in [simulation.py](/Users/abhijitpatil/Documents/vcf-topology-planner/backend/app/schemas/simulation.py)
- `[x]` Add `POST /api/v1/upgrade-simulation-preview`
- `[x]` Add upgrade simulation preview service (rule-style; evolving)
- `[x]` Define upgrade simulation persistence tables for scenarios, runs, step results, blockers, and impacts
- `[x]` Seed sample upgrade simulation data including midway failure and maintenance-window overrun
- `[-]` Implement real upgrade rule engine
- `[-]` Implement prerequisite and approval gate evaluation
- `[-]` Implement version compatibility checks
- `[-]` Implement license dependency checks for `VCF Operations` and `License Server`
- `[-]` Implement rollback path evaluation
- `[-]` Implement maintenance-window overrun calculation from stored plans
- `[ ]` Render upgrade timeline, blockers, and impacts in the frontend

## 10. Validation

- `[x]` Capture topology, DR, and upgrade validation requirements in docs
- `[x]` Define validation persistence tables and issues table
- `[x]` Seed sample validation run and issue data
- `[-]` Implement topology validation engine
- `[-]` Implement DR validation engine
- `[-]` Implement upgrade validation engine
- `[-]` Add backend validation APIs
- `[-]` Add frontend validation results UI

## 11. Persistence And DB Integration

- `[x]` Create PostgreSQL DDL in [001_schema.sql](/Users/abhijitpatil/Documents/vcf-topology-planner/infra/sql/001_schema.sql)
- `[x]` Create seed data in [002_seed.sql](/Users/abhijitpatil/Documents/vcf-topology-planner/infra/sql/002_seed.sql)
- `[x]` Validate schema script against a live PostgreSQL database
- `[x]` Validate seed script against a live PostgreSQL database
- `[x]` Add SQLAlchemy or SQLModel models
- `[ ]` Defer Alembic migrations until the schema stabilizes beyond the reset-first phase
- `[-]` Add repository/service layer for DB reads and writes
- `[-]` Add environment-based DB configuration

## 12. API Layer

- `[x]` Create initial FastAPI application shell
- `[x]` Add template preview API
- `[x]` Add simulation preview APIs
- `[x]` Add ownership CRUD APIs
- `[x]` Add topology CRUD APIs
- `[x]` Add template CRUD APIs
- `[x]` Add DR plan CRUD APIs
- `[x]` Add upgrade plan CRUD APIs
- `[x]` Add validation APIs (POST `.../validate` for topology, DR, upgrade plans)
- `[ ]` Add persisted simulation run APIs
- `[ ]` Add persisted upgrade simulation run APIs

## 13. Frontend Integration

- `[x]` Add frontend page to capture template counts
- `[x]` Show generated payload and graph summary
- `[-]` Replace preview-only flow with persisted topology creation flow
- `[-]` Add customer/site/tenant selector
- `[-]` Add topology canvas rendering
- `[ ]` Add DR plan editor UI
- `[ ]` Add upgrade plan editor UI
- `[-]` Add outage simulation UI
- `[ ]` Add upgrade simulation UI
- `[-]` Add save/load/version selection UI

## 14. Testing And Quality

- `[x]` Compile backend application successfully after schema/API changes
- `[x]` Validate SQL against a real PostgreSQL instance
- `[ ]` Add backend unit tests for template generation
- `[ ]` Add backend unit tests for simulation preview contracts
- `[ ]` Add backend integration tests for DB-backed CRUD
- `[ ]` Add frontend tests for template builder form
- `[ ]` Add regression tests for simulation scenario payloads

## 15. Immediate Next Steps

- `[x]` Add SQLAlchemy models that mirror the validated PostgreSQL schema
- `[ ]` Introduce Alembic migrations only after the reset-first schema phase ends
- `[-]` Implement DB-backed CRUD for ownership, topology plans, templates, DR plans, and upgrade plans
- `[-]` Build the real topology canvas on top of persisted graph retrieval
- `[-]` Replace simulation preview stubs with the first real rule evaluators
- `[ ]` Add frontend views for validation, DR planning, upgrade planning, and simulation timelines
