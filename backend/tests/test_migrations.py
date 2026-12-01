from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.core.database import get_engine

EXPECTED_PHASE1_TABLES = {
    "taxpayers",
    "audit_cases",
    "accounting_periods",
    "source_documents",
    "document_locations",
    "ingestion_jobs",
    "extracted_fields",
    "validation_issues",
    "manual_overrides",
    "statutory_rule_sets",
    "statutory_rules",
    "calculation_runs",
    "calculation_snapshots",
}


def test_alembic_roundtrip_and_schema_precision(alembic_cfg: Config) -> None:
    command.downgrade(alembic_cfg, "base")
    engine = get_engine()
    with engine.connect() as conn:
        tables_after_down = {
            row[0]
            for row in conn.execute(
                text("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")
            ).fetchall()
        }
    assert EXPECTED_PHASE1_TABLES.isdisjoint(tables_after_down)

    command.upgrade(alembic_cfg, "head")
    with engine.connect() as conn:
        tables_after_up = {
            row[0]
            for row in conn.execute(
                text("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")
            ).fetchall()
        }
        assert EXPECTED_PHASE1_TABLES.issubset(tables_after_up)

        numeric_cols = {
            (row[0], row[1]): (row[2], row[3])
            for row in conn.execute(
                text(
                    "SELECT table_name, column_name, numeric_precision, numeric_scale "
                    "FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND data_type = 'numeric'"
                )
            ).fetchall()
        }

        assert numeric_cols[("calculation_snapshots", "confirmed_exposure_ugx")] == (18, 2)
        assert numeric_cols[("calculation_snapshots", "unverified_scenario_exposure_ugx")] == (18, 2)
        assert numeric_cols[("extracted_fields", "parsed_decimal_value")] == (20, 6)
        assert numeric_cols[("manual_overrides", "new_decimal_value")] == (20, 6)
        assert numeric_cols[("extracted_fields", "extraction_confidence")] == (5, 4)

        fk_delete_rules = {
            row[0]: row[1]
            for row in conn.execute(
                text(
                    "SELECT rc.constraint_name, rc.delete_rule "
                    "FROM information_schema.referential_constraints rc "
                    "WHERE rc.constraint_schema = 'public'"
                )
            ).fetchall()
        }
        assert fk_delete_rules["fk_audit_cases_taxpayer_id_taxpayers"] == "RESTRICT"
        assert fk_delete_rules["fk_source_documents_audit_case_id_audit_cases"] == "RESTRICT"
        assert fk_delete_rules["fk_calculation_runs_rule_set_id_statutory_rule_sets"] == "RESTRICT"
        assert fk_delete_rules["fk_calculation_snapshots_calculation_run_id_calculation_runs"] == "RESTRICT"
