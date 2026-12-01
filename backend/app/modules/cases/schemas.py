from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

EntityType = Literal["INDIVIDUAL", "COMPANY", "PARTNERSHIP", "GOVERNMENT_ENTITY", "NGO", "UNKNOWN"]
AuditCaseStatus = Literal["OPEN", "IN_ANALYSIS", "WORKING_PAPERS_READY", "CLOSED", "ARCHIVED"]
PeriodGranularity = Literal["MONTH", "QUARTER", "FISCAL_YEAR", "CALENDAR_YEAR", "UNKNOWN"]


class TaxpayerCreate(BaseModel):
    tin: str = Field(..., min_length=3, max_length=20)
    legal_name: str = Field(..., min_length=1, max_length=400)
    trading_name: str | None = None
    vat_registration_no: str | None = Field(default=None, max_length=30)
    tax_station: str | None = Field(default=None, max_length=120)
    sector: str | None = Field(default=None, max_length=120)
    entity_type: EntityType = "COMPANY"
    fiscal_year_end_month: int | None = Field(default=None, ge=1, le=12)


class TaxpayerRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tin: str
    legal_name: str
    trading_name: str | None
    vat_registration_no: str | None
    tax_station: str | None
    sector: str | None
    entity_type: str
    fiscal_year_end_month: int | None
    created_at: datetime
    updated_at: datetime


class AuditCaseCreate(BaseModel):
    taxpayer_id: UUID
    case_reference: str = Field(..., min_length=2, max_length=64)
    title: str = Field(..., min_length=2, max_length=400)
    audit_scope_summary: str | None = None
    period_start: date | None = None
    period_end: date | None = None
    base_currency: str = Field(default="UGX", min_length=3, max_length=3)
    status: AuditCaseStatus = "OPEN"
    investigator_notes: str | None = None

    @model_validator(mode="after")
    def validate_period_range(self) -> "AuditCaseCreate":
        if self.period_start and self.period_end and self.period_start > self.period_end:
            raise ValueError("period_start must be on or before period_end.")
        self.base_currency = self.base_currency.upper()
        return self


class AuditCaseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=400)
    audit_scope_summary: str | None = None
    status: AuditCaseStatus | None = None
    investigator_notes: str | None = None


class AuditCaseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    taxpayer_id: UUID
    taxpayer_tin: str | None = None
    taxpayer_legal_name: str | None = None
    case_reference: str
    title: str
    audit_scope_summary: str | None
    period_start: date | None
    period_end: date | None
    base_currency: str
    status: str
    investigator_notes: str | None
    created_at: datetime
    updated_at: datetime


class AccountingPeriodCreate(BaseModel):
    period_code: str = Field(..., min_length=2, max_length=20)
    period_granularity: PeriodGranularity
    start_date: date | None = None
    end_date: date | None = None
    fiscal_year_label: str | None = Field(default=None, max_length=20)
    is_synthetic: bool = False

    @model_validator(mode="after")
    def validate_period_dates(self) -> "AccountingPeriodCreate":
        if self.period_granularity == "UNKNOWN":
            if self.start_date is not None or self.end_date is not None:
                raise ValueError("UNKNOWN period granularity must keep start_date and end_date null.")
            self.is_synthetic = True
        else:
            if self.start_date is None or self.end_date is None:
                raise ValueError("Resolved accounting periods require both start_date and end_date.")
            if self.start_date > self.end_date:
                raise ValueError("start_date must be on or before end_date.")
        return self


class AccountingPeriodRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    audit_case_id: UUID
    period_code: str
    period_granularity: str
    start_date: date | None
    end_date: date | None
    fiscal_year_label: str | None
    is_synthetic: bool
