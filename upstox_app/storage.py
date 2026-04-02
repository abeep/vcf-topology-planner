import json
from pathlib import Path

from upstox_app.models import TokenPayload


def load_token(path: Path) -> TokenPayload | None:
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    return TokenPayload.model_validate(data)


def save_token(path: Path, token: TokenPayload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(token.model_dump_json(indent=2), encoding="utf-8")
