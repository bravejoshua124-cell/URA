from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.cases.models import AccountingPeriod, AuditCase, Taxpayer


class CasesRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_taxpayer(self, taxpayer_id: UUID) -> Taxpayer | None:
        return self.db.get(Taxpayer, taxpayer_id)

    def get_taxpayer_by_tin(self, tin: str) -> Taxpayer | None:
        return self.db.scalar(select(Taxpayer).where(Taxpayer.tin == tin))

    def list_taxpayers(self, q: str | None = None) -> list[Taxpayer]:
        stmt = select(Taxpayer).order_by(Taxpayer.created_at.desc())
        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(Taxpayer.legal_name.ilike(pattern) | Taxpayer.tin.ilike(pattern))
        return list(self.db.scalars(stmt).all())

    def create_taxpayer(self, taxpayer: Taxpayer) -> Taxpayer:
        self.db.add(taxpayer)
        self.db.flush()
        self.db.refresh(taxpayer)
        return taxpayer

    def get_case(self, case_id: UUID) -> AuditCase | None:
        return self.db.get(AuditCase, case_id)

    def get_case_by_reference(self, case_reference: str) -> AuditCase | None:
        return self.db.scalar(select(AuditCase).where(AuditCase.case_reference == case_reference))

    def list_cases(self, taxpayer_id: UUID | None = None, status: str | None = None) -> list[tuple[AuditCase, Taxpayer]]:
        stmt = (
            select(AuditCase, Taxpayer)
            .join(Taxpayer, AuditCase.taxpayer_id == Taxpayer.id)
            .order_by(AuditCase.created_at.desc())
        )
        if taxpayer_id:
            stmt = stmt.where(AuditCase.taxpayer_id == taxpayer_id)
        if status:
            stmt = stmt.where(AuditCase.status == status)
        return list(self.db.execute(stmt).all())

    def create_case(self, audit_case: AuditCase) -> AuditCase:
        self.db.add(audit_case)
        self.db.flush()
        self.db.refresh(audit_case)
        return audit_case

    def get_period(self, period_id: UUID) -> AccountingPeriod | None:
        return self.db.get(AccountingPeriod, period_id)

    def list_periods(self, case_id: UUID) -> list[AccountingPeriod]:
        stmt = (
            select(AccountingPeriod)
            .where(AccountingPeriod.audit_case_id == case_id)
            .order_by(AccountingPeriod.start_date.asc().nulls_last(), AccountingPeriod.period_code.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_period_by_key(self, case_id: UUID, period_code: str, granularity: str) -> AccountingPeriod | None:
        stmt = select(AccountingPeriod).where(
            AccountingPeriod.audit_case_id == case_id,
            AccountingPeriod.period_code == period_code,
            AccountingPeriod.period_granularity == granularity,
        )
        return self.db.scalar(stmt)

    def create_period(self, period: AccountingPeriod) -> AccountingPeriod:
        self.db.add(period)
        self.db.flush()
        self.db.refresh(period)
        return period
