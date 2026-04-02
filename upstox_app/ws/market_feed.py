import json
import uuid
from typing import Any

import websockets

from upstox_app.api import UpstoxClient
from upstox_app.services.market_data import MarketDataService


def build_subscription_message(
    instrument_keys: list[str],
    mode: str = "ltpc",
    method: str = "sub",
) -> bytes:
    message = {
        "guid": str(uuid.uuid4()),
        "method": method,
        "data": {
            "mode": mode,
            "instrumentKeys": instrument_keys,
        },
    }
    return json.dumps(message).encode("utf-8")


async def connect_market_feed(
    instrument_keys: list[str],
    mode: str = "ltpc",
) -> list[Any]:
    client = UpstoxClient()
    service = MarketDataService(client)
    url = service.market_feed_authorize_v3()
    async with websockets.connect(url) as websocket:
        await websocket.send(build_subscription_message(instrument_keys, mode=mode))
        messages = []
        for _ in range(2):
            messages.append(await websocket.recv())
        return messages
