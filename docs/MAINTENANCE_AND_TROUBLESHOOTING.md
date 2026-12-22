# 14. Maintenance and Troubleshooting Guide

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Related Documents:** [INSTALLATION_AND_CONFIGURATION.md](./INSTALLATION_AND_CONFIGURATION.md) | [PRODUCTION_DEPLOYMENT.md](./PRODUCTION_DEPLOYMENT.md) | [DATABASE_DESIGN.md](./DATABASE_DESIGN.md)

---

## 14.1 Routine Operational Tasks

### 14.1.1 Health & Readiness Verification
Poll `GET /api/health` to verify backend availability and active database mode:
```bash
curl -s http://localhost:3000/api/health
```
- `"database": "Configured"` indicates `DATABASE_URL` or `DB_HOST` is present in environment variables (note: fallback still engages automatically per query if `ECONNREFUSED` occurs).
- `"database": "Mock Active"` indicates the JSON store (`backend/data/etax-store.json`) is the active adapter.

### 14.1.2 Backing Up & Restoring Application Data

#### File-Backed Store (`backend/data/etax-store.json`)
Currently, all `/api/v2/*` workflow, certificate, notification, setting, and audit records reside in `backend/data/etax-store.json`:
```bash
# Create timestamped backup
cp backend/data/etax-store.json "backups/etax-store-$(date +%Y%m%d-%H%M%S).json"

# Reset store to clean seeded baseline (dev/staging only!)
rm -f backend/data/etax-store.json
# Next server request re-seeds clean baseline data automatically via store.js
```

#### PostgreSQL Safe Backup & Restore
```bash
# Logical backup (custom compressed format)
pg_dump -U postgres -d taxclearance -Fc -f "backups/taxclearance-$(date +%Y%m%d).dump"

# Safe restore into fresh database
createdb -U postgres taxclearance_restored
pg_restore -U postgres -d taxclearance_restored --no-owner --no-privileges backups/taxclearance-YYYYMMDD.dump
```

#### Uploaded Document Directories (`uploads/`)
Back up `uploads/` alongside the database/store so document download links in `application_documents` and `tax_payments` remain valid:
```bash
tar -czf "backups/uploads-$(date +%Y%m%d).tar.gz" uploads/
```

---

## 14.2 Common Issues & Troubleshooting

### Issue 1: Browser displays `"Preparing Application Bundle..."` or `ENOENT: frontend/build/index.html`
- **Cause:** `frontend/build/index.html` was not compiled before starting `backend/server.js`, and `server.js` triggered its background `ensureFrontendBuilt()` auto-build (or failed if `frontend/node_modules` wasn't installed).
- **Resolution:**
  1. Ensure workspace dependencies are installed: `npm install`
  2. Run a manual build and check for errors: `npm run build`
  3. Restart the server: `npm start`

### Issue 2: Tax Office dropdown shows only `"Regional Headquarters Office"` on `/tcc/apply`
- **Cause:** Known field mismatch in `frontend/src/components/pages/NewApplicationPage.js` line 55, which reads `res.data.tax_offices` instead of `res.data.offices` returned by `GET /api/locations/tax-offices/:regionId`.
- **Workaround / Fix:** Applications still submit cleanly using the regional fallback; fix requires changing `res.data.tax_offices` to `res.data.offices || res.data.tax_offices || []` in a code release. See [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md).

### Issue 3: Users logged out unexpectedly after server restart
- **Cause:** `JWT_SECRET` environment variable is not set, causing `backend/middleware/auth.js` to generate a fresh random `RUNTIME_FALLBACK_SECRET` on every boot.
- **Resolution:** Set a persistent `JWT_SECRET` in `.env` or hosting secret manager and restart the server.

### Issue 4: `403 Forbidden` when Regional Admin or Officer accesses an application
- **Cause:** Strict RBAC & jurisdiction checks in `backend/middleware/rbac.js` (`canAccessApplication`) deny access if `user.region_id !== app.region_id` or `user.tax_office_id !== app.tax_office_id`.
- **Resolution:** Check the user's assigned `region_id` and `tax_office_id` in `/users-roles` (as `super_admin` or `regional_admin`) and verify `application.region_id` / `application.tax_office_id` match.

### Issue 5: Final Approval returns `400 Bad Request` (`Payment verification required` or `Assessment must be CLEAR`)
- **Cause:** Workflow business rules prohibit approving an application unless:
  1. Assessment outcome is `CLEAR` (`outstanding_amount === 0`), AND
  2. If `requires_payment === true`, `payment_status === 'VERIFIED'` (verified by `finance_officer`).
- **Resolution:** Complete the Tax Assessment (`tax_officer`/`tax_inspector`) and Finance Payment Verification (`finance_officer`) stages first.

### Issue 6: Amharic PDF certificate shows English body & Latin transliteration instead of Ge'ez script
- **Cause:** `backend/services/certificatePdfService.js` currently uses built-in `Helvetica` / `Helvetica-Bold` PDF fonts (which lack Ethiopic Unicode glyphs) and outputs a transliterated header (`Ye-Gibir Nitsuhnet Misikir Wereket`) when `lang=am`.
- **Resolution:** Expected behavior in current release; full Ethiopic rendering requires registering `NotoSansEthiopic-Regular.ttf` / `Bold.ttf` into `PDFDocument` (`doc.registerFont`).

### Issue 7: Legacy endpoints (`/api/admin/*`, `/api/town-admin/*`, `/api/stamp/*`) return empty data or SQL errors
- **Cause:** Many legacy routes query PostgreSQL tables not present in `001_complete_schema.sql` (such as `admin_stamps`, `taxpayer_messages`, `tax_reduction_requests`, `tax_predictions`) and are not handled by the `database.js` fallback adapter.
- **Resolution:** Use the unified `/api/v2/*` routes and redesigned UI pages documented in [API_DOCUMENTATION.md](./API_DOCUMENTATION.md).

### Issue 8: `npm run build` succeeds even when ESLint warnings exist
- **Cause:** `frontend/package.json` sets `"build": "DISABLE_ESLINT_PLUGIN=true react-scripts build"`.
- **Resolution:** Run `npx --workspace=frontend eslint src` separately during code reviews to inspect lint warnings.

### Issue 9: HTTP `429 Too Many Requests` during automated testing
- **Cause:** `authLimiter` (40 req/min) or `publicLimiter` (90 req/min) triggered from the same IP.
- **Resolution:** Wait 60 seconds for the in-memory sliding window to expire, or restart the server in local development.
