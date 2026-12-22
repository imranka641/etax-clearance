# 10. Installation and Configuration Guide

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Related Documents:** [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | [PRODUCTION_DEPLOYMENT.md](./PRODUCTION_DEPLOYMENT.md) | [MAINTENANCE_AND_TROUBLESHOOTING.md](./MAINTENANCE_AND_TROUBLESHOOTING.md)

---

## 10.1 Prerequisites

| Requirement | Verified Version / Notes |
|---|---|
| **Node.js** | Node.js `20.x` or `22.x` LTS (tested on `v22.x`; built-in `fetch` and `FormData` are required by `backend/tests/workflow.test.js`) |
| **npm** | npm `10.x+` (supports npm Workspaces configured in root `package.json`) |
| **PostgreSQL** *(optional for dev, recommended for production)* | PostgreSQL `14+` or `15+` with `psql` CLI |
| **Git** | Standard Git client |

---

## 10.2 Repository Structure & Dependency Installation

From the repository root (`etax-ethiopia/`):

```bash
# 1. Install workspace dependencies (installs root, backend, and frontend node_modules)
npm install
```

> **Note:** Root `package.json` defines `"workspaces": ["backend", "frontend"]`. If installing inside an isolated CI environment without workspace hoisting, run:
> ```bash
> npm install --workspace=backend
> npm install --workspace=frontend
> ```

### Root Workspace Scripts (`package.json`)

| Script | Command | Purpose |
|---|---|---|
| `npm run build` / `npm run build:frontend` | `npm run build --workspace=frontend` | Compiles React production bundle to `frontend/build/` (uses `DISABLE_ESLINT_PLUGIN=true react-scripts build`) |
| `npm start` | `node backend/server.js` | Starts unified Express server (API + static SPA serving on `PORT`, default `3000`) |
| `npm run dev` | `node backend/server.js` | Starts Express server directly; for backend hot-reload use `npm run dev --workspace=backend` (`nodemon`) |
| `npm run lint` | `node -e "console.log('Lint OK')"` | Placeholder root lint script |

---

## 10.3 Environment Variables Configuration

Copy the root template file to create `.env`:

```bash
cp .env.example .env
```

### Complete Environment Variable Reference (`.env.example` + Server Runtime)

| Variable | Declared in `.env.example` | Default | Required | Description |
|---|---|---|---|---|
| `PORT` | Yes | `3000` | No | Port on which Express listens (`0.0.0.0:PORT`) |
| `JWT_SECRET` | Yes | Ephemeral random 32-byte hex | **Yes (Prod)** | HMAC secret for signing/verifying 7-day JWT Bearer tokens (`backend/middleware/auth.js`). If omitted, a random secret is generated per process start, invalidating active tokens on restart. |
| `DATABASE_URL` | Yes | — | Conditional | Full PostgreSQL connection string (`postgres://<user>:<password>@<host>:5432/<dbname>`). Takes precedence over `DB_HOST`. |
| `DB_HOST` | Yes | — | Conditional | PostgreSQL host (used if `DATABASE_URL` is unset) |
| `DB_PORT` | Yes | `5432` | No | PostgreSQL TCP port |
| `DB_NAME` | Yes | `taxclearance` | No | PostgreSQL database name |
| `DB_USER` | Yes | `postgres` | No | PostgreSQL username |
| `DB_PASSWORD` | Yes | — | Conditional | PostgreSQL password |
| `DB_SSL` | No *(used in `database.js`)* | SSL enabled w/ `rejectUnauthorized: false` when `DATABASE_URL` is set | No | Set `DB_SSL=false` for local non-SSL `DATABASE_URL` connections |
| `FRONTEND_URL` | Yes | `http://localhost:3000` | No | Base URL embedded inside QR verification links on generated PDF certificates (`certificatePdfService.js`) |
| `REACT_APP_API_URL` | Yes | `/api` (frontend default) | No | Optional frontend Axios base URL (`frontend/src/services/api.js`); leave empty or `/api` for single-origin deployment |
| `SKIP_AUTO_BUILD` | No *(used in `server.js`)* | `undefined` | No | Set to `'true'` to prevent `server.js` from automatically spawning `npm run build --workspace=frontend` when `frontend/build/index.html` is missing |
| `SMTP_HOST` | No *(checked in `auth.js`)* | `undefined` | No | Checked by `/api/auth/forgot-password` to suppress returning `reset_token_preview` in JSON responses (full SMTP transport is not yet wired) |

> **Important Security Note:** Never commit `.env` to version control (`.gitignore` excludes `.env`, `node_modules/`, `uploads/`, and `frontend/build/`).

---

## 10.4 Persistence Modes & Database Setup

### Mode A: File-Backed JSON Store (Zero-Config / Development Default)
If neither `DATABASE_URL` nor `DB_HOST` is set—or if PostgreSQL is unreachable (`ECONNREFUSED`)—`backend/config/database.js` activates its stateful fallback adapter backed by:

- **Store Path:** `backend/data/etax-store.json` (auto-initialized on first request by `backend/services/store.js`)
- **Default Contents:** Reference regions, sample tax offices, tax types/brackets, payment methods, tax periods, and system settings. User and transaction collections start empty. Synthetic demo users and records are loaded only when `ETAX_DEMO_MODE=true`; do not enable this mode for production.
- **Note on v2 Workflow & Admin Routes:** In the current implementation, `routes/workflow.js` (`/api/v2/applications/*`) and `routes/v2Admin.js` (`/api/v2/*`) operate directly on `store.js` regardless of `DATABASE_URL`. See [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md).

### Mode B: PostgreSQL Database Initialization

```bash
# 1. Create database
createdb -U postgres taxclearance

# 2. Apply the 31-table core schema and 12 indexes
psql -U postgres -d taxclearance -f backend/migrations/001_complete_schema.sql

# 3. Seed roles, permissions, 14 Ethiopian regions, offices, tax brackets, and settings
psql -U postgres -d taxclearance -f backend/migrations/002_seed_ethiopia_data.sql
```

> **Legacy SQL Warning:** Do **not** execute `backend/scripts/create-tables.sql` against a `001_complete_schema.sql` database without review; it predates the unified schema. Legacy mock user data has been removed.

---

## 10.5 Building and Running Locally

### Option 1: Unified Single-Port Runtime (Recommended / Production-like)

```bash
# Build React SPA bundle into frontend/build/
npm run build

# Start Express server on http://localhost:3000 (serves /api/* and React SPA)
npm start
```

### Option 2: Separate Frontend Dev Server + Backend Server

```bash
# Terminal 1: Start Express API (auto-build skipped if frontend/build is absent)
SKIP_AUTO_BUILD=true PORT=5000 npm start

# Terminal 2: Start CRA dev server on port 3000 pointing to backend API
REACT_APP_API_URL=http://localhost:5000/api npm start --workspace=frontend
```

### Verifying Local Startup

```bash
curl http://localhost:3000/api/health
```

Expected response:
```json
{
  "status": "OK",
  "service": "Tax Clearance Backend",
  "time": "2026-11-23T...",
  "database": "Mock Active",
  "routes": {
    "taxpayer": "/api/taxpayer/*",
    "townTax": "/api/town-tax/*"
  }
}
```

### Demo Accounts for Local Testing
When seeded by `store.js` or `002_seed_ethiopia_data.sql`, the Login page (`/login`) includes an interactive demo credential switcher covering all 8 roles (`admin@tax.gov.et`, `federal@tax.gov.et`, `regional@tax.gov.et`, `officer@tax.gov.et`, `inspector@tax.gov.et`, `finance@tax.gov.et`, `approver@tax.gov.et`, `john.smith@email.com`). Default demo credentials should be changed or removed prior to any external deployment.
