from typing import Any

from upstox_app.api import UpstoxClient


class OrdersService:
    def __init__(self, client: UpstoxClient) -> None:
        self.client = client

    def place_order(self, payload: dict[str, Any]):
        return self.client.post(
            "/v3/order/place",
            json=payload,
            base_url=self.client.settings.order_base_url,
        )

    def modify_order(self, payload: dict[str, Any]):
        return self.client.put(
            "/v3/order/modify",
            json=payload,
            base_url=self.client.settings.order_base_url,
        )

    def cancel_order(self, order_id: str):
        return self.client.delete(
            "/v3/order/cancel",
            params={"order_id": order_id},
            base_url=self.client.settings.order_base_url,
        )
