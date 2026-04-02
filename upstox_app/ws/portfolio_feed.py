from typing import Any

import websockets

from upstox_app.api import UpstoxClient
from upstox_app.models import AuthorizedRedirectData


def _authorized_redirect_uri(client: UpstoxClient, update_types: str | None = None) -> str:
    response = client.get(
        "/v2/feed/portfolio-stream-feed/authorize",
        params={"update_types": update_types} if update_types else None,
    )
    data = AuthorizedRedirectData.model_validate(response.data)
    return data.uri()


async def connect_portfolio_feed(update_types: str | None = None) -> Any:
    client = UpstoxClient()
    url = _authorized_redirect_uri(client, update_types=update_types)
    async with websockets.connect(url) as websocket:
        return await websocket.recv()
