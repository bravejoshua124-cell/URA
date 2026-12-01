from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-driven workstation settings. Local-first defaults bind strictly to localhost."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "URA Tax Audit Intelligence Platform"
    app_version: str = "0.1.0-phase1"
    app_env: Literal["development", "production", "test"] = "development"

    backend_host: str = "127.0.0.1"
    backend_port: int = 8000

    database_url: str = Field(
        default="postgresql+psycopg://postgres:postgres@127.0.0.1:5432/ura_audit_dev",
        description="PostgreSQL SQLAlchemy DSN",
    )

    ura_vault_root: Path = Field(
        default_factory=lambda: Path.home() / ".ura-audit-vault",
        description="Private local content-addressed document vault root directory",
    )

    ai_extraction_mode: Literal["disabled", "local_ollama", "external_opt_in"] = "disabled"
    max_upload_bytes: int = 104_857_600  # 100 MiB

    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://127.0.0.1:3000",
            "http://localhost:3000",
            "http://127.0.0.1:5173",
            "http://localhost:5173",
        ]
    )

    log_level: str = "INFO"

    @field_validator("backend_host")
    @classmethod
    def enforce_loopback_host(cls, value: str) -> str:
        allowed = {"127.0.0.1", "localhost", "::1"}
        if value not in allowed:
            raise ValueError(
                f"Local-first security requires loopback binding ({sorted(allowed)}); got '{value}'."
            )
        return value

    @field_validator("ura_vault_root", mode="before")
    @classmethod
    def resolve_vault_root(cls, value: str | Path) -> Path:
        return Path(value).expanduser().resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
