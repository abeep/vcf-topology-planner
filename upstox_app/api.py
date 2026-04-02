from typing import Any

import requests

from upstox_app.config import Settings, get_settings
from upstox_app.models import ApiResponse
from upstox_app.storage import load_token


class UpstoxClient:
    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        token = load_token(self.settings.resolved_token_path())
        self.access_token = token.access_token if token else None

    def require_token(self) -> str:
        if not self.access_token:
            raise RuntimeError("No Upstox access token found. Complete the OAuth flow first.")
        return self.access_token

    def _headers(self, accept: str = "application/json") -> dict[str, str]:
        return {
            "Accept": accept,
            "Authorization": f"Bearer {self.require_token()}",
            "Content-Type": "application/json",
        }

    def _request(
        self,
        method: str,
        path: str,
        *,
        base_url: str | None = None,
        params: dict[str, Any] | None = None,
        json: dict[str, Any] | list[Any] | None = None,
        accept: str = "application/json",
    ) -> ApiResponse:
        response = requests.request(
            method=method,
            url=f"{base_url or self.settings.api_base_url}{path}",
            headers=self._headers(accept=accept),
            params=params,
            json=json,
            timeout=30,
        )
        response.raise_for_status()
        return ApiResponse.model_validate(response.json())

    def get(
        self,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        base_url: str | None = None,
        accept: str = "application/json",
    ) -> ApiResponse:
        return self._request("GET", path, params=params, base_url=base_url, accept=accept)

    def post(
        self,
        path: str,
        *,
        json: dict[str, Any] | list[Any] | None = None,
        base_url: str | None = None,
    ) -> ApiResponse:
        return self._request("POST", path, json=json, base_url=base_url)

    def put(
        self,
        path: str,
        *,
        json: dict[str, Any] | None = None,
        base_url: str | None = None,
    ) -> ApiResponse:
        return self._request("PUT", path, json=json, base_url=base_url)

    def delete(
        self,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        base_url: str | None = None,
    ) -> ApiResponse:
        return self._request("DELETE", path, params=params, base_url=base_url)
