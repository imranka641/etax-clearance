# 11. Production Deployment Guide

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Related Documents:** [INSTALLATION_AND_CONFIGURATION.md](./INSTALLATION_AND_CONFIGURATION.md) | [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md) | [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md)

---

## 11.1 Deployment Architecture Overview

`etax-ethiopia` is structured for **single-origin deployment**:
1. `npm run build` compiles the React 19 frontend (`frontend/src`) into static assets in `frontend/build/`.
2. `node backend/server.js` (`npm start`) starts an Express 5 HTTP server on `0.0.0.0:${PORT:-3000}` that:
   - Handles all `/api/*` endpoints
   - Serves uploaded files from `/uploads`
   - Serves static assets from `frontend/build/` and falls back non-API paths to `frontend/build/index.html` for client-side React Router navigation.

Because frontend and API share one origin, no cross-origin reverse proxy rewrite is required when deployed behind a single TLS load balancer.

---

## 11.2 Pre-Production Readiness Notice

> **CRITICAL HANDOVER NOTICE:** Before exposing this platform to live taxpayer data or public traffic, the acquiring engineering team **must** address the architectural items detailed in [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md):
> 1. **Dual-Persistence Migration:** Currently, `/api/v2/applications/*` and `/api/v2/*` read/write `backend/data/etax-store.json` (`store.js`) rather than PostgreSQL `pool`. Until migrated to PostgreSQL, you **must** treat `backend/data/` as stateful persistent storage (single-instance deployment only; horizontal multi-replica scaling will cause split-brain JSON writes).
> 2. **Remove / Reset Demo Credentials:** Both `store.js` and `002_seed_ethiopia_data.sql` seed demo accounts with a known default password, and `frontend/src/components/auth/Login.js` renders a demo account quick-login panel.
> 3. **Set Strong `JWT_SECRET`:** Without `JWT_SECRET`, `auth.js` generates a random secret per process restart, logging out all users on every restart.
> 4. **Restrict CORS & Debug Endpoints:** `backend/server.js` currently calls `app.use(cors())` (open wildcard) and exposes `GET /api/routes` without authentication.

---

## 11.3 Build & Packaging Steps

```bash
# 1. Install dependencies reproducibly
npm ci || npm install

# 2. Build production React bundle
npm run build
# Verify output exists:
ls -la frontend/build/index.html

# 3. Run automated workflow & RBAC regression tests
node backend/tests/workflow.test.js
```

> **Note on `backend/server.js` Auto-Build Guard:** If `frontend/build/index.html` does not exist at runtime, `server.js` spawns `npm run build --workspace=frontend` asynchronously and serves a 3-second auto-refresh page until compilation finishes. In immutable production containers (Docker, Cloud Run, Heroku), always pre-build during image creation and set `SKIP_AUTO_BUILD=true` at runtime.

---

## 11.4 PostgreSQL Provisioning & Safe Schema Setup

For production PostgreSQL (`14+` or managed Cloud SQL / RDS):

1. Provision a PostgreSQL instance with TLS enabled and automated daily backups.
2. Create an application database and dedicated non-superuser role with least-privilege permissions (`SELECT`, `INSERT`, `UPDATE`, `DELETE` on application tables).
3. Run the unified DDL and baseline reference seed:
   ```bash
   psql "$DATABASE_URL" -f backend/migrations/001_complete_schema.sql
   psql "$DATABASE_URL" -f backend/migrations/002_seed_ethiopia_data.sql
   ```
4. Immediately change or remove the seeded demo user credentials in `users` via parameterized `UPDATE`/`DELETE` SQL before opening external access.
5. Configure `DATABASE_URL` (with SSL) and `DB_SSL=true` in the runtime environment.

---

## 11.5 Process Supervision & Reverse Proxy

### 11.5.1 `Procfile` / PaaS
- `backend/Procfile` defines: `web: node server.js`
- When deploying from the monorepo root, use root `package.json` `"start": "node backend/server.js"` and `"build": "npm run build --workspace=frontend"`.

### 11.5.2 PM2 Example (Linux VM)
```bash
# Ensure persistent volume/directories exist for uploads and store.json
mkdir -p /var/lib/etax/uploads /app/etax-ethiopia/backend/data

PORT=3000 \
NODE_ENV=production \
SKIP_AUTO_BUILD=true \
JWT_SECRET="<64-char-random-hex>" \
FRONTEND_URL="https://etax.example.gov.et" \
pm2 start backend/server.js --name etax-ethiopia --instances 1
```
*(Keep `--instances 1` until `store.js` JSON persistence is fully replaced by PostgreSQL.)*

### 11.5.3 Nginx TLS Reverse Proxy Template
```nginx
server {
    listen 443 ssl http2;
    server_name etax.example.gov.et;

    # TLS certificates managed via Certbot / government PKI
    ssl_certificate     /etc/letsencrypt/live/etax.example.gov.et/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/etax.example.gov.et/privkey.pem;

    client_max_body_size 15M; # Accommodate multi-file 5MB uploads

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 11.6 Persistent Storage Requirements

Mount persistent disk volumes (or migrate to object storage such as S3/GCS) for:

| Directory / File | Contents | Backup Priority |
|---|---|---|
| `backend/data/etax-store.json` | All v2 workflow applications, assessments, payments, certificates, audit logs, users (until migrated to SQL) | **Critical** (continuous / hourly snapshots) |
| `uploads/ids/` | Taxpayer National ID uploads | **High** (PII—encrypt volume at rest) |
| `uploads/documents/` | Application supporting documents & resubmissions | **High** |
| `uploads/receipts/` | Payment receipts & bank transfer evidence | **High** |
| `uploads/stamps/`, `uploads/staff-stamps/`, `uploads/taxpayer-docs/`, `uploads/reduction-requests/` | Legacy upload directories auto-created on boot | Medium |

---

## 11.7 Production Pre-Flight Checklist

| Check | Status Required Before Go-Live |
|---|---|
| `JWT_SECRET` set to >= 256-bit random secret | Mandatory |
| `FRONTEND_URL` set to HTTPS public domain (for QR certificate URLs) | Mandatory |
| `SKIP_AUTO_BUILD=true` with pre-built `frontend/build/` verified | Recommended |
| Demo password accounts disabled/changed + `Login.js` demo panel removed | Mandatory |
| `GET /api/routes` removed or gated behind `super_admin` | Mandatory |
| `cors()` restricted to explicit allowed origins | Mandatory |
| `/uploads` static exposure replaced with authenticated download route (to protect IDs/receipts) | Mandatory (see [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md)) |
| Automated backups enabled for PostgreSQL, `backend/data/etax-store.json`, and `uploads/` | Mandatory |
| Health check polling configured on `GET /api/health` (`HTTP 200`, `status: "OK"`) | Recommended |
