from upstox_app.api import UpstoxClient
from upstox_app.models import AuthorizedRedirectData


class MarketDataService:
    def __init__(self, client: UpstoxClient) -> None:
        self.client = client

    def ltp(self, instrument_key: str):
        return self.client.get(
            "/v2/market-quote/ltp",
            params={"instrument_key": instrument_key},
        )

    def full_quote(self, instrument_key: str):
        return self.client.get(
            "/v2/market-quote/quotes",
            params={"instrument_key": instrument_key},
        )

    def historical_candles(
        self,
        instrument_key: str,
        interval: str,
        to_date: str,
        from_date: str | None = None,
    ):
        if from_date:
            path = (
                f"/v2/historical-candle/{instrument_key}/{interval}/{to_date}/{from_date}"
            )
        else:
            path = f"/v2/historical-candle/{instrument_key}/{interval}/{to_date}"
        return self.client.get(path)

    def market_feed_authorize_v3(self) -> str:
        response = self.client.get("/v3/feed/market-data-feed/authorize")
        data = AuthorizedRedirectData.model_validate(response.data)
        return data.uri()
