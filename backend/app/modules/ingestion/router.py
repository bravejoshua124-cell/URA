from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.ingestion.schemas import (
    DocumentCategory,
    DocumentDetailRead,
    DocumentUploadResult,
    ExtractedFieldRead,
    ManualOverrideCreate,
    ManualOverrideRead,
    ProvenanceFieldCreate,
    SourceDocumentRead,
)
from app.modules.ingestion.service import IngestionService

router = APIRouter(prefix="/api", tags=["ingestion"])


@router.post("/cases/{case_id}/documents", response_model=DocumentUploadResult, status_code=status.HTTP_201_CREATED)
def upload_case_document(
    case_id: UUID,
    file: UploadFile = File(...),
    document_category: DocumentCategory = Form(default="UNCLASSIFIED"),
    source_origin_note: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> DocumentUploadResult:
    return IngestionService(db).upload_document(
        case_id=case_id,
        filename=file.filename or "document.bin",
        mime_type=file.content_type or "application/octet-stream",
        stream=file.file,
        document_category=document_category,
        source_origin_note=source_origin_note,
    )


@router.get("/cases/{case_id}/documents", response_model=list[SourceDocumentRead])
def list_case_documents(case_id: UUID, db: Session = Depends(get_db)) -> list[SourceDocumentRead]:
    return IngestionService(db).list_documents(case_id=case_id)


@router.get("/documents", response_model=list[SourceDocumentRead])
def list_all_documents(
    case_id: UUID | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[SourceDocumentRead]:
    return IngestionService(db).list_documents(case_id=case_id)


@router.get("/documents/{document_id}", response_model=DocumentDetailRead)
def get_document_detail(document_id: UUID, db: Session = Depends(get_db)) -> DocumentDetailRead:
    return IngestionService(db).get_document_detail(document_id)


@router.get("/documents/{document_id}/download")
def download_document(document_id: UUID, db: Session = Depends(get_db)) -> FileResponse:
    doc, blob_path, safe_name = IngestionService(db).resolve_document_for_download(document_id)
    return FileResponse(
        path=blob_path,
        media_type="application/octet-stream",
        filename=safe_name,
        headers={
            "X-Content-Type-Options": "nosniff",
            "X-Document-SHA256": doc.sha256_hash,
        },
    )


@router.post(
    "/documents/{document_id}/provenance-records",
    response_model=ExtractedFieldRead,
    status_code=status.HTTP_201_CREATED,
)
def record_provenance_field(
    document_id: UUID,
    payload: ProvenanceFieldCreate,
    db: Session = Depends(get_db),
) -> ExtractedFieldRead:
    return IngestionService(db).record_provenance_field(document_id, payload)


@router.post(
    "/extracted-fields/{field_id}/overrides",
    response_model=ManualOverrideRead,
    status_code=status.HTTP_201_CREATED,
)
def create_manual_override(
    field_id: UUID,
    payload: ManualOverrideCreate,
    db: Session = Depends(get_db),
) -> ManualOverrideRead:
    return IngestionService(db).create_manual_override(field_id, payload)
