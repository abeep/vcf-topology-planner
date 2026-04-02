import hashlib
import hmac
import secrets
from urllib.parse import urlencode

import requests

from upstox_app.config import Settings
from upstox_app.models import TokenPayload


AUTH_DIALOG_PATH = "/v2/login/authorization/dialog"
TOKEN_PATH = "/v2/login/authorization/token"


def make_state(settings: Settings) -> str:
    nonce = secrets.token_urlsafe(16)
    signature = hmac.new(
        settings.state_secret.encode("utf-8"),
        nonce.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"{nonce}.{signature}"


def verify_state(settings: Settings, state: str) -> bool:
    try:
        nonce, received_signature = state.split(".", maxsplit=1)
    except ValueError:
        return False
    expected = hmac.new(
        settings.state_secret.encode("utf-8"),
        nonce.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(received_signature, expected)


def build_login_url(settings: Settings, state: str | None = None) -> str:
    params = {
        "client_id": settings.client_id,
        "redirect_uri": settings.redirect_uri,
        "response_type": "code",
    }
    if settings.scope:
        params["scope"] = settings.scope
    if state:
        params["state"] = state
    return f"{settings.api_base_url}{AUTH_DIALOG_PATH}?{urlencode(params)}"


def exchange_code_for_token(settings: Settings, code: str) -> TokenPayload:
    response = requests.post(
        f"{settings.api_base_url}{TOKEN_PATH}",
        headers={"Accept": "application/json"},
        data={
            "code": code,
            "client_id": settings.client_id,
            "client_secret": settings.client_secret,
            "redirect_uri": settings.redirect_uri,
            "grant_type": "authorization_code",
        },
        timeout=30,
    )
    response.raise_for_status()
    return TokenPayload.model_validate(response.json())
