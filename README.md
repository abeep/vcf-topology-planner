# VCF Topology Planner

Visual topology editor and deterministic planning for VMware Cloud Foundation (VCF): topology modeling, DR and upgrade plans, templates, validation, and rule-based simulation.

## Stack

- **Frontend**: [frontend/](frontend/) — Next.js, TypeScript
- **Backend**: [backend/](backend/) — FastAPI, SQLAlchemy, Pydantic
- **Database**: PostgreSQL — schema and seeds under [infra/sql/](infra/sql/)

## Prerequisites

- Python 3.11+
- Node.js 18+ (for the frontend)
- PostgreSQL 14+

## Database

Create a database and user (adjust names to match `DATABASE_URL`):

```bash
createdb vcf_topology_planner
```

Apply schema and seed:

```bash
psql "$DATABASE_URL" -f infra/sql/001_schema.sql
psql "$DATABASE_URL" -f infra/sql/002_seed.sql
```

Default connection used by the backend if `DATABASE_URL` is unset:

`postgresql+psycopg://vcf_app:vcf_app@localhost:5432/vcf_topology_planner`

## Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -e .
export DATABASE_URL="postgresql+psycopg://user:pass@localhost:5432/vcf_topology_planner"
uvicorn app.main:app --reload --port 8000
```

API base: `http://localhost:8000/api/v1` — OpenAPI docs at `http://localhost:8000/docs`.

## Frontend

Minimal **React + Vite + React Flow** starter (single canvas page).

```bash
cd frontend
npm install
npm run dev
```

App: `http://localhost:3000`. Use `npm run build && npm run preview` for a production check (do not open `dist/index.html` as a `file://` URL).

## Documentation

- [requirement.md](requirement.md) — product requirements
- [functional-spec.md](functional-spec.md) — MVP functional specification
- [tasks.md](tasks.md) — task tracker
- [docs/architecture.md](docs/architecture.md) — architecture overview

## License

See repository root for license terms.
