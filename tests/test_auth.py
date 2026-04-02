from upstox_app.auth import build_login_url
from upstox_app.config import Settings


def test_build_login_url_contains_required_fields():
    settings = Settings(
        UPSTOX_CLIENT_ID="client-id",
        UPSTOX_CLIENT_SECRET="secret",
        UPSTOX_REDIRECT_URI="http://127.0.0.1:8000/auth/callback",
        UPSTOX_SCOPE="read",
    )

    url = build_login_url(settings, state="state-123")

    assert "client_id=client-id" in url
    assert "response_type=code" in url
    assert "state=state-123" in url
