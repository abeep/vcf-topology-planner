from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class TokenPayload(BaseModel):
    model_config = ConfigDict(extra="allow")

    access_token: str
    token_type: str | None = None
    expires_in: int | None = None
    scope: str | None = None


class ApiResponse(BaseModel):
    model_config = ConfigDict(extra="allow")

    status: str
    data: Any = None
    metadata: dict[str, Any] | None = None


class AuthorizedRedirectData(BaseModel):
    authorized_redirect_uri: str | None = Field(default=None)
    authorizedRedirectUri: str | None = Field(default=None)

    def uri(self) -> str:
        value = self.authorized_redirect_uri or self.authorizedRedirectUri
        if not value:
            raise ValueError("No authorized redirect URI found in response payload.")
        return value
