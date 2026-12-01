from datetime import date, datetime, timezone
import uuid

from sqlalchemy import (
    Boolean,
    CHAR,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Taxpayer(Base):
    __tablename__ = "taxpayers"
    __table_args__ = (
        UniqueConstraint("tin", name="uq_taxpayers_tin"),
        CheckConstraint(
            "fiscal_year_end_month IS NULL OR (fiscal_year_end_month BETWEEN 1 AND 12)",
            name="fiscal_year_end_month_range",
        ),
        CheckConstraint(
            "entity_type IN ('INDIVIDUAL', 'COMPANY', 'PARTNERSHIP', 'GOVERNMENT_ENTITY', 'NGO', 'UNKNOWN')",
            name="entity_type_valid",
        ),
        Index(
            "idx_taxpayers_legal_name_trgm",
            "legal_name",
            postgresql_using="gin",
            postgresql_ops={"legal_name": "gin_trgm_ops"},
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tin: Mapped[str] = mapped_column(String(20), nullable=False)
    legal_name: Mapped[str] = mapped_column(Text, nullable=False)
    trading_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    vat_registration_no: Mapped[str | None] = mapped_column(String(30), nullable=True)
    tax_station: Mapped[str | None] = mapped_column(String(120), nullable=True)
    sector: Mapped[str | None] = mapped_column(String(120), nullable=True)
    entity_type: Mapped[str] = mapped_column(String(40), nullable=False, default="COMPANY")
    fiscal_year_end_month: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow, server_default=text("now()")
    )

    audit_cases: Mapped[list["AuditCase"]] = relationship(back_populates="taxpayer")


class AuditCase(Base):
    __tablename__ = "audit_cases"
    __table_args__ = (
        UniqueConstraint("case_reference", name="uq_audit_cases_case_reference"),
        CheckConstraint(
            "status IN ('OPEN', 'IN_ANALYSIS', 'WORKING_PAPERS_READY', 'CLOSED', 'ARCHIVED')",
            name="audit_case_status_valid",
        ),
        CheckConstraint(
            "period_start IS NULL OR period_end IS NULL OR period_start <= period_end",
            name="audit_case_period_range",
        ),
        Index("idx_audit_cases_taxpayer_id", "taxpayer_id"),
        Index("idx_audit_cases_status", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    taxpayer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("taxpayers.id", ondelete="RESTRICT"), nullable=False
    )
    case_reference: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    audit_scope_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    period_start: Mapped[date | None] = mapped_column(Date, nullable=True)
    period_end: Mapped[date | None] = mapped_column(Date, nullable=True)
    base_currency: Mapped[str] = mapped_column(CHAR(3), nullable=False, default="UGX", server_default="UGX")
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="OPEN")
    investigator_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow, server_default=text("now()")
    )

    taxpayer: Mapped["Taxpayer"] = relationship(back_populates="audit_cases")
    accounting_periods: Mapped[list["AccountingPeriod"]] = relationship(
        back_populates="audit_case", cascade="all, delete-orphan"
    )


class AccountingPeriod(Base):
    __tablename__ = "accounting_periods"
    __table_args__ = (
        UniqueConstraint(
            "audit_case_id",
            "period_code",
            "period_granularity",
            name="uq_accounting_periods_case_code_granularity",
        ),
        CheckConstraint(
            "period_granularity IN ('MONTH', 'QUARTER', 'FISCAL_YEAR', 'CALENDAR_YEAR', 'UNKNOWN')",
            name="period_granularity_valid",
        ),
        CheckConstraint(
            "(period_granularity = 'UNKNOWN' AND start_date IS NULL AND end_date IS NULL) "
            "OR (period_granularity <> 'UNKNOWN' AND start_date IS NOT NULL AND end_date IS NOT NULL AND start_date <= end_date)",
            name="period_dates_consistency",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    audit_case_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("audit_cases.id", ondelete="CASCADE"), nullable=False
    )
    period_code: Mapped[str] = mapped_column(String(20), nullable=False)
    period_granularity: Mapped[str] = mapped_column(String(20), nullable=False)
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    fiscal_year_label: Mapped[str | None] = mapped_column(String(20), nullable=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=text("false"))

    audit_case: Mapped["AuditCase"] = relationship(back_populates="accounting_periods")
