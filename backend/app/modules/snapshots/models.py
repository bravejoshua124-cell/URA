from datetime import datetime, timezone
from decimal import Decimal
import uuid

from sqlalchemy import (
    Boolean,
    CHAR,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CalculationRun(Base):
    __tablename__ = "calculation_runs"
    __table_args__ = (
        CheckConstraint("status IN ('SUCCEEDED', 'FAILED')", name="calc_run_status_valid"),
        Index("idx_calc_runs_case_exec", "audit_case_id", "executed_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    audit_case_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("audit_cases.id", ondelete="RESTRICT"), nullable=False
    )
    rule_set_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("statutory_rule_sets.id", ondelete="RESTRICT"), nullable=False
    )
    engine_name: Mapped[str] = mapped_column(String(50), nullable=False)
    engine_version: Mapped[str] = mapped_column(String(30), nullable=False)
    input_manifest_sha256: Mapped[str] = mapped_column(CHAR(64), nullable=False)
    include_unverified_rules: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="SUCCEEDED")
    executed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=text("now()")
    )

    snapshots: Mapped[list["CalculationSnapshot"]] = relationship(back_populates="calculation_run")


class CalculationSnapshot(Base):
    __tablename__ = "calculation_snapshots"
    __table_args__ = (
        CheckConstraint(
            "tax_head IN ('PAYE', 'VAT', 'WHT', 'CIT', 'INVENTORY')",
            name="snapshot_tax_head_valid",
        ),
        CheckConstraint(
            "fact_classification IN ('CONFIRMED_OBSERVED', 'DERIVED_FROM_CONFIRMED', "
            "'ESTIMATED_INSUFFICIENT_EVIDENCE', 'ANALYTICAL_PROJECTION')",
            name="snapshot_fact_classification_valid",
        ),
        Index("idx_calc_snap_run_head", "calculation_run_id", "tax_head", "accounting_period_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    calculation_run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("calculation_runs.id", ondelete="RESTRICT"), nullable=False
    )
    tax_head: Mapped[str] = mapped_column(String(20), nullable=False)
    accounting_period_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounting_periods.id", ondelete="RESTRICT"), nullable=True
    )
    subject_ref: Mapped[str | None] = mapped_column(Text, nullable=True)
    input_payload_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    output_payload_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    confirmed_exposure_ugx: Mapped[Decimal] = mapped_column(
        Numeric(18, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    unverified_scenario_exposure_ugx: Mapped[Decimal] = mapped_column(
        Numeric(18, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    fact_classification: Mapped[str] = mapped_column(String(35), nullable=False)

    calculation_run: Mapped["CalculationRun"] = relationship(back_populates="snapshots")
