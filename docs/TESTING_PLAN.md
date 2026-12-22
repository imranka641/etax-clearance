# 12. Testing and Quality Assurance Guide

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Related Documents:** [SRS.md](./SRS.md) | [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | [RBAC_MATRIX.md](./RBAC_MATRIX.md) | [WORKFLOW.md](./WORKFLOW.md)

---

## 12.1 Automated Testing Overview

| Suite | Location | Runner | Scope | Status |
|---|---|---|---|---|
| **End-to-End API, RBAC & Workflow Suite** | `backend/tests/workflow.test.js` | `node backend/tests/workflow.test.js` | Spawns live server (`PORT=3199`), tests health, 14 regions, all 8 actors, registration, reset, RBAC/scope blocks, full 9-stage TCC lifecycle, EN/AM PDF bytes, revocation, CSV export, audit logs, tax deadlines/calculator | **Implemented & Passing** |
| **Frontend CRA Jest Suite** | `frontend/src/App.test.js` | `npm test --workspace=frontend` | Default Create React App smoke test | **Legacy Placeholder** (not customized for full UI rendering) |
| **Legacy Backend Scripts** | `backend/test-town-admin-routes.js`, `backend/scripts/test-application.js` | Manual Node scripts | Legacy route checks against old localhost port `5000` / PostgreSQL | **Legacy / Outdated** |

---

## 12.2 Running the Automated Workflow & RBAC Suite

`backend/tests/workflow.test.js` executes cleanly without an external database by backing up `backend/data/etax-store.json` (if present), deleting it to seed a fresh clean dataset, spawning `node backend/server.js` on `PORT=3199` with `SKIP_AUTO_BUILD=true` and an ephemeral `JWT_SECRET`, running 6 test stages, and restoring the original store file in `finally`:

```bash
node backend/tests/workflow.test.js
```

### Verified Stages Inside `workflow.test.js`

1. **Stage 1 — Public & Geography Baseline:**
   - `GET /api/health` returns `200`
   - `GET /api/locations/regions` returns exactly `14` Ethiopian regions
   - `GET /api/public/verify-certificate/TCC-ETH-2026-000101` returns `valid: true`, masks TIN (`tin_masked` contains `*`), and omits `email` and `phone` (`undefined`)
2. **Stage 2 — 8-Actor Authentication & Bad Credentials:**
   - Logs in all 8 roles (`taxpayer`, `super_admin`, `federal_admin`, `regional_admin`, `tax_officer`, `tax_inspector`, `finance_officer`, `approval_officer`) and verifies JWT issuance (`200`)
   - Verifies wrong password returns `401`
3. **Stage 3 — Registration, Privilege Escalation Prevention, Password Reset & Profile:**
   - Registers a new taxpayer passing `role: 'super_admin'` and asserts server forces `user.role === 'taxpayer'` (`201`)
   - Exercises `/api/auth/forgot-password` -> `/api/auth/reset-password` -> login with updated password
   - Updates profile via `PUT /api/users/update-profile`
4. **Stage 4 — RBAC & Jurisdictional Isolation:**
   - Taxpayer requesting `GET /api/v2/users` -> `403`
   - Taxpayer requesting another taxpayer's application (`/api/v2/applications/4`) -> `403`
   - Addis Ababa Regional Admin requesting Oromia application (`/api/v2/applications/4`) -> `403`
5. **Stage 5 — Full 9-Stage TCC Workflow, PDF & Revocation:**
   - Submit (`SUBMITTED`, `payment_status = PENDING`) + duplicate purpose rejection (`400`)
   - Regional Admin assigns staff (`POST /assign`)
   - Tax Officer returns for correction (`CORRECTION_REQUIRED`) -> Taxpayer resubmits (`RESUBMITTED`) -> Tax Officer accepts (`ACCEPTED_FOR_ASSESSMENT`)
   - Tax Inspector records `CLEAR` assessment (`outstanding_amount: 0`)
   - Approval Officer attempting early approval prior to payment verification is rejected (`400`)
   - Taxpayer submits payment evidence -> asserts `payment_status === 'SUBMITTED'` (never auto-verified)
   - Tax Officer blocked from `/verify-payment` (`403`); Finance Officer blocked from `/decision` (`403`)
   - Finance Officer verifies payment -> `payment_status = VERIFIED`, `status = PENDING_APPROVAL`
   - Approval Officer approves -> `status = APPROVED`, certificate generated with `tcc_number`
   - Downloads PDF in both `lang=en` and `lang=am` and asserts `%PDF-` magic header
   - Public verification confirms `valid: true`; Super Admin revokes certificate -> public verification confirms `valid: false` and `status === 'REVOKED'`
6. **Stage 6 — Analytics, CSV Export, Audit Logs & Tax Utilities:**
   - `GET /api/v2/dashboard` returns updated `total_applications >= 6`
   - `GET /api/v2/reports/export` returns CSV containing `Application Number,Taxpayer,TIN`
   - `GET /api/v2/audit-logs` includes `REVOKE_CERTIFICATE`
   - `GET /api/tax/deadlines` and `POST /api/tax/calculate` succeed (`200`)

---

## 12.3 Build & Lint Verification

```bash
# 1. Production frontend build verification (must emit frontend/build/index.html)
npm run build

# 2. Workspace lint script
npm run lint

# 3. Direct ESLint check (Note: frontend build disables ESLint plugin; run manually to inspect warnings)
npx --workspace=frontend eslint src
```

---

## 12.4 Manual QA Test Matrix

| Test ID | Actor | Scenario | Expected Result |
|---|---|---|---|
| **QA-01** | Unauthenticated | Open `/`, toggle EN <-> አማርኛ and Light <-> Dark, navigate to `/verify-certificate` and enter `TCC-ETH-2026-000101` | Valid status rendered; TIN masked; zero PII displayed; theme/language persist across reload |
| **QA-02** | Taxpayer | Navigate to `/tcc/apply`, upload PDF/PNG under 5MB, submit | Redirects to `/applications/:id` with status `SUBMITTED`; verify notice if `Tax Office` dropdown only shows fallback option (see [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md)) |
| **QA-03** | Taxpayer | Attempt uploading `.exe` or file `> 5MB` | Multer rejects upload with validation error (`400`/`500` error message) |
| **QA-04** | Regional Admin | Open `/applications/:id`, assign Tax Officer, Inspector, Finance Officer, Approval Officer | Assignment saved; appears in History Timeline |
| **QA-05** | Tax Officer | Request correction (`CORRECTION_REQUIRED`) with comment | Taxpayer receives bilingual notification; can resubmit documents on `/applications/:id` |
| **QA-06** | Tax Inspector | Record `LIABILITY_FOUND` (`outstanding_amount: 15000`) | Application holds at `ASSESSED`; cannot proceed to final approval |
| **QA-07** | Finance Officer | Verify uploaded payment receipt on `/applications/:id` | Status transitions to `PENDING_APPROVAL` |
| **QA-08** | Approval Officer | Approve `PENDING_APPROVAL` application | Status becomes `APPROVED`; certificate appears in `/certificates` with working Download PDF (`EN`/`AM`) |
| **QA-09** | Super Admin | Filter `/audit-logs` by action, export `/reports` CSV | CSV downloads cleanly; audit trail displays actor, IP, resource, timestamp |
| **QA-10** | Any Staff | Search by application number or TIN in topbar global search | Dropdown returns scoped results; clicking navigates to detail/verification page |

---

## 12.5 Security Regression Checklist

- Confirm `POST /api/auth/register` ignores injected `role`, `is_super_admin`, or `permissions` keys.
- Confirm `GET /api/v2/audit-logs`, `GET /api/v2/settings`, and `GET /api/v2/users` return `403` for `taxpayer`.
- Confirm `GET /api/public/verify-certificate/:num` never includes `email`, `phone`, `national_id_number`, `fayda_number`, or raw `tin` in JSON response.
- Confirm `POST /api/auth/login` returns `429` after exceeding 40 requests in 60 seconds (`authLimiter`).
- Confirm deactivated user (`is_active: false`) receives `403` on login and on existing JWT verification (`backend/middleware/auth.js`).
