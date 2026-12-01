from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.decimal_utils import compute_manifest_sha256, quantize_ugx
from app.core.errors import NotFoundError, ValidationAppError
from app.modules.cases.repository import CasesRepository
from app.modules.rules_registry.models import StatutoryRule, StatutoryRuleSet
from app.modules.rules_registry.repository import RulesRegistryRepository
from app.modules.snapshots.models import CalculationRun, CalculationSnapshot
from app.modules.snapshots.repository import SnapshotRepository
from app.modules.snapshots.schemas import (
    CalculationRunCreate,
    CalculationRunRead,
    CalculationSnapshotRead,
)


class SnapshotService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = SnapshotRepository(db)
        self.cases_repo = CasesRepository(db)
        self.rules_repo = RulesRegistryRepository(db)

    @staticmethod
    def _build_manifest_payload(
        case_id: UUID,
        rule_set: StatutoryRuleSet,
        rules: list[StatutoryRule],
        engine_name: str,
        engine_version: str,
        include_unverified_rules: bool,
        snapshot_inputs: list[dict[str, Any]],
    ) -> dict[str, Any]:
        sorted_rules = sorted(rules, key=lambda r: (r.tax_head, r.rule_code, r.effective_from.isoformat(), str(r.id)))
        return {
            "audit_case_id": str(case_id),
            "rule_set_id": str(rule_set.id),
            "rule_set_version_tag": rule_set.version_tag,
            "engine_name": engine_name,
            "engine_version": engine_version,
            "include_unverified_rules": include_unverified_rules,
            "rules_digest": [
                {
                    "id": str(r.id),
                    "tax_head": r.tax_head,
                    "rule_code": r.rule_code,
                    "effective_from": r.effective_from.isoformat(),
                    "effective_to": r.effective_to.isoformat() if r.effective_to else None,
                    "verification_status": r.verification_status,
                    "parameters_json": r.parameters_json,
                    "rounding_mode": r.rounding_mode,
                }
                for r in sorted_rules
            ],
            "snapshots": snapshot_inputs,
        }

    def create_calculation_run(self, case_id: UUID, payload: CalculationRunCreate) -> CalculationRunRead:
        audit_case = self.cases_repo.get_case(case_id)
        if not audit_case:
            raise NotFoundError("AUDIT_CASE_NOT_FOUND", f"Audit case '{case_id}' not found.")

        rule_set = self.rules_repo.get_rule_set(payload.rule_set_id)
        if not rule_set:
            raise NotFoundError("STATUTORY_RULE_SET_NOT_FOUND", f"Statutory rule set '{payload.rule_set_id}' not found.")

        rules = self.rules_repo.list_rules_for_set(rule_set.id)
        has_verified_rules = any(r.verification_status == "VERIFIED" for r in rules)

        snapshot_manifest_entries: list[dict[str, Any]] = []
        for snap in payload.snapshots:
            if snap.accounting_period_id is not None:
                period = self.cases_repo.get_period(snap.accounting_period_id)
                if not period or period.audit_case_id != case_id:
                    raise ValidationAppError(
                        "INVALID_ACCOUNTING_PERIOD",
                        f"Accounting period '{snap.accounting_period_id}' does not belong to audit case '{case_id}'.",
                    )

            if snap.confirmed_exposure_ugx > Decimal("0.00") and not has_verified_rules:
                raise ValidationAppError(
                    "UNVERIFIED_RULE_CANNOT_PRODUCE_CONFIRMED_EXPOSURE",
                    "Cannot record confirmed UGX exposure using a statutory rule set without VERIFIED rules.",
                )

            if snap.unverified_scenario_exposure_ugx > Decimal("0.00") and not payload.include_unverified_rules:
                raise ValidationAppError(
                    "UNVERIFIED_SCENARIO_DISABLED",
                    "unverified_scenario_exposure_ugx must be 0.00 unless include_unverified_rules is true.",
                )

            snapshot_manifest_entries.append(
                {
                    "tax_head": snap.tax_head,
                    "accounting_period_id": str(snap.accounting_period_id) if snap.accounting_period_id else None,
                    "subject_ref": snap.subject_ref,
                    "input_payload_json": snap.input_payload_json,
                }
            )

        snapshot_manifest_entries.sort(
            key=lambda s: (
                s["tax_head"],
                s["accounting_period_id"] or "",
                s["subject_ref"] or "",
                compute_manifest_sha256(s["input_payload_json"]),
            )
        )

        manifest_payload = self._build_manifest_payload(
            case_id=case_id,
            rule_set=rule_set,
            rules=rules,
            engine_name=payload.engine_name.strip(),
            engine_version=payload.engine_version.strip(),
            include_unverified_rules=payload.include_unverified_rules,
            snapshot_inputs=snapshot_manifest_entries,
        )
        manifest_sha256 = compute_manifest_sha256(manifest_payload)

        try:
            run = CalculationRun(
                audit_case_id=case_id,
                rule_set_id=rule_set.id,
                engine_name=payload.engine_name.strip(),
                engine_version=payload.engine_version.strip(),
                input_manifest_sha256=manifest_sha256,
                include_unverified_rules=payload.include_unverified_rules,
                status="SUCCEEDED",
            )
            self.db.add(run)
            self.db.flush()

            for snap in payload.snapshots:
                snapshot_row = CalculationSnapshot(
                    calculation_run_id=run.id,
                    tax_head=snap.tax_head,
                    accounting_period_id=snap.accounting_period_id,
                    subject_ref=snap.subject_ref,
                    input_payload_json=snap.input_payload_json,
                    output_payload_json=snap.output_payload_json,
                    confirmed_exposure_ugx=quantize_ugx(snap.confirmed_exposure_ugx),
                    unverified_scenario_exposure_ugx=quantize_ugx(snap.unverified_scenario_exposure_ugx),
                    fact_classification=snap.fact_classification,
                )
                self.db.add(snapshot_row)

            # Freeze rule set on successful execution so historical runs remain strictly immutable.
            if not rule_set.is_frozen:
                rule_set.is_frozen = True

            self.db.commit()
        except Exception:
            self.db.rollback()
            raise

        return self.get_calculation_run(run.id)

    def _to_run_read(self, run: CalculationRun, include_snapshots: bool = True) -> CalculationRunRead:
        rule_set = self.rules_repo.get_rule_set(run.rule_set_id)
        rules = self.rules_repo.list_rules_for_set(run.rule_set_id) if rule_set else []
        snapshots = self.repo.list_snapshots_for_run(run.id)

        manifest_ok = False
        if rule_set is not None:
            recomputed_entries = sorted(
                [
                    {
                        "tax_head": s.tax_head,
                        "accounting_period_id": str(s.accounting_period_id) if s.accounting_period_id else None,
                        "subject_ref": s.subject_ref,
                        "input_payload_json": s.input_payload_json,
                    }
                    for s in snapshots
                ],
                key=lambda s: (
                    s["tax_head"],
                    s["accounting_period_id"] or "",
                    s["subject_ref"] or "",
                    compute_manifest_sha256(s["input_payload_json"]),
                ),
            )
            recomputed = compute_manifest_sha256(
                self._build_manifest_payload(
                    case_id=run.audit_case_id,
                    rule_set=rule_set,
                    rules=rules,
                    engine_name=run.engine_name,
                    engine_version=run.engine_version,
                    include_unverified_rules=run.include_unverified_rules,
                    snapshot_inputs=recomputed_entries,
                )
            )
            manifest_ok = recomputed == run.input_manifest_sha256
        # Ensure single-snapshot or sorted multi-snapshot matches deterministically:
        total_confirmed = quantize_ugx(sum((s.confirmed_exposure_ugx for s in snapshots), Decimal("0.00")))
        total_unverified = quantize_ugx(
            sum((s.unverified_scenario_exposure_ugx for s in snapshots), Decimal("0.00"))
        )

        return CalculationRunRead(
            id=run.id,
            audit_case_id=run.audit_case_id,
            rule_set_id=run.rule_set_id,
            rule_set_version_tag=rule_set.version_tag if rule_set else None,
            engine_name=run.engine_name,
            engine_version=run.engine_version,
            input_manifest_sha256=run.input_manifest_sha256,
            include_unverified_rules=run.include_unverified_rules,
            status=run.status,
            executed_at=run.executed_at,
            manifest_integrity_verified=manifest_ok,
            total_confirmed_exposure_ugx=total_confirmed,
            total_unverified_scenario_exposure_ugx=total_unverified,
            snapshots=[CalculationSnapshotRead.model_validate(s) for s in snapshots] if include_snapshots else [],
        )

    def list_runs_for_case(self, case_id: UUID) -> list[CalculationRunRead]:
        if not self.cases_repo.get_case(case_id):
            raise NotFoundError("AUDIT_CASE_NOT_FOUND", f"Audit case '{case_id}' not found.")
        runs = self.repo.list_runs_for_case(case_id)
        return [self._to_run_read(run, include_snapshots=True) for run in runs]

    def get_calculation_run(self, run_id: UUID) -> CalculationRunRead:
        run = self.repo.get_run(run_id)
        if not run:
            raise NotFoundError("CALCULATION_RUN_NOT_FOUND", f"Calculation run '{run_id}' not found.")
        return self._to_run_read(run, include_snapshots=True)
