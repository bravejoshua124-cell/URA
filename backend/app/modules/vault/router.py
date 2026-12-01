from fastapi import APIRouter

from app.core.config import get_settings
from app.modules.vault.storage import LocalVaultStorage

router = APIRouter(prefix="/api/vault", tags=["vault"])


@router.get("/status")
def get_vault_status() -> dict:
    settings = get_settings()
    vault = LocalVaultStorage(settings.ura_vault_root, settings.max_upload_bytes)
    stats = vault.inspect_stats()
    return {
        **stats,
        "static_serving_enabled": False,
        "ai_extraction_mode": settings.ai_extraction_mode,
    }
