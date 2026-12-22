# 3. Software Requirements Specification (SRS) — eTax Ethiopia

**Document Version:** 1.0  
**Related:** [PRD.md](./PRD.md) | [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md)

---

## 3.1 Purpose & Scope

This Software Requirements Specification defines the concrete functional, data, interface, and quality requirements verified in the `etax-ethiopia` codebase as of handover.

---

## 3.2 Functional Requirements

### 3.2.1 Authentication & Account Lifecycle (`FR-AUTH`)
- **FR-AUTH-01 (`Implemented`)**: Taxpayers may self-register via `POST /api/auth/register` or `POST /api/auth/register-with-id` providing `full_name`, `tin`, `email`, `password` (minimum 6 characters), and optional `fayda_number`, `national_id_number`, `phone`, `business_name`, `business_type`, `taxpayer_category` (`INDIVIDUAL` | `BUSINESS`), `region_id`, `town_id`, `tax_office_id`, and `national_id_file` (JPEG/PNG/PDF, max 5 MB).
- **FR-AUTH-02 (`Implemented`)**: Self-registration MUST normalize `email` (lowercase), `tin` (uppercase), force `role = 'taxpayer'` and `is_super_admin = false`, and reject duplicate email or TIN with HTTP `400`.
- **FR-AUTH-03 (`Implemented`)**: `POST /api/auth/login` validates email format and password presence via `express-validator`, compares against `bcryptjs` hashes, rejects unknown email or invalid password with HTTP `401`, rejects deactivated accounts (`is_active === false`) with HTTP `403`, and issues a JWT signed with `HS256` expiring in `7d`.
- **FR-AUTH-04 (`Implemented`)**: `POST /api/auth/forgot-password` generates a 24-byte hex crypto token valid for 1 hour; `POST /api/auth/reset-password` validates token expiry and updates the `bcryptjs` password hash.
- **FR-AUTH-05 (`Implemented`)**: `GET /api/auth/me` returns fresh user details, computed `effective_role`, resolved `permissions[]`, and `unread_notifications` count.
- **FR-AUTH-06 (`Implemented`)**: `PUT /api/users/update-profile` updates `phone` and `business_name`; `PUT /api/users/change-password` validates `current_password` before hashing `new_password`.

### 3.2.2 Role-Based Access Control (`FR-RBAC`)
- **FR-RBAC-01 (`Implemented`)**: Every authenticated request resolves `effective_role` from live user state (`is_super_admin` -> `super_admin`; legacy `town_admin`/`staff` -> `tax_officer`; fallback -> `taxpayer`).
- **FR-RBAC-02 (`Implemented`)**: Middleware `requirePermission(...perms)` enforces 17 discrete permission codes and returns HTTP `403` on failure.
- **FR-RBAC-03 (`Implemented`)**: `canAccessApplication` and `canAccessRegion` restrict `regional_admin` to their `region_id`, office roles (`tax_officer`, `tax_inspector`, `finance_officer`, `approval_officer`) to their `region_id` and `tax_office_id`, and `taxpayer` to their own `user_id`.

### 3.2.3 TCC Application Workflow (`FR-WORKFLOW`)
- **FR-WF-01 (`Implemented`)**: `GET /api/v2/applications` supports `search` (application number, taxpayer name, TIN, business name, purpose), `status`, `region_id`, `tax_office_id`, `assigned_officer_id`, `from_date`, `to_date`, `sort_by`, `sort_dir`, `page`, and `limit` (capped at `100`).
- **FR-WF-02 (`Implemented`)**: `POST /api/v2/applications` accepts up to 5 files (`documents[]`, max 5 MB each, JPEG/PNG/PDF), creates a `SUBMITTED` record with sequential `TCC-ETH-<YEAR>-<100000+id>`, sets `payment_status` to `PENDING` (fee from `system_settings.standard_clearance_fee_etb`, default `250`) or `NOT_REQUIRED`, and notifies regional officers.
- **FR-WF-03 (`Implemented`)**: `POST /api/v2/applications/:id/assign` allows `super_admin`, `federal_admin`, or scoped `regional_admin` to assign `assigned_officer_id`, `assigned_inspector_id`, `assigned_finance_id`, and `assigned_approver_id`.
- **FR-WF-04 (`Implemented`)**: `POST /api/v2/applications/:id/initial-review` accepts `UNDER_INITIAL_REVIEW`, `CORRECTION_REQUIRED` (comment mandatory), or `ACCEPTED_FOR_ASSESSMENT`.
- **FR-WF-05 (`Implemented`)**: `POST /api/v2/applications/:id/resubmit` allows only the owning taxpayer when status is `CORRECTION_REQUIRED` or `RETURNED_FOR_REVIEW` to upload corrected files and transition to `RESUBMITTED`.
- **FR-WF-06 (`Implemented`)**: `POST /api/v2/applications/:id/assess` records `outcome` (`CLEAR`, `OUTSTANDING_TAX`, `UNDER_INVESTIGATION`, `ADDITIONAL_DOCUMENTS_REQUIRED`), `outstanding_amount`, `findings`, and `evidence_notes`. If `OUTSTANDING_TAX` > 0, updates `payment_amount`. If `CLEAR` and payment is `VERIFIED` or `NOT_REQUIRED`, transitions directly to `PENDING_APPROVAL`.
- **FR-WF-07 (`Implemented`)**: `POST /api/v2/applications/:id/payment-evidence` lets the owning taxpayer upload a receipt and record `payment_channel`, `transaction_reference`, and `paid_amount` (> 0). Sets `payment_status = 'SUBMITTED'` (never auto-verified).
- **FR-WF-08 (`Implemented`)**: `POST /api/v2/applications/:id/verify-payment` requires `payments:verify`, accepts `VERIFIED` or `REJECTED` (reason mandatory if rejected), and promotes `CLEAR` applications to `PENDING_APPROVAL` upon `VERIFIED`.
- **FR-WF-09 (`Implemented`)**: `POST /api/v2/applications/:id/decision` requires `applications:approve`, enforces `CLEAR` + `VERIFIED|NOT_REQUIRED` before `APPROVED`, creates an `issued_certificates` record with SHA-256 `verification_hash`, and replaces prior certificate if `renewal_of_certificate_id` is present.

### 3.2.4 Certificates & Public Verification (`FR-CERT`)
- **FR-CERT-01 (`Implemented`)**: `GET /api/v2/certificates` computes `effective_status` dynamically (`REVOKED`, `REPLACED`, `EXPIRED`, `EXPIRING_SOON` within `renewal_window_days`, or `ACTIVE`).
- **FR-CERT-02 (`Implemented`)**: `GET /api/v2/certificates/:id/pdf?lang=en|am` returns an `application/pdf` binary containing taxpayer metadata, verification hash, digital seal box, and QR code linking `/verify-certificate/<tcc_number>`.
- **FR-CERT-03 (`Implemented`)**: `POST /api/v2/certificates/:id/revoke` requires `certificates:revoke` and a mandatory `reason`, marks `REVOKED`, notifies the taxpayer, and logs an audit entry.
- **FR-CERT-04 (`Implemented`)**: `GET /api/public/verify-certificate/:certificateNumber` is unauthenticated, rate-limited (60 req/min/IP), strips PII (returns masked TIN `XXXX****XX`, omits email/phone/Fayda/National ID), and appends to `certificate_verification_logs`.

### 3.2.5 Governance, Administration & Tax Utilities (`FR-ADMIN`)
- **FR-ADM-01 (`Implemented`)**: `GET /api/v2/dashboard` computes role-scoped KPIs, 6-month trends, status breakdowns, regional performance, and pending queues.
- **FR-ADM-02 (`Implemented`)**: `GET/POST /api/v2/regions` and `GET/POST /api/v2/tax-offices`, `PUT /api/v2/tax-offices/:id/toggle` manage administrative geography.
- **FR-ADM-03 (`Implemented`)**: `GET/POST /api/v2/users`, `PUT /api/v2/users/:id/role`, and `GET /api/v2/roles` manage staff accounts (regional admins restricted from creating national/regional admins or cross-region accounts; users cannot alter their own role).
- **FR-ADM-04 (`Implemented`)**: `GET /api/v2/reports` and `GET /api/v2/reports/export` deliver summary metrics, officer workload stats, and RFC-4180 escaped CSV downloads.
- **FR-ADM-05 (`Implemented`)**: `GET /api/v2/audit-logs`, `GET/PUT /api/v2/settings`, `GET/PUT /api/v2/notifications/*`, and `GET /api/v2/search` support governance and UX.
- **FR-TAX-01 (`Partially Implemented`)**: `/api/tax/*` and `/api/tax-prediction/*` provide progressive income bracket calculations, VAT/Profit formulas, sector benchmarks, payment plans, inflation impact, and deadline views.

---

## 3.3 External Interface Requirements

### 3.3.1 User Interface
- Responsive React 19 SPA (`min-width: 360px` mobile drawer sidebar to `1440px+` desktop fixed `260px` sidebar).
- Light (`:root`) and Dark (`html.dark`) CSS custom property themes persisted in `localStorage` (`etax_theme`).
- English (`en`) and Amharic (`am`) interface dictionary persisted in `localStorage` (`language`).

### 3.3.2 API & Data Exchange
- JSON over HTTP/HTTPS (`Content-Type: application/json`) for standard APIs.
- `multipart/form-data` for ID, supporting document, and payment receipt uploads.
- Binary streams for `application/pdf` certificate downloads and `text/csv; charset=utf-8` report exports.

---

## 3.4 Non-Functional Requirements

| Category | Requirement | Implemented State |
|---|---|---|
| **Security** | Password hashing via `bcryptjs` (salt rounds `10`) | **Implemented** |
| **Security** | File upload validation (`jpeg`, `jpg`, `png`, `pdf`, max 5 MB on v2/auth routes) | **Implemented** |
| **Security** | In-memory rate limiting (40 req/min on auth, 60 req/min on public verify) | **Implemented** |
| **Availability** | Graceful serving when `frontend/build/index.html` is absent (async auto-build + refresh banner) | **Implemented** |
| **Persistence** | PostgreSQL schema (`001_complete_schema.sql`) + JSON fallback (`etax-store.json`) | **Dual-mode (see [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md))** |
| **Accessibility** | Reduced-motion media query (`prefers-reduced-motion`), accessible labels, tabular numerals | **Implemented** |
