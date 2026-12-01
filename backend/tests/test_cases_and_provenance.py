import hashlib

from fastapi.testclient import TestClient


def _create_taxpayer_and_case(client: TestClient) -> tuple[dict, dict]:
    tp_resp = client.post(
        "/api/taxpayers",
        json={
            "tin": "1001234567",
            "legal_name": "Kampala Trading Enterprises Ltd",
            "trading_name": "Kampala Trading",
            "tax_station": "Kampala Central",
            "entity_type": "COMPANY",
            "fiscal_year_end_month": 6,
        },
    )
    assert tp_resp.status_code == 201, tp_resp.text
    tp = tp_resp.json()

    case_resp = client.post(
        "/api/cases",
        json={
            "taxpayer_id": tp["id"],
            "case_reference": "URA-2026-001",
            "title": "Comprehensive VAT & CIT Audit FY2024",
            "period_start": "2023-07-01",
            "period_end": "2024-06-30",
            "status": "OPEN",
        },
    )
    assert case_resp.status_code == 201, case_resp.text
    return tp, case_resp.json()


def test_health_ready_and_system_status(client: TestClient) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    ready = client.get("/api/ready")
    assert ready.status_code == 200
    assert ready.json()["status"] == "ready"
    assert ready.json()["database"]["connected"] is True
    assert ready.json()["vault"]["writable"] is True

    sys_status = client.get("/api/system/status")
    assert sys_status.status_code == 200
    assert sys_status.json()["auth_mode"] == "SINGLE_USER_LOCAL_ONLY"
    assert sys_status.json()["ai_extraction_mode"] == "disabled"


def test_taxpayer_case_and_period_unknown_semantics(client: TestClient) -> None:
    tp, case = _create_taxpayer_and_case(client)

    # Duplicate TIN blocked cleanly
    dup_tp = client.post(
        "/api/taxpayers",
        json={"tin": tp["tin"], "legal_name": "Duplicate Co", "entity_type": "COMPANY"},
    )
    assert dup_tp.status_code == 409

    # UNKNOWN period must NOT accept invented start/end dates
    bad_unknown = client.post(
        f"/api/cases/{case['id']}/periods",
        json={
            "period_code": "UNKNOWN-01",
            "period_granularity": "UNKNOWN",
            "start_date": "2024-01-01",
            "end_date": "2024-01-31",
        },
    )
    assert bad_unknown.status_code == 422

    unknown_period = client.post(
        f"/api/cases/{case['id']}/periods",
        json={"period_code": "UNKNOWN", "period_granularity": "UNKNOWN"},
    )
    assert unknown_period.status_code == 201
    assert unknown_period.json()["start_date"] is None
    assert unknown_period.json()["end_date"] is None
    assert unknown_period.json()["is_synthetic"] is True

    valid_period = client.post(
        f"/api/cases/{case['id']}/periods",
        json={
            "period_code": "2024-01",
            "period_granularity": "MONTH",
            "start_date": "2024-01-01",
            "end_date": "2024-01-31",
            "fiscal_year_label": "FY2023/24",
        },
    )
    assert valid_period.status_code == 201

    periods = client.get(f"/api/cases/{case['id']}/periods")
    assert periods.status_code == 200
    assert len(periods.json()) == 2


def test_document_upload_duplicate_provenance_overrides_and_download(client: TestClient) -> None:
    _, case = _create_taxpayer_and_case(client)
    file_bytes = b"InvoiceNo,GrossAmount\nINV-001,1180000.00\n"
    expected_sha = hashlib.sha256(file_bytes).hexdigest()

    # Upload with malicious traversal filename in multipart header
    upload_1 = client.post(
        f"/api/cases/{case['id']}/documents",
        files={"file": ("../../evil\\..\\vat_return.csv", file_bytes, "text/csv")},
        data={"document_category": "WEBFORM_VAT", "source_origin_note": "Downloaded from URA portal"},
    )
    assert upload_1.status_code == 201, upload_1.text
    res1 = upload_1.json()
    assert res1["duplicate_detected"] is False
    doc = res1["document"]
    assert doc["sha256_hash"] == expected_sha
    assert doc["vault_relative_path"] == f"blobs/{expected_sha[:2]}/{expected_sha}.bin"
    assert doc["latest_job"]["ai_assist_used"] is False

    # Re-uploading identical bytes in same case flags duplicate and does not overwrite
    upload_2 = client.post(
        f"/api/cases/{case['id']}/documents",
        files={"file": ("vat_copy.csv", file_bytes, "text/csv")},
        data={"document_category": "WEBFORM_VAT"},
    )
    assert upload_2.status_code == 201
    assert upload_2.json()["duplicate_detected"] is True
    assert upload_2.json()["document"]["id"] == doc["id"]

    # Record extracted provenance field + validation issue
    prov = client.post(
        f"/api/documents/{doc['id']}/provenance-records",
        json={
            "locator_type": "CSV_ROW",
            "row_index": 2,
            "column_name": "GrossAmount",
            "raw_excerpt": "INV-001,1180000.00",
            "target_domain": "VAT_RETURN_LINES",
            "field_key": "gross_amount_ugx",
            "raw_string_value": "1180000.00",
            "parsed_decimal_value": "1180000.000000",
            "lineage_stage": "EXTRACTED",
            "extraction_method": "DETERMINISTIC_CELL",
            "validation_issue_code": "CHECK_TIN_FORMAT",
            "validation_severity": "INFO",
            "validation_message": "Verified line formatting.",
        },
    )
    assert prov.status_code == 201, prov.text
    field_id = prov.json()["id"]

    # Append-only manual overrides keep raw_string_value intact & maintain single active override
    ov1 = client.post(
        f"/api/extracted-fields/{field_id}/overrides",
        json={
            "override_reason": "Credit note adjustment verified on source annex",
            "new_value_text": "1000000.00",
            "new_decimal_value": "1000000.000000",
        },
    )
    assert ov1.status_code == 201

    ov2 = client.post(
        f"/api/extracted-fields/{field_id}/overrides",
        json={
            "override_reason": "Updated per signed tax computation",
            "new_value_text": "950000.00",
            "new_decimal_value": "950000.000000",
        },
    )
    assert ov2.status_code == 201

    detail = client.get(f"/api/documents/{doc['id']}")
    assert detail.status_code == 200
    detail_json = detail.json()
    assert detail_json["vault_integrity_ok"] is True
    target_field = [f for f in detail_json["extracted_fields"] if f["field_key"] == "gross_amount_ugx"][0]
    # Raw value NEVER overwritten!
    assert target_field["raw_string_value"] == "1180000.00"
    assert target_field["effective_value_text"] == "950000.00"
    assert target_field["active_override"]["id"] == ov2.json()["id"]
    assert target_field["location"]["row_index"] == 2
    assert len(detail_json["validation_issues"]) == 1

    # Controlled download preserves exact original bytes
    dl = client.get(f"/api/documents/{doc['id']}/download")
    assert dl.status_code == 200
    assert dl.content == file_bytes
    assert dl.headers["x-document-sha256"] == expected_sha
