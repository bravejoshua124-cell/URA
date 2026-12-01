import logging
import time
import uuid

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import check_database_ready, get_db
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging, request_id_ctx
from app.modules.cases.models import AuditCase, Taxpayer
from app.modules.cases.router import router as cases_router
from app.modules.ingestion.models import SourceDocument
from app.modules.ingestion.router import router as ingestion_router
from app.modules.rules_registry.models import StatutoryRuleSet
from app.modules.rules_registry.router import router as rules_router
from app.modules.snapshots.models import CalculationRun
from app.modules.snapshots.router import router as snapshots_router
from app.modules.vault.router import router as vault_router
from app.modules.vault.storage import LocalVaultStorage

logger = logging.getLogger("ura.api")


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Single-user local-first tax audit and investigation workstation API.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID"],
    )

    @app.middleware("http")
    async def request_context_middleware(request: Request, call_next):
        req_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
        token = request_id_ctx.set(req_id)
        started = time.perf_counter()
        try:
            response = await call_next(request)
            elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
            response.headers["X-Request-ID"] = req_id
            logger.info(
                "%s %s -> %s (%.2fms)",
                request.method,
                request.url.path,
                response.status_code,
                elapsed_ms,
                extra={"extra_data": {"method": request.method, "path": request.url.path, "status": response.status_code}},
            )
            return response
        finally:
            request_id_ctx.reset(token)

    register_exception_handlers(app)

    @app.get("/api/health", tags=["system"])
    def health() -> dict:
        current = get_settings()
        return {
            "status": "ok",
            "service": current.app_name,
            "version": current.app_version,
            "environment": current.app_env,
        }

    @app.get("/api/ready", tags=["system"])
    def readiness(db: Session = Depends(get_db)) -> JSONResponse:
        current = get_settings()
        try:
            db_status = check_database_ready(db)
            vault = LocalVaultStorage(current.ura_vault_root, current.max_upload_bytes)
            vault_stats = vault.inspect_stats()
            return JSONResponse(
                status_code=200,
                content={
                    "status": "ready",
                    "database": db_status,
                    "vault": vault_stats,
                },
            )
        except Exception as exc:
            logger.error("Readiness check failed: %s", exc)
            return JSONResponse(
                status_code=503,
                content={
                    "status": "degraded",
                    "error": str(exc),
                },
            )

    @app.get("/api/system/status", tags=["system"])
    def system_status(db: Session = Depends(get_db)) -> dict:
        current = get_settings()
        db_info = check_database_ready(db)
        vault = LocalVaultStorage(current.ura_vault_root, current.max_upload_bytes)
        vault_stats = vault.inspect_stats()

        counts = {
            "taxpayers": db.scalar(select(func.count(Taxpayer.id))) or 0,
            "audit_cases": db.scalar(select(func.count(AuditCase.id))) or 0,
            "source_documents": db.scalar(select(func.count(SourceDocument.id))) or 0,
            "rule_sets": db.scalar(select(func.count(StatutoryRuleSet.id))) or 0,
            "calculation_runs": db.scalar(select(func.count(CalculationRun.id))) or 0,
        }

        return {
            "service": current.app_name,
            "version": current.app_version,
            "environment": current.app_env,
            "auth_mode": "SINGLE_USER_LOCAL_ONLY",
            "bind_host": current.backend_host,
            "bind_port": current.backend_port,
            "ai_extraction_mode": current.ai_extraction_mode,
            "static_serving_enabled": False,
            "database": db_info,
            "vault": vault_stats,
            "counts": counts,
        }

    app.include_router(vault_router)
    app.include_router(cases_router)
    app.include_router(ingestion_router)
    app.include_router(rules_router)
    app.include_router(snapshots_router)

    return app


app = create_app()
