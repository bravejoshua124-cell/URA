from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.snapshots.models import CalculationRun, CalculationSnapshot


class SnapshotRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_run(self, run_id: UUID) -> CalculationRun | None:
        return self.db.get(CalculationRun, run_id)

    def list_runs_for_case(self, case_id: UUID) -> list[CalculationRun]:
        stmt = (
            select(CalculationRun)
            .where(CalculationRun.audit_case_id == case_id)
            .order_by(CalculationRun.executed_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_snapshots_for_run(self, run_id: UUID) -> list[CalculationSnapshot]:
        stmt = (
            select(CalculationSnapshot)
            .where(CalculationSnapshot.calculation_run_id == run_id)
            .order_by(CalculationSnapshot.tax_head.asc(), CalculationSnapshot.id.asc())
        )
        return list(self.db.scalars(stmt).all())
