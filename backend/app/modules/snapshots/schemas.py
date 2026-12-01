from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.decimal_utils import normalize_for_canonical_json, quantize_ugx

TaxHead = Literal["PAYE", "VAT", "WHT", "CIT", "INVENTORY"]
FactClassification = Literal[
    "CONFIRMED_OBSERVED",
    "DERIVED_FROM_CONFIRMED",
    "ESTIMATED_INSUFFICIENT_EVIDENCE",
    "ANALYTICAL_PROJECTION",
]


def _validate_no_floats(value: Any) -> Any:
    try:
        return normalize_for_canonical_json(value)
    except TypeError as exc:
        raise ValueError(str(exc)) from exc


class CalculationSnapshotCreate(BaseModel):
    tax_head: TaxHead
    accounting_period_id: UUID | None = None
    subject_ref: str | None = Field(default=None, max_length=255)
    input_payload_json: dict[str, Any]
    output_payload_json: dict[str, Any]
    confirmed_exposure_ugx: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    unverified_scenario_exposure_ugx: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    fact_classification: FactClassification = "CONFIRMED_OBSERVED"

    @field_validator("input_payload_json", "output_payload_json", mode="before")
    @classmethod
    def reject_float_in_payload(cls, value: Any) -> dict[str, Any]:
        if not isinstance(value, dict):
            raise ValueError("Payload must be a JSON object.")
        return _validate_no_floats(value)

    @field_validator("confirmed_exposure_ugx", "unverified_scenario_exposure_ugx", mode="before")
    @classmethod
    def reject_float_and_quantize(cls, value: Any) -> Decimal:
        if isinstance(value, float):
            raise ValueError("Floating-point exposure values are prohibited; pass exact Decimal or string.")
        return quantize_ugx(value)


class CalculationRunCreate(BaseModel):
    rule_set_id: UUID
    engine_name: str = Field(..., min_length=2, max_length=50)
    engine_version: str = Field(..., min_length=1, max_length=30)
    include_unverified_rules: bool = False
    snapshots: list[CalculationSnapshotCreate] = Field(..., min_length=1)


class CalculationSnapshotRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    calculation_run_id: UUID
    tax_head: str
    accounting_period_id: UUID | None
    subject_ref: str | None
    input_payload_json: dict[str, Any]
    output_payload_json: dict[str, Any]
    confirmed_exposure_ugx: Decimal
    unverified_scenario_exposure_ugx: Decimal
    fact_classification: str


class CalculationRunRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    audit_case_id: UUID
    rule_set_id: UUID
    rule_set_version_tag: str | None = None
    engine_name: str
    engine_version: str
    input_manifest_sha256: str
    include_unverified_rules: bool
    status: str
    executed_at: datetime
    manifest_integrity_verified: bool = True
    total_confirmed_exposure_ugx: Decimal = Decimal("0.00")
    total_unverified_scenario_exposure_ugx: Decimal = Decimal("0.00")
    snapshots: list[CalculationSnapshotRead] = []
