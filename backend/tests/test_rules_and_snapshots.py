from decimal import Decimal
from unittest.mock import patch

from fastapi.testclient import TestClient
import pytest

from app.core.decimal_utils import quantize_ugx, to_decimal


def test_decimal_utils_prohibit_floats() -> None:
    assert quantize_ugx("125000.555") == Decimal("125000.56")
    with pytest.raises(TypeError):
        to_decimal(125.55)


def test_statutory_rules_freeze_and_snapshot_reproducibility(client: TestClient) -> None:
    tp = client.post(
        "/api/taxpayers",
        json={"tin": "1008889991", "legal_name": "Nile Manufacturing Ltd", "entity_type": "COMPANY"},
    ).json()
    case = client.post(
        "/api/cases",
        json={
            "taxpayer_id": tp["id"],
            "case_reference": "URA-2026-SNAP-01",
            "title": "Rule Versioning & Snapshot Check",
        },
    ).json()
    period = client.post(
        f"/api/cases/{case['id']}/periods",
        json={
            "period_code": "2024-03",
            "period_granularity": "MONTH",
            "start_date": "2024-03-01",
            "end_date": "2024-03-31",
        },
    ).json()

    # 1. Unverified illustrative rule set (clearly marked UNVERIFIED)
    unverified_set = client.post(
        "/api/rule-sets",
        json={
            "version_tag": "UG-ILLUSTRATIVE-UNVERIFIED-TEST",
            "description": "Illustrative unverified placeholder fixture for Phase 1 testing only",
        },
    ).json()
    unverified_rule = client.post(
        f"/api/rule-sets/{unverified_set['id']}/rules",
        json={
            "tax_head": "VAT",
            "rule_code": "VAT_PLACEHOLDER_RATE",
            "effective_from": "2023-07-01",
            "verification_status": "UNVERIFIED",
            "legal_citation": "UNVERIFIED PLACEHOLDER - DO NOT USE AS CONFIRMED TAX EXPOSURE",
            "parameters_json": {"rate": "0.180000"},
            "rounding_mode": "ROUND_HALF_UP",
        },
    )
    assert unverified_rule.status_code == 201

    # Unverified rule CANNOT produce confirmed_exposure_ugx > 0
    bad_confirmed = client.post(
        f"/api/cases/{case['id']}/calculation-runs",
        json={
            "rule_set_id": unverified_set["id"],
            "engine_name": "phase1_snapshot_check",
            "engine_version": "0.1.0",
            "include_unverified_rules": True,
            "snapshots": [
                {
                    "tax_head": "VAT",
                    "accounting_period_id": period["id"],
                    "input_payload_json": {"taxable_base": "1000000.00"},
                    "output_payload_json": {"computed_tax": "180000.00"},
                    "confirmed_exposure_ugx": "180000.00",
                    "unverified_scenario_exposure_ugx": "0.00",
                    "fact_classification": "ESTIMATED_INSUFFICIENT_EVIDENCE",
                }
            ],
        },
    )
    assert bad_confirmed.status_code == 422
    assert bad_confirmed.json()["error"]["code"] == "UNVERIFIED_RULE_CANNOT_PRODUCE_CONFIRMED_EXPOSURE"

    # Unverified scenario exposure requires include_unverified_rules=True
    disabled_scenario = client.post(
        f"/api/cases/{case['id']}/calculation-runs",
        json={
            "rule_set_id": unverified_set["id"],
            "engine_name": "phase1_snapshot_check",
            "engine_version": "0.1.0",
            "include_unverified_rules": False,
            "snapshots": [
                {
                    "tax_head": "VAT",
                    "accounting_period_id": period["id"],
                    "input_payload_json": {"taxable_base": "1000000.00"},
                    "output_payload_json": {"scenario_tax": "180000.00"},
                    "confirmed_exposure_ugx": "0.00",
                    "unverified_scenario_exposure_ugx": "180000.00",
                    "fact_classification": "ANALYTICAL_PROJECTION",
                }
            ],
        },
    )
    assert disabled_scenario.status_code == 422

    # Raw JSON float in input_payload_json is rejected
    float_rejected = client.post(
        f"/api/cases/{case['id']}/calculation-runs",
        json={
            "rule_set_id": unverified_set["id"],
            "engine_name": "phase1_snapshot_check",
            "engine_version": "0.1.0",
            "include_unverified_rules": True,
            "snapshots": [
                {
                    "tax_head": "VAT",
                    "input_payload_json": {"taxable_base": 1000.25},
                    "output_payload_json": {"scenario_tax": "180.05"},
                    "confirmed_exposure_ugx": "0.00",
                    "unverified_scenario_exposure_ugx": "180.05",
                    "fact_classification": "ANALYTICAL_PROJECTION",
                }
            ],
        },
    )
    assert float_rejected.status_code == 422

    # Valid unverified scenario run succeeds and freezes the rule set
    run1_resp = client.post(
        f"/api/cases/{case['id']}/calculation-runs",
        json={
            "rule_set_id": unverified_set["id"],
            "engine_name": "phase1_snapshot_check",
            "engine_version": "0.1.0",
            "include_unverified_rules": True,
            "snapshots": [
                {
                    "tax_head": "VAT",
                    "accounting_period_id": period["id"],
                    "subject_ref": "VAT-MAR-2024",
                    "input_payload_json": {"taxable_base": "1000000.00"},
                    "output_payload_json": {"scenario_tax": "180000.00"},
                    "confirmed_exposure_ugx": "0.00",
                    "unverified_scenario_exposure_ugx": "180000.00",
                    "fact_classification": "ANALYTICAL_PROJECTION",
                }
            ],
        },
    )
    assert run1_resp.status_code == 201, run1_resp.text
    run1 = run1_resp.json()
    assert run1["manifest_integrity_verified"] is True
    assert run1["total_confirmed_exposure_ugx"] == "0.00"
    assert run1["total_unverified_scenario_exposure_ugx"] == "180000.00"

    # Identical inputs produce identical deterministic manifest SHA-256
    run2_resp = client.post(
        f"/api/cases/{case['id']}/calculation-runs",
        json={
            "rule_set_id": unverified_set["id"],
            "engine_name": "phase1_snapshot_check",
            "engine_version": "0.1.0",
            "include_unverified_rules": True,
            "snapshots": [
                {
                    "tax_head": "VAT",
                    "accounting_period_id": period["id"],
                    "subject_ref": "VAT-MAR-2024",
                    "input_payload_json": {"taxable_base": "1000000.00"},
                    "output_payload_json": {"scenario_tax": "180000.00"},
                    "confirmed_exposure_ugx": "0.00",
                    "unverified_scenario_exposure_ugx": "180000.00",
                    "fact_classification": "ANALYTICAL_PROJECTION",
                }
            ],
        },
    )
    assert run2_resp.status_code == 201
    assert run2_resp.json()["input_manifest_sha256"] == run1["input_manifest_sha256"]

    # Frozen rule set cannot be modified after use in a calculation run
    rule_id = unverified_rule.json()["id"]
    mutate_frozen = client.patch(
        f"/api/rules/{rule_id}",
        json={"legal_citation": "Attempted mutation after calculation"},
    )
    assert mutate_frozen.status_code == 409
    assert mutate_frozen.json()["error"]["code"] == "STATUTORY_RULE_SET_FROZEN"

    add_to_frozen = client.post(
        f"/api/rule-sets/{unverified_set['id']}/rules",
        json={
            "tax_head": "WHT",
            "rule_code": "WHT_EXTRA",
            "effective_from": "2024-01-01",
            "verification_status": "UNVERIFIED",
            "legal_citation": "Attempted insert on frozen rule set",
            "parameters_json": {"rate": "0.060000"},
        },
    )
    assert add_to_frozen.status_code == 409

    # Transaction rollback check when persistence fails mid-run
    run_count_before = len(client.get(f"/api/cases/{case['id']}/calculation-runs").json())
    with patch("sqlalchemy.orm.Session.commit", side_effect=RuntimeError("Simulated run commit failure")):
        with pytest.raises(RuntimeError):
            client.post(
                f"/api/cases/{case['id']}/calculation-runs",
                json={
                    "rule_set_id": unverified_set["id"],
                    "engine_name": "phase1_snapshot_check",
                    "engine_version": "0.1.0",
                    "include_unverified_rules": True,
                    "snapshots": [
                        {
                            "tax_head": "VAT",
                            "input_payload_json": {"taxable_base": "500.00"},
                            "output_payload_json": {"scenario_tax": "90.00"},
                            "confirmed_exposure_ugx": "0.00",
                            "unverified_scenario_exposure_ugx": "90.00",
                            "fact_classification": "ANALYTICAL_PROJECTION",
                        }
                    ],
                },
            )
    run_count_after = len(client.get(f"/api/cases/{case['id']}/calculation-runs").json())
    assert run_count_after == run_count_before
