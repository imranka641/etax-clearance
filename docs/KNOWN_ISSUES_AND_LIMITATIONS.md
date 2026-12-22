# 15. Known Issues and Limitations

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Related Documents:** [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md) | [FUTURE_ROADMAP.md](./FUTURE_ROADMAP.md)

This document records verified gaps, defects, partial implementations, and technical debt identified directly from source inspection so the acquiring team receives an accurate, transparent baseline.

---

## 15.1 Critical Architectural & Data Limitations

### 1. Dual-Persistence Split (`store.js` vs. PostgreSQL `pool`)
- **Description:** `backend/routes/workflow.js` (`/api/v2/applications/*`) and `backend/routes/v2Admin.js` (`/api/v2/*`) read and write directly to `backend/services/store.js` (`backend/data/etax-store.json`) **even when `DATABASE_URL` or `DB_HOST` is configured**. Meanwhile, `auth.js`, `locations.js`, `public.js`, `users.js`, `tax.js`, and legacy routes use `backend/config/database.js` (`pool`), which queries PostgreSQL or falls back to `store.js` on connection failure.
- **Impact:** Running with PostgreSQL creates split data between `users`/`regions` in PostgreSQL and `tcc_applications`/`issued_certificates` in `etax-store.json`. Multi-instance horizontal scaling is blocked until v2 routes execute parameterized SQL against `pool`.

### 2. Schema Drift Between `001_complete_schema.sql`, Legacy Routes, and `store.js`
- **Description:** `001_complete_schema.sql` defines 31 core tables, but several legacy routes and fallback queries reference tables/collections absent from `001_complete_schema.sql`:
  - Referenced by legacy routes: `admin_stamps`, `tax_calculations`, `taxpayer_messages`, `tax_reduction_requests`, `document_verification_queue`, `town_staff_roles`, `town_staff_assignments`, `tax_predictions`, `financial_declarations`, `economic_indicators`, `prediction_logs`, `tax_types_town`.
  - Referenced by `store.js` / `database.js` fallback: `taxpayer_profiles`, `annual_tax_calculations`, `payment_methods`, `tax_periods`, `business_sectors`.
- **Impact:** Calling legacy endpoints against a freshly migrated PostgreSQL database without additional migrations will raise `relation does not exist` errors.

### 3. Simulated Payment Processing (`backend/services/paymentService.js`)
- **Description:** `paymentService.js` simulates Telebirr, Commercial Bank of Ethiopia (CBE), Awash Bank, and Dashen Bank transactions with a synthetic `2–5 second` `setTimeout` delay and fabricated transaction IDs.
- **Impact:** No live bank API, payment gateway webhook, or automated bank reconciliation is connected. Payment verification in the v2 workflow relies on manual inspection of uploaded evidence by a `finance_officer`.

---

## 15.2 Verified Functional Bugs

### 4. `NewApplicationPage.js` Tax Office Dropdown Mismatch
- **Location:** `frontend/src/components/pages/NewApplicationPage.js:55` vs. `backend/routes/locations.js`
- **Description:** Frontend calls `GET /api/locations/tax-offices/:regionId` and reads `res.data.tax_offices || []`, whereas the backend returns `{ success: true, offices: [...] }`.
- **Impact:** The Tax Office dropdown on `/tcc/apply` displays only the fallback `"Regional Headquarters Office"` instead of listing branch offices for the selected region.

### 5. Amharic PDF Certificate Uses Latin Transliteration (`certificatePdfService.js`)
- **Location:** `backend/services/certificatePdfService.js:47-57`
- **Description:** PDF generation uses built-in `Helvetica` and `Helvetica-Bold` fonts (`pdfkit` does not support Ethiopic Unicode blocks with standard PDF Type1 fonts). When `lang=am` is requested, the header renders `(Amharic Edition / Ye-Gibir Nitsuhnet Misikir Wereket)` and body fields remain in English.
- **Impact:** Official certificates cannot yet render Amharic Ge'ez script until a TTF font (e.g., `NotoSansEthiopic`) is bundled and registered via `doc.registerFont(...)`.

### 6. Unwired SMTP Email Delivery (`auth.js` + `nodemailer`)
- **Location:** `backend/routes/auth.js:357-362`
- **Description:** `nodemailer ^7.0.9` is listed in `backend/package.json` but never imported or called. `/api/auth/forgot-password` returns `reset_token_preview` directly in the HTTP response whenever `process.env.SMTP_HOST` is unset.
- **Impact:** Password reset emails and email notifications are not dispatched.

---

## 15.3 Security & Operational Limitations (Handover Checklist)

| # | Limitation | Details / Location |
|---|---|---|
| 7 | **Static `/uploads` exposure** | `backend/server.js:50` mounts `app.use('/uploads', express.static(...))` without authentication. |
| 8 | **Open CORS & unauthenticated `/api/routes`** | `backend/server.js:48, 105` uses `cors()` wildcard and exposes full route metadata publicly. |
| 9 | **Synthetic demo data must remain isolated** | `store.js` only loads synthetic users when `ETAX_DEMO_MODE=true`; `002_seed_ethiopia_data.sql` is a legacy manual seed. The login quick-fill panel has been removed. Never enable or apply demo seeds in production. |
| 10 | **In-memory rate limiter** | `createRateLimiter` in `backend/middleware/rbac.js` stores counters in a per-process `Map` without persistence or Redis sharing. |
| 11 | **Legacy routes lack `rbac.js`** | Legacy endpoints (`admin.js`, `staff.js`, `townAdmin.js`, `regionalAdmin.js`, `tcc.js`, `stampRoutes.js`, `messages.js`, `taxReduction.js`) remain mounted in `server.js` alongside `/api/v2/*`. |

---

## 15.4 Codebase Hygiene, Legacy Artifacts & Test Gaps

- **Unmounted Route Files in `backend/routes/`:** Six route files exist on disk without being mounted in `server.js`: `dataVerification.js`, `staffReceiptReview.js`, `staffStamps.js`, `town.js`, `verification.js`, `verify.js`.
- **Legacy Service Overlap:**
  - `pdfGenerator.js`, `pdfService.js`, and `qrCodeService.js` are legacy PDF/QR utilities superseded by `certificatePdfService.js` (`qrCodeService.js` embeds full PII in QR JSON and should be retired).
  - `aiTaxVerification.js`, `AdvancedPredictionService.js`, and `taxPredictionService.js` are rule-based/statistical calculators rather than machine-learning or external AI integrations.
- **Duplicate/Legacy Frontend Directories:** Pre-redesign components under `frontend/src/components/admin/*`, `staff/*`, `taxpayer/*`, `common/Header.js`, and `PlaceholderPage.js` remain unused in `App.js` (except `StampManagement.js` at `/stamp-management` and `UserProfile.js` at `/profile`).
- **Extraneous Repository Artifacts:**
  - Archive files committed to repo: `backend/server.zip`, `frontend/package-lock.zip`
  - Empty/accidental artifact file: `backend/{`
  - Legacy maintenance scripts were reviewed: hard-coded password generators and the obsolete staff-password SQL were removed. The remaining `backend/scripts/` files are legacy setup/demo assets and must be reviewed before use; `backend/test-town-admin-routes.js` requires credentials and identifiers via environment variables.
- **Build & Test Gaps:**
  - The full CRA/Jest frontend suite currently fails to resolve `react-router-dom` from `App.js`; the production build and focused route tests are separate checks.
  - `frontend/src/App.test.js` is only a boilerplate CRA placeholder; no React Testing Library or Playwright UI E2E suite exists yet.
  - No binary screenshot images exist in the repository.
