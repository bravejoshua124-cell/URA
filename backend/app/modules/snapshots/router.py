from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.snapshots.schemas import CalculationRunCreate, CalculationRunRead
from app.modules.snapshots.service import SnapshotService

router = APIRouter(prefix="/api", tags=["snapshots"])


@router.post(
    "/cases/{case_id}/calculation-runs",
    response_model=CalculationRunRead,
    status_code=status.HTTP_201_CREATED,
)
def create_calculation_run(
    case_id: UUID,
    payload: CalculationRunCreate,
    db: Session = Depends(get_db),
) -> CalculationRunRead:
    return SnapshotService(db).create_calculation_run(case_id, payload)


@router.get("/cases/{case_id}/calculation-runs", response_model=list[CalculationRunRead])
def list_calculation_runs(case_id: UUID, db: Session = Depends(get_db)) -> list[CalculationRunRead]:
    return SnapshotService(db).list_runs_for_case(case_id)


@router.get("/calculation-runs/{run_id}", response_model=CalculationRunRead)
def get_calculation_run(run_id: UUID, db: Session = Depends(get_db)) -> CalculationRunRead:
    return SnapshotService(db).get_calculation_run(run_id)
