from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import hashlib
import json
from typing import Any
from uuid import UUID

UGX_QUANTUM = Decimal("0.01")
QTY_QUANTUM = Decimal("0.000001")
RATE_QUANTUM = Decimal("0.000001")


def to_decimal(value: Decimal | int | str) -> Decimal:
    """Safely parse values into Decimal without accepting imprecise floats."""
    if isinstance(value, float):
        raise TypeError("Floating-point inputs are prohibited in financial/tax Decimal operations.")
    if isinstance(value, Decimal):
        return value
    try:
        return Decimal(str(value).strip())
    except (InvalidOperation, ValueError) as exc:
        raise ValueError(f"Invalid decimal value: {value!r}") from exc


def quantize_ugx(value: Decimal | int | str) -> Decimal:
    return to_decimal(value).quantize(UGX_QUANTUM, rounding=ROUND_HALF_UP)


def quantize_qty(value: Decimal | int | str) -> Decimal:
    return to_decimal(value).quantize(QTY_QUANTUM, rounding=ROUND_HALF_UP)


def quantize_rate(value: Decimal | int | str) -> Decimal:
    return to_decimal(value).quantize(RATE_QUANTUM, rounding=ROUND_HALF_UP)


def _json_default(obj: Any) -> Any:
    if isinstance(obj, Decimal):
        return format(obj, "f")
    if isinstance(obj, (date, datetime)):
        return obj.isoformat()
    if isinstance(obj, UUID):
        return str(obj)
    raise TypeError(f"Type {type(obj).__name__} is not canonical-JSON serializable")


def normalize_for_canonical_json(value: Any) -> Any:
    """Recursively converts Decimals/dates/UUIDs to deterministic JSON-safe primitives."""
    if isinstance(value, Decimal):
        return format(value, "f")
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, float):
        raise TypeError("Floating-point values are prohibited in calculation manifests.")
    if isinstance(value, dict):
        return {str(k): normalize_for_canonical_json(v) for k, v in sorted(value.items(), key=lambda kv: str(kv[0]))}
    if isinstance(value, (list, tuple)):
        return [normalize_for_canonical_json(item) for item in value]
    return value


def canonical_json_dumps(payload: Any) -> str:
    normalized = normalize_for_canonical_json(payload)
    return json.dumps(normalized, separators=(",", ":"), sort_keys=True, default=_json_default)


def compute_manifest_sha256(payload: Any) -> str:
    serialized = canonical_json_dumps(payload)
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()
