from upstox_app.api import UpstoxClient


class PortfolioService:
    def __init__(self, client: UpstoxClient) -> None:
        self.client = client

    def profile(self):
        return self.client.get("/v2/user/profile")

    def holdings(self):
        return self.client.get("/v2/portfolio/long-term-holdings")

    def positions(self):
        return self.client.get("/v2/portfolio/short-term-positions")

    def order_book(self):
        return self.client.get("/v2/order/retrieve-all")
