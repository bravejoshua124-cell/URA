from collections.abc import Generator
import os
from pathlib import Path
import sys

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://postgres:postgres@127.0.0.1:5432/ura_audit_test",
)


@pytest.fixture(scope="session")
def alembic_cfg() -> Config:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
    return cfg


@pytest.fixture(scope="session", autouse=True)
def migrated_test_db(alembic_cfg: Config) -> Generator[None, None, None]:
    os.environ["DATABASE_URL"] = TEST_DATABASE_URL
    os.environ["APP_ENV"] = "test"
    os.environ["BACKEND_HOST"] = "127.0.0.1"

    from app.core.config import get_settings
    from app.core.database import reset_engine_cache

    get_settings.cache_clear()
    reset_engine_cache()

    command.downgrade(alembic_cfg, "base")
    command.upgrade(alembic_cfg, "head")
    yield
    reset_engine_cache()


@pytest.fixture()
def vault_dir(tmp_path: Path) -> Path:
    vault = tmp_path / "vault"
    vault.mkdir(parents=True, exist_ok=True)
    return vault


@pytest.fixture(autouse=True)
def clean_db_and_env(vault_dir: Path, monkeypatch: pytest.MonkeyPatch) -> Generator[None, None, None]:
    monkeypatch.setenv("DATABASE_URL", TEST_DATABASE_URL)
    monkeypatch.setenv("URA_VAULT_ROOT", str(vault_dir))
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("AI_EXTRACTION_MODE", "disabled")

    from app.core.config import get_settings
    from app.core.database import get_engine, reset_engine_cache

    get_settings.cache_clear()
    reset_engine_cache()

    engine = get_engine()
    with engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE TABLE "
                "calculation_snapshots, calculation_runs, "
                "manual_overrides, validation_issues, extracted_fields, "
                "document_locations, ingestion_jobs, source_documents, "
                "accounting_periods, audit_cases, taxpayers, "
                "statutory_rules, statutory_rule_sets "
                "RESTART IDENTITY CASCADE"
            )
        )

    yield
    get_settings.cache_clear()
    reset_engine_cache()


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    from app.main import create_app

    app = create_app()
    with TestClient(app) as test_client:
        yield test_client
