from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.decimal_utils import normalize_for_canonical_json

TaxHead = Literal["PAYE", "VAT", "WHT", "CIT", "TPCA_PENALTY"]
VerificationStatus = Literal["VERIFIED", "UNVERIFIED", "PROPOSED_UNENACTED"]
RoundingMode = Literal["ROUND_HALF_UP", "ROUND_DOWN", "ROUND_UP", "ROUND_HALF_EVEN"]


class StatutoryRuleCreate(BaseModel):
    tax_head: TaxHead
    rule_code: str = Field(..., min_length=2, max_length=80)
    effective_from: date
    effective_to: date | None = None
    verification_status: VerificationStatus = "UNVERIFIED"
    legal_citation: str = Field(..., min_length=2)
    parameters_json: dict[str, Any]
    rounding_mode: RoundingMode = "ROUND_HALF_UP"

    @model_validator(mode="after")
    def validate_dates_and_params(self) -> "StatutoryRuleCreate":
        if self.effective_to is not None and self.effective_to < self.effective_from:
            raise ValueError("effective_to must be on or after effective_from.")
        self.parameters_json = normalize_for_canonical_json(self.parameters_json)
        return self


class StatutoryRuleUpdate(BaseModel):
    effective_to: date | None = None
    verification_status: VerificationStatus | None = None
    legal_citation: str | None = Field(default=None, min_length=2)
    parameters_json: dict[str, Any] | None = None
    rounding_mode: RoundingMode | None = None

    @model_validator(mode="after")
    def normalize_params(self) -> "StatutoryRuleUpdate":
        if self.parameters_json is not None:
            self.parameters_json = normalize_for_canonical_json(self.parameters_json)
        return self


class StatutoryRuleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    rule_set_id: UUID
    tax_head: str
    rule_code: str
    effective_from: date
    effective_to: date | None
    verification_status: str
    legal_citation: str
    parameters_json: dict[str, Any]
    rounding_mode: str


class StatutoryRuleSetCreate(BaseModel):
    version_tag: str = Field(..., min_length=2, max_length=40)
    description: str = Field(..., min_length=2)


class StatutoryRuleSetRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    version_tag: str
    description: str
    published_at: datetime
    is_frozen: bool
    rules: list[StatutoryRuleRead] = Field(default_factory=list)
