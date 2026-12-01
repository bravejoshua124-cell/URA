from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.cases.schemas import (
    AccountingPeriodCreate,
    AccountingPeriodRead,
    AuditCaseCreate,
    AuditCaseRead,
    AuditCaseUpdate,
    TaxpayerCreate,
    TaxpayerRead,
)
from app.modules.cases.service import CasesService

router = APIRouter(prefix="/api", tags=["cases"])


@router.post("/taxpayers", response_model=TaxpayerRead, status_code=status.HTTP_201_CREATED)
def create_taxpayer(payload: TaxpayerCreate, db: Session = Depends(get_db)) -> TaxpayerRead:
    return CasesService(db).create_taxpayer(payload)


@router.get("/taxpayers", response_model=list[TaxpayerRead])
def list_taxpayers(q: str | None = Query(default=None), db: Session = Depends(get_db)) -> list[TaxpayerRead]:
    return CasesService(db).list_taxpayers(q=q)


@router.get("/taxpayers/{taxpayer_id}", response_model=TaxpayerRead)
def get_taxpayer(taxpayer_id: UUID, db: Session = Depends(get_db)) -> TaxpayerRead:
    return CasesService(db).get_taxpayer(taxpayer_id)


@router.post("/cases", response_model=AuditCaseRead, status_code=status.HTTP_201_CREATED)
def create_case(payload: AuditCaseCreate, db: Session = Depends(get_db)) -> AuditCaseRead:
    return CasesService(db).create_case(payload)


@router.get("/cases", response_model=list[AuditCaseRead])
def list_cases(
    taxpayer_id: UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> list[AuditCaseRead]:
    return CasesService(db).list_cases(taxpayer_id=taxpayer_id, status=status_filter)


@router.get("/cases/{case_id}", response_model=AuditCaseRead)
def get_case(case_id: UUID, db: Session = Depends(get_db)) -> AuditCaseRead:
    return CasesService(db).get_case(case_id)


@router.patch("/cases/{case_id}", response_model=AuditCaseRead)
def update_case(case_id: UUID, payload: AuditCaseUpdate, db: Session = Depends(get_db)) -> AuditCaseRead:
    return CasesService(db).update_case(case_id, payload)


@router.post("/cases/{case_id}/periods", response_model=AccountingPeriodRead, status_code=status.HTTP_201_CREATED)
def create_period(
    case_id: UUID, payload: AccountingPeriodCreate, db: Session = Depends(get_db)
) -> AccountingPeriodRead:
    return CasesService(db).create_period(case_id, payload)


@router.get("/cases/{case_id}/periods", response_model=list[AccountingPeriodRead])
def list_periods(case_id: UUID, db: Session = Depends(get_db)) -> list[AccountingPeriodRead]:
    return CasesService(db).list_periods(case_id)
