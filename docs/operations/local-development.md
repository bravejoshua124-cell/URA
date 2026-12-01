# Local Development, Testing, and Backup Guide

This workstation runs locally on your computer (`127.0.0.1`) with PostgreSQL and a private local SHA-256 document vault. No cloud hosting, authentication provider, or external AI service is required.

## 1. Prerequisites

- Python 3.11+
- Node.js 20+ and npm
- PostgreSQL 15 or 16+ running on `127.0.0.1:5432`

## 2. Environment Configuration

Copy `.env.example` to `.env` and review the paths:

```bash
cp .env.example .env
```

Key variables:
- `DATABASE_URL`: PostgreSQL DSN for workstation usage (e.g. `postgresql+psycopg://postgres:postgres@127.0.0.1:5432/ura_audit_dev`)
- `TEST_DATABASE_URL`: Dedicated PostgreSQL DSN for automated Pytest runs (`ura_audit_test`)
- `URA_VAULT_ROOT`: Private folder where raw uploaded documents are stored by SHA-256 hash (`blobs/<2>/<sha256>.bin`)
- `BACKEND_HOST`: Must remain loopback (`127.0.0.1` or `localhost`)
- `BACKEND_PORT`: Backend port (default `8000`; set `8001` if port `8000` is occupied on your machine and set `VITE_API_PROXY_TARGET=http://127.0.0.1:8001`)
- `AI_EXTRACTION_MODE`: Keep `disabled` unless explicitly testing opt-in extraction later

## 3. PostgreSQL & Alembic Migrations

Create the development and test databases:

```sql
CREATE DATABASE ura_audit_dev;
CREATE DATABASE ura_audit_test;
```

Create a Python virtual environment and install backend dependencies:

```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
```

Apply the Phase 1 database schema via Alembic:

```bash
.venv/bin/alembic -c backend/alembic.ini upgrade head
```

Verify migration rollback/re-apply safety if needed:

```bash
.venv/bin/alembic -c backend/alembic.ini downgrade base
.venv/bin/alembic -c backend/alembic.ini upgrade head
```

## 4. Running the Workstation Locally

Start the FastAPI backend (bound strictly to `127.0.0.1`):

```bash
PYTHONPATH=backend .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port ${BACKEND_PORT:-8000}
```

In a second terminal, install Node dependencies and start the Vite frontend on port `3000`:

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000` in your browser. Vite proxies `/api/*` directly to `VITE_API_PROXY_TARGET`.

## 5. Verification Suites

Run the backend Pytest suite (migrations, vault security, provenance, overrides, rules, and calculation snapshots):

```bash
.venv/bin/pytest backend/tests -v
```

Run frontend typecheck and production build:

```bash
npm run lint
npm run build
```

Run end-to-end Playwright browser tests (requires PostgreSQL, FastAPI backend, and Vite dev server running):

```bash
npm run test:e2e
```

## 6. Local Backup and Recovery Design

Because audit evidence lives across two authoritative stores (**PostgreSQL** + **`URA_VAULT_ROOT`**), always back up both together before major migrations or case archiving:

1. **Database Logical Backup (PostgreSQL):**
   ```bash
   pg_dump --format=custom --no-owner --host=127.0.0.1 --username=postgres ura_audit_dev > ura_audit_dev_$(date +%Y%m%d).dump
   ```
2. **Private Document Vault Backup:**
   Archive the entire `URA_VAULT_ROOT` directory (`blobs/`, preserving read-only permissions and exact byte contents). Never edit or rename files inside `blobs/`.
3. **Restore Verification:**
   Restore PostgreSQL (`pg_restore`) and `URA_VAULT_ROOT` onto the target path, start the backend, and inspect `/api/ready` and `/api/documents/{id}` (each document detail view re-verifies on-disk SHA-256 checksums against PostgreSQL metadata).
