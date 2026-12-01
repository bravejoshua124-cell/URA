from datetime import date, datetime, timezone
import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StatutoryRuleSet(Base):
    __tablename__ = "statutory_rule_sets"
    __table_args__ = (UniqueConstraint("version_tag", name="uq_statutory_rule_sets_version_tag"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    version_tag: Mapped[str] = mapped_column(String(40), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    published_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=text("now()")
    )
    is_frozen: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=text("false"))

    rules: Mapped[list["StatutoryRule"]] = relationship(back_populates="rule_set")


class StatutoryRule(Base):
    __tablename__ = "statutory_rules"
    __table_args__ = (
        UniqueConstraint(
            "rule_set_id",
            "rule_code",
            "effective_from",
            name="uq_statutory_rules_set_code_effective",
        ),
        CheckConstraint(
            "tax_head IN ('PAYE', 'VAT', 'WHT', 'CIT', 'TPCA_PENALTY')",
            name="rule_tax_head_valid",
        ),
        CheckConstraint(
            "verification_status IN ('VERIFIED', 'UNVERIFIED', 'PROPOSED_UNENACTED')",
            name="rule_verification_status_valid",
        ),
        CheckConstraint(
            "effective_to IS NULL OR effective_to >= effective_from",
            name="rule_effective_range_valid",
        ),
        CheckConstraint(
            "rounding_mode IN ('ROUND_HALF_UP', 'ROUND_DOWN', 'ROUND_UP', 'ROUND_HALF_EVEN')",
            name="rule_rounding_mode_valid",
        ),
        Index("idx_statutory_rules_lookup", "rule_set_id", "tax_head", "effective_from"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    rule_set_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("statutory_rule_sets.id", ondelete="RESTRICT"), nullable=False
    )
    tax_head: Mapped[str] = mapped_column(String(20), nullable=False)
    rule_code: Mapped[str] = mapped_column(String(80), nullable=False)
    effective_from: Mapped[date] = mapped_column(Date, nullable=False)
    effective_to: Mapped[date | None] = mapped_column(Date, nullable=True)
    verification_status: Mapped[str] = mapped_column(String(30), nullable=False)
    legal_citation: Mapped[str] = mapped_column(Text, nullable=False)
    parameters_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    rounding_mode: Mapped[str] = mapped_column(
        String(25), nullable=False, default="ROUND_HALF_UP", server_default="ROUND_HALF_UP"
    )

    rule_set: Mapped["StatutoryRuleSet"] = relationship(back_populates="rules")
