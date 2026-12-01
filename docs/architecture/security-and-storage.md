# Security, Local Deployment, Storage, Backup & Recovery

**Deployment Profile:** Single-user, local-first workstation on Windows (`D:\Documents\APP\URA`) or Linux/macOS localhost
**Authentication Posture:** Zero login / zero user accounts (single local operator, physical workstation security model)

---

## 1. Local Deployment & Service Binding

All runtime services run locally and **must bind exclusively to loopback (`127.0.0.1` / `localhost`)** so no taxpayer records are exposed on local area networks or public interfaces:

| Component | Default Bind Address | Purpose |
|---|---|---|
| React + Vite UI (Dev / Built Static) | `127.0.0.1:5173` (dev) or served via FastAPI `127.0.0.1:8000` (prod local) | Single-user investigation workstation |
| Python FastAPI Backend | `127.0.0.1:8000` | Modular monolith REST API & deterministic engines |
| PostgreSQL 16+ | `127.0.0.1:5432` | Relational audit store (`scram-sha-256` local DSN in `.env`) |
| Private Document Vault | Local NTFS / POSIX directory (`URA_VAULT_ROOT`, e.g., `D:\URA_Audit_Vault`) | Content-addressed immutable taxpayer files & working papers |

### 1.1 Explicit Non-Goals
- No cloud hosting requirement, no Firebase/Supabase dependency, no Docker Swarm/Kubernetes.
- No login page, user session tables, password resets, or multi-user RBAC middleware.
- CORS restricted strictly to `http://127.0.0.1:5173` and `http://localhost:5173`.

---

## 2. Private Local Document Storage Architecture

### 2.1 Directory Layout
```text
<URA_VAULT_ROOT>/
├─ blobs/
│  └─ <sha256[0:2]>/
│     └─ <sha256>.bin              # Immutable original file bytes (read-only chmod 0444 where OS supports)
├─ derived/
│  └─ <case_id>/
│     └─ <source_doc_id>/
│        ├─ page_images/           # Rendered PDF thumbnails for click-to-locate preview
│        └─ ocr_text.json          # Deterministic local text/coordinate cache
├─ exports/
│  └─ <case_id>/
│     └─ WP_<timestamp>_<hash>.xlsx|pdf
└─ backups/                        # Managed snapshot archives (mirrors to secondary drive recommended)
```

### 2.2 Storage Integrity Rules
1. **Content-Addressed Deduplication:** Every uploaded file is streamed while computing its SHA-256 digest before storage. Re-uploading an identical file inside the same audit case returns the existing `source_document` record rather than duplicating evidence.
2. **Path Traversal Prevention:** Filenames from uploads are stored purely as metadata (`original_filename`); disk writes use exclusively validated UUIDs/SHA-256 hex paths via `Path.resolve().is_relative_to(VAULT_ROOT)`.
3. **Upload Limits & MIME Verification:** Magic-byte validation (`python-magic` / header inspection) verifies `.xlsx`, `.xls`, `.csv`, `.pdf`, `.json`, `.xml` against declared MIME types before parser dispatch; macro-enabled spreadsheets (`.xlsm`) execute zero macros (parsed via `openpyxl(..., data_only=True)`).

---

## 3. External AI Guardrails (Default-Off Privacy Boundary)

Because taxpayer returns, payroll schedules, and bank/EFRIS invoices are sensitive statutory records:

1. **Default Policy (`AI_EXTRACTION_MODE=disabled`):** Zero taxpayer document bytes, TINs, names, or financial amounts ever leave `localhost`. All standard extraction uses deterministic local parsers (`openpyxl`, `csv`, `pdfplumber`, `pypdf`) and optional local OCR (`tesseract` / `pymupdf`).
2. **Optional Local AI Assist (`AI_EXTRACTION_MODE=local_ollama`):** Connects solely to `http://127.0.0.1:11434` for unstructured PDF layout/label assistance.
3. **Explicit Opt-In External AI (`AI_EXTRACTION_MODE=external_opt_in`):** Disabled unless explicitly toggled per-document in the UI with a visible warning banner and environment key configured. Even when enabled:
   - Only **unstructured extraction suggestions** (with `extraction_method = 'AI_STRUCTURED_ASSIST'`) are returned.
   - AI output **never** bypasses `VALIDATION` or executes tax/exposure arithmetic.
   - Every AI-suggested field requires explicit provenance coordinates and remains visually flagged until confirmed.

---

## 4. Backup & Disaster Recovery Design

### 4.1 Backup Strategy (3-2-1 Local-First Playbook)
A single local CLI/API utility (`ura-backup`) creates synchronized, restorable point-in-time bundles containing **both** PostgreSQL state and the Document Vault (backing up only the database leaves `vault_relative_path` pointers dangling).

1. **Consistent Snapshot Bundle (`<backup_target>/ura_backup_YYYYMMDD_HHMMSS/`):**
   - `db.dump`: `pg_dump --format=custom --no-owner --no-acl` of the PostgreSQL database.
   - `vault_blobs/`: Incremental/checksum-verified mirror of `<URA_VAULT_ROOT>/blobs/` and `exports/`.
   - `manifest.json`: Timestamp, PostgreSQL schema/Alembic revision ID, SHA-256 checksums of `db.dump` and every blob, and counts of `audit_cases` and `source_documents`.
2. **Recommended Cadence:**
   - **Pre-Migration / Pre-Bulk-Import:** Automatic pre-flight DB dump before running any Alembic migration.
   - **Daily / End-of-Session:** One-click "Create Local Backup Bundle" targeting an external encrypted drive or secondary local folder (`D:\Backups\URA` / BitLocker-protected volume).
   - **Retention Policy:** Keep last 7 daily bundles, 4 weekly bundles, and 12 monthly bundles.

### 4.2 Recovery Verification & Restore Procedure
1. **Integrity Verification (`ura-restore --verify <bundle_dir>`):** Validates `manifest.json` SHA-256 hashes against `db.dump` and all vault blobs without touching live data.
2. **Full Restore (`ura-restore --bundle <bundle_dir>`):**
   - Stops local FastAPI backend.
   - Restores PostgreSQL into a clean target DB (`pg_restore --clean --if-exists`).
   - Restores missing/corrupted vault blobs using SHA-256 verification.
   - Runs a startup cross-check verifying 100% of `source_documents.vault_relative_path` rows resolve to matching SHA-256 files on disk.
3. **Windows Workstation Hardening Notes:**
   - Recommend storing `D:\URA_Audit_Vault` and backup destinations on a BitLocker-encrypted NTFS drive.
   - Exclude raw password strings from Git; `.env` remains gitignored with `.env.example` documenting `DATABASE_URL`, `URA_VAULT_ROOT`, and `AI_EXTRACTION_MODE=disabled`.
