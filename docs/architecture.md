# Architecture Overview

## MVP Architecture

- Frontend: Next.js with React and TypeScript
- Canvas: React Flow
- Backend: FastAPI with Python
- Database: PostgreSQL
- Simulation: deterministic rule-based engine implemented in Python

## Backend Modules

- `app/api`: API routes
- `app/core`: configuration and shared infrastructure
- `app/models`: persistence models
- `app/schemas`: API and domain schemas
- `app/services`: business logic
- `app/services/simulation_preview.py`: deterministic outage and upgrade simulation (a dedicated `app/simulation` package may be introduced later to split rule modules)

## Frontend Modules

- `src/app`: app entry and route structure
- `src/components`: UI and editor components
- `src/lib`: shared client utilities

## Notes

- Authentication is deferred for the first development milestone.
- Topology plans and DR plans are versioned on save.
- Custom templates are in scope for MVP.
