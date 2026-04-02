"""Normalize ORM values for Pydantic read models (UUID vs str, JSONB edge cases)."""

from __future__ import annotations


def json_dict(value: object) -> dict:
    if value is None:
        return {}
    if isinstance(value, dict):
        return value
    return {}


def json_list(value: object) -> list:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return []


def str_id(v: object) -> str:
    """UUID PK/FK columns may be str or uuid.UUID depending on driver."""
    return str(v)


def str_id_opt(v: object | None) -> str | None:
    if v is None:
        return None
    return str(v)
