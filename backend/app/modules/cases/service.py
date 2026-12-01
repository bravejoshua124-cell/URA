from uuid import UUID

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.modules.cases.models import AccountingPeriod, AuditCase, Taxpayer
from app.modules.cases.repository import CasesRepository
from app.modules.cases.schemas import (
    AccountingPeriodCreate,
    AuditCaseCreate,
    AuditCaseRead,
    AuditCaseUpdate,
    TaxpayerCreate,
)


class CasesService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = CasesRepository(db)

    def create_taxpayer(self, payload: TaxpayerCreate) -> Taxpayer:
        clean_tin = payload.tin.strip()
        if self.repo.get_taxpayer_by_tin(clean_tin):
            raise ConflictError("DUPLICATE_TAXPAYER_TIN", f"Taxpayer with TIN '{clean_tin}' already exists.")
        entity = Taxpayer(
            tin=clean_tin,
            legal_name=payload.legal_name.strip(),
            trading_name=payload.trading_name.strip() if payload.trading_name else None,
            vat_registration_no=payload.vat_registration_no.strip() if payload.vat_registration_no else None,
            tax_station=payload.tax_station.strip() if payload.tax_station else None,
            sector=payload.sector.strip() if payload.sector else None,
            entity_type=payload.entity_type,
            fiscal_year_end_month=payload.fiscal_year_end_month,
        )
        created = self.repo.create_taxpayer(entity)
        self.db.commit()
        self.db.refresh(created)
        return created

    def list_taxpayers(self, q: str | None = None) -> list[Taxpayer]:
        return self.repo.list_taxpayers(q)

    def get_taxpayer(self, taxpayer_id: UUID) -> Taxpayer:
        taxpayer = self.repo.get_taxpayer(taxpayer_id)
        if not taxpayer:
            raise NotFoundError("TAXPAYER_NOT_FOUND", f"Taxpayer '{taxpayer_id}' not found.")
        return taxpayer

    def create_case(self, payload: AuditCaseCreate) -> AuditCaseRead:
        taxpayer = self.get_taxpayer(payload.taxpayer_id)
        clean_ref = payload.case_reference.strip()
        if self.repo.get_case_by_reference(clean_ref):
            raise ConflictError("DUPLICATE_CASE_REFERENCE", f"Audit case reference '{clean_ref}' already exists.")

        case = AuditCase(
            taxpayer_id=payload.taxpayer_id,
            case_reference=clean_ref,
            title=payload.title.strip(),
            audit_scope_summary=payload.audit_scope_summary,
            period_start=payload.period_start,
            period_end=payload.period_end,
            base_currency=payload.base_currency,
            status=payload.status,
            investigator_notes=payload.investigator_notes,
        )
        created = self.repo.create_case(case)
        self.db.commit()
        self.db.refresh(created)
        return self._to_case_read(created, taxpayer)

    def list_cases(self, taxpayer_id: UUID | None = None, status: str | None = None) -> list[AuditCaseRead]:
        rows = self.repo.list_cases(taxpayer_id=taxpayer_id, status=status)
        return [self._to_case_read(case, tp) for case, tp in rows]

    def get_case(self, case_id: UUID) -> AuditCaseRead:
        case = self.repo.get_case(case_id)
        if not case:
            raise NotFoundError("AUDIT_CASE_NOT_FOUND", f"Audit case '{case_id}' not found.")
        taxpayer = self.get_taxpayer(case.taxpayer_id)
        return self._to_case_read(case, taxpayer)

    def update_case(self, case_id: UUID, payload: AuditCaseUpdate) -> AuditCaseRead:
        case = self.repo.get_case(case_id)
        if not case:
            raise NotFoundError("AUDIT_CASE_NOT_FOUND", f"Audit case '{case_id}' not found.")
        if payload.title is not None:
            case.title = payload.title.strip()
        if payload.audit_scope_summary is not None:
            case.audit_scope_summary = payload.audit_scope_summary
        if payload.status is not None:
            case.status = payload.status
        if payload.investigator_notes is not None:
            case.investigator_notes = payload.investigator_notes
        self.db.commit()
        self.db.refresh(case)
        taxpayer = self.get_taxpayer(case.taxpayer_id)
        return self._to_case_read(case, taxpayer)

    def create_period(self, case_id: UUID, payload: AccountingPeriodCreate) -> AccountingPeriod:
        self.get_case(case_id)
        clean_code = payload.period_code.strip()
        if self.repo.get_period_by_key(case_id, clean_code, payload.period_granularity):
            raise ConflictError(
                "DUPLICATE_ACCOUNTING_PERIOD",
                f"Period '{clean_code}' ({payload.period_granularity}) already exists for this case.",
            )
        period = AccountingPeriod(
            audit_case_id=case_id,
            period_code=clean_code,
            period_granularity=payload.period_granularity,
            start_date=payload.start_date,
            end_date=payload.end_date,
            fiscal_year_label=payload.fiscal_year_label.strip() if payload.fiscal_year_label else None,
            is_synthetic=payload.is_synthetic,
        )
        created = self.repo.create_period(period)
        self.db.commit()
        self.db.refresh(created)
        return created

    def list_periods(self, case_id: UUID) -> list[AccountingPeriod]:
        self.get_case(case_id)
        return self.repo.list_periods(case_id)

    @staticmethod
    def _to_case_read(case: AuditCase, taxpayer: Taxpayer) -> AuditCaseRead:
        return AuditCaseRead(
            id=case.id,
            taxpayer_id=case.taxpayer_id,
            taxpayer_tin=taxpayer.tin,
            taxpayer_legal_name=taxpayer.legal_name,
            case_reference=case.case_reference,
            title=case.title,
            audit_scope_summary=case.audit_scope_summary,
            period_start=case.period_start,
            period_end=case.period_end,
            base_currency=case.base_currency,
            status=case.status,
            investigator_notes=case.investigator_notes,
            created_at=case.created_at,
            updated_at=case.updated_at,
        )
