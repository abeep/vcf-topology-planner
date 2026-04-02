import json

import typer

from upstox_app.api import UpstoxClient
from upstox_app.auth import build_login_url, exchange_code_for_token, make_state
from upstox_app.config import get_settings
from upstox_app.services.portfolio import PortfolioService
from upstox_app.storage import save_token

app = typer.Typer(no_args_is_help=True, help="CLI for local Upstox integration workflows.")


def _print_json(payload) -> None:
    typer.echo(json.dumps(payload, indent=2))


@app.command("login-url")
def login_url() -> None:
    settings = get_settings()
    typer.echo(build_login_url(settings, state=make_state(settings)))


@app.command("exchange-code")
def exchange_code(code: str) -> None:
    settings = get_settings()
    token = exchange_code_for_token(settings, code)
    save_token(settings.resolved_token_path(), token)
    typer.echo(f"Saved token to {settings.resolved_token_path()}")


@app.command("me")
def me() -> None:
    service = PortfolioService(UpstoxClient())
    _print_json(service.profile().model_dump())


@app.command("holdings")
def holdings() -> None:
    service = PortfolioService(UpstoxClient())
    _print_json(service.holdings().model_dump())


@app.command("positions")
def positions() -> None:
    service = PortfolioService(UpstoxClient())
    _print_json(service.positions().model_dump())


@app.command("order-book")
def order_book() -> None:
    service = PortfolioService(UpstoxClient())
    _print_json(service.order_book().model_dump())
