from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import RedirectResponse

from upstox_app.api import UpstoxClient
from upstox_app.auth import build_login_url, exchange_code_for_token, make_state, verify_state
from upstox_app.config import get_settings
from upstox_app.services.portfolio import PortfolioService
from upstox_app.storage import save_token

app = FastAPI(title="Upstox Python Starter")


@app.get("/healthz")
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/login")
def login() -> RedirectResponse:
    settings = get_settings()
    state = make_state(settings)
    return RedirectResponse(url=build_login_url(settings, state=state), status_code=307)


@app.get("/auth/callback")
def auth_callback(
    code: str = Query(...),
    state: str | None = Query(default=None),
):
    settings = get_settings()
    if state and not verify_state(settings, state):
        raise HTTPException(status_code=400, detail="Invalid OAuth state.")
    token = exchange_code_for_token(settings, code)
    save_token(settings.resolved_token_path(), token)
    return {"status": "success", "token_path": str(settings.resolved_token_path())}


@app.get("/me")
def me():
    service = PortfolioService(UpstoxClient())
    return service.profile().model_dump()


@app.get("/holdings")
def holdings():
    service = PortfolioService(UpstoxClient())
    return service.holdings().model_dump()


@app.get("/positions")
def positions():
    service = PortfolioService(UpstoxClient())
    return service.positions().model_dump()
