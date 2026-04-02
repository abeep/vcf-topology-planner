from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    client_id: str = Field(default="", alias="UPSTOX_CLIENT_ID")
    client_secret: str = Field(default="", alias="UPSTOX_CLIENT_SECRET")
    redirect_uri: str = Field(
        default="http://127.0.0.1:8000/auth/callback",
        alias="UPSTOX_REDIRECT_URI",
    )
    scope: str = Field(default="read", alias="UPSTOX_SCOPE")
    token_path: Path = Field(default=Path(".upstox/token.json"), alias="UPSTOX_TOKEN_PATH")
    api_base_url: str = Field(default="https://api.upstox.com", alias="UPSTOX_API_BASE_URL")
    order_base_url: str = Field(
        default="https://api-hft.upstox.com",
        alias="UPSTOX_ORDER_BASE_URL",
    )
    state_secret: str = Field(default="local-dev-secret", alias="UPSTOX_STATE_SECRET")

    def resolved_token_path(self) -> Path:
        path = self.token_path.expanduser()
        if path.is_absolute():
            return path
        return Path.cwd() / path


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
