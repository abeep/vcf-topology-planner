import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError, ProgrammingError

from app.api.v1.router import api_router


app = FastAPI(
    title="VCF Topology Planner API",
    version="0.1.0",
    description="Backend API for topology modeling, DR planning, and deterministic simulation.",
)

# Dev: allow any localhost port (Next.js dev server port may differ). Prod: set CORS_ORIGINS to a comma list.
_cors_origins = os.getenv("CORS_ORIGINS")
if _cors_origins:
    allow_origins = [o.strip() for o in _cors_origins.split(",") if o.strip()]
    allow_origin_regex = None
else:
    allow_origins = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ]
    # Any localhost / loopback / RFC1918 LAN host with any port (Vite often uses 3002+; UI may be opened via LAN IP).
    allow_origin_regex = (
        r"http://(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?$"
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_origin_regex=allow_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


@app.exception_handler(OperationalError)
async def sqlalchemy_operational_handler(_request: Request, _exc: OperationalError) -> JSONResponse:
    """Connection/auth failures to PostgreSQL surface as 500 by default; 503 is clearer for clients."""
    return JSONResponse(
        status_code=503,
        content={
            "detail": (
                "Database unavailable (connection failed). "
                "Ensure PostgreSQL is running and DATABASE_URL matches your setup. "
                "See README: create DB, then psql $DATABASE_URL -f infra/sql/001_schema.sql"
            )
        },
    )


@app.exception_handler(ProgrammingError)
async def sqlalchemy_programming_handler(_request: Request, _exc: ProgrammingError) -> JSONResponse:
    return JSONResponse(
        status_code=503,
        content={
            "detail": (
                "Database error (often missing schema or wrong search_path). "
                "Apply infra/sql/001_schema.sql and infra/sql/002_seed.sql as in README."
            )
        },
    )


@app.get("/health", tags=["system"])
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}
