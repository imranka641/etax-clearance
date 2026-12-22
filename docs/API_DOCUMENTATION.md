# 6. API Documentation — Ethiopian Tax Clearance Management System

**Document Version:** 2.0  
**Base URL:** `/api` (Same-origin in production, e.g., `http://localhost:3000/api`)  
**Related:** [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | [RBAC_MATRIX.md](./RBAC_MATRIX.md) | [WORKFLOW.md](./WORKFLOW.md)

---

## 6.1 Authentication & Conventions

- Protected endpoints require header: `Authorization: Bearer <jwt_token>`
- Responses use standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `429`, `500`).
- All `/api/v2/*` endpoints enforce both permission checks (`requirePermission`) and jurisdictional/ownership scoping (`canAccessApplication`, `canAccessRegion`).

---

## 6.2 Core System & Health Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api` | Public | API summary metadata and top-level route groups |
| `GET` | `/api/health` | Public | Service health check and active database mode (`Configured` vs `Mock Active`) |
| `GET` | `/api/routes` | Public | Development diagnostic list of Express routes *(recommend disabling or restricting in production)* |

---

## 6.3 Authentication (`/api/auth`) & Profile (`/api/users`)

Rate limit on `/api/auth/*`: **40 requests / minute / IP**.

| Method | Endpoint | Auth | Payload / Params | Response / Notes |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public | JSON: `full_name`, `tin`, `email`, `password` (min 6), optional `fayda_number`, `national_id_number`, `phone`, `business_name`, `business_type`, `taxpayer_category` (`INDIVIDUAL`\|`BUSINESS`), `region_id`, `town_id`, `tax_office_id` | `201` with `{ success, token, user }`. Forces `role = 'taxpayer'`. |
| `POST` | `/api/auth/register-with-id` | Public | `multipart/form-data` with same fields + `national_id_file` (JPEG/PNG/PDF <= 5 MB) | `201` with `{ success, token, user }`. |
| `POST` | `/api/auth/login` | Public | JSON: `{ email, password }` | `200` `{ message, token, user }`; `401` invalid credentials; `403` deactivated user. |
| `POST` | `/api/auth/forgot-password` | Public | JSON: `{ email }` | `200` `{ success, message, reset_token_preview? }`. `reset_token_preview` included only when `SMTP_HOST` is unset. |
| `POST` | `/api/auth/reset-password` | Public | JSON: `{ token, new_password }` | `200` on valid non-expired token; `400` otherwise. |
| `POST` | `/api/auth/verify-account` | Bearer | — | Marks `email_verified = true` for authenticated user. |
| `GET` | `/api/auth/me` | Bearer | — | Returns `{ user, unread_notifications }` with resolved `effective_role` & `permissions[]`. |
| `GET` | `/api/users/profile` | Bearer | — | Returns profile + payment stats summary. |
| `PUT` | `/api/users/update-profile` | Bearer | JSON: `{ phone, business_name }` | Updates allowed taxpayer profile attributes + logs audit. |
| `PUT` | `/api/users/change-password` | Bearer | JSON: `{ current_password, new_password }` | Validates current password, updates hash + logs audit. |

---

## 6.4 Public Certificate Verification & Locations (`/api/public`, `/api/locations`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/public/verify-certificate/:certificateNumber` | Public (60 req/min/IP) | Returns `{ valid, status, certificate: { tcc_number, issue_date, expiry_date, status, taxpayer_name, business_name, tin_masked, region_name, office_name, issuing_authority, verification_hash }, verified_at }`. Zero PII leaked. |
| `GET` | `/api/locations/regions` | Public | Returns active Ethiopian regions sorted by name (all 14 official regions/chartered cities). |
| `GET` | `/api/locations/towns/:regionId` | Public | Returns active towns/sub-cities for `regionId`. |
| `GET` | `/api/locations/tax-offices` | Public | Returns active tax offices (optional `?region_id=`). |
| `GET` | `/api/locations/tax-offices/:regionId` | Public | Returns active tax offices for `:regionId` (`{ success: true, offices: [...] }`). |

---

## 6.5 9-Stage TCC Workflow (`/api/v2/applications`)

*(Currently backed by `backend/services/store.js`.)*

| Method | Endpoint | Permission | Body / Query | Behavior |
|---|---|---|---|---|
| `GET` | `/api/v2/applications` | Authenticated (scoped) | Query: `search`, `status`, `region_id`, `tax_office_id`, `assigned_officer_id`, `from_date`, `to_date`, `sort_by`, `sort_dir`, `page`, `limit` | Paginated, filtered applications strictly scoped to actor's jurisdiction/ownership. |
| `POST` | `/api/v2/applications` | `applications:create` | `multipart/form-data`: `purpose`, `taxpayer_category`, `region_id`, `tax_office_id`, `notes`, `requires_payment`, `renewal_of_certificate_id`, `document_type`, `documents[]` (max 5) | Creates `SUBMITTED` application; blocks duplicate active purpose; notifies regional/office officers. |
| `GET` | `/api/v2/applications/:id` | Authenticated + `canAccessApplication` | — | Returns `{ application, documents, history, assessments, payments, payment_verifications, approvals, assignable_staff }`. |
| `POST` | `/api/v2/applications/:id/assign` | `applications:assign` | `{ assigned_officer_id, assigned_inspector_id, assigned_finance_id, assigned_approver_id, notes }` | Assigns workflow officers + notifies assignees + logs history/audit. |
| `POST` | `/api/v2/applications/:id/initial-review` | `applications:initial_review` | `{ decision, comment }` (`UNDER_INITIAL_REVIEW` \| `CORRECTION_REQUIRED` \| `ACCEPTED_FOR_ASSESSMENT`) | `comment` mandatory when requesting correction. |
| `POST` | `/api/v2/applications/:id/resubmit` | `applications:resubmit` (owner) | `multipart/form-data`: `notes`, `response_notes`, `document_type`, `documents[]` | Transitions `CORRECTION_REQUIRED` or `RETURNED_FOR_REVIEW` -> `RESUBMITTED`. |
| `POST` | `/api/v2/applications/:id/assess` | `applications:assess` \| `applications:inspect` | `{ outcome, outstanding_amount, findings, evidence_notes }` | `outcome`: `CLEAR` \| `OUTSTANDING_TAX` \| `UNDER_INVESTIGATION` \| `ADDITIONAL_DOCUMENTS_REQUIRED`. Auto-advances to `PENDING_APPROVAL` if `CLEAR` and payment `VERIFIED`/`NOT_REQUIRED`. |
| `POST` | `/api/v2/applications/:id/payment-evidence` | `payments:submit_evidence` (owner) | `multipart/form-data`: `payment_channel`, `transaction_reference`, `paid_amount`, `receipt` | Sets `payment_status = 'SUBMITTED'`. Never auto-verifies. |
| `POST` | `/api/v2/applications/:id/verify-payment` | `payments:verify` | `{ decision, notes }` (`VERIFIED` \| `REJECTED`) | Finance Officer reconciles payment; advances `CLEAR` applications to `PENDING_APPROVAL`. |
| `POST` | `/api/v2/applications/:id/decision` | `applications:approve` | `{ decision, reason }` (`APPROVED` \| `REJECTED` \| `RETURNED_FOR_REVIEW`) | Enforces `assessment_outcome === 'CLEAR'` & verified/not-required payment before `APPROVED`; issues certificate & replaces prior cert if renewal. |

---

## 6.6 Governance, Certificates, Reports & Utilities (`/api/v2/*`)

| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v2/dashboard` | Authenticated | Role-scoped KPI metrics, `status_breakdown`, `monthly_trends`, `regional_performance`, `pending_tasks`, `recent_activities`, `unread_notifications`. |
| `GET` | `/api/v2/certificates` | `certificates:view` | Scoped certificate list with dynamic `effective_status` (`ACTIVE`, `EXPIRING_SOON`, `EXPIRED`, `REVOKED`, `REPLACED`). |
| `GET` | `/api/v2/certificates/:id/pdf` | `certificates:view` | Query `?lang=en\|am`. Streams `application/pdf` binary with QR code. |
| `POST` | `/api/v2/certificates/:id/revoke` | `certificates:revoke` | `{ reason }` (mandatory). Sets `REVOKED`, notifies taxpayer, logs audit. |
| `GET` | `/api/v2/regions` | Authenticated | Lists scoped (or `?all=true`) Ethiopian regions with office/application counts. |
| `POST` | `/api/v2/regions` | `regions:manage` (`super_admin` only) | Creates a new region `{ name, name_am, code, capital, population }`. |
| `GET` | `/api/v2/tax-offices` | Authenticated | Lists tax offices (filtered for `regional_admin` or `?region_id=`). |
| `POST` | `/api/v2/tax-offices` | `offices:manage` | Creates tax office within accessible region. |
| `PUT` | `/api/v2/tax-offices/:id/toggle` | `offices:manage` | Toggles `is_active` for tax office. |
| `GET` | `/api/v2/users` | `users:manage` \| `users:view` | Scoped user directory (`?search=`, `?role_filter=`). |
| `POST` | `/api/v2/users` | `users:manage` | Creates staff/user account; regional admins blocked from creating national/regional admins or cross-region users. |
| `PUT` | `/api/v2/users/:id/role` | `users:manage` | Updates user role/region/office/`is_active`. Self-modification blocked (`400`). |
| `GET` | `/api/v2/roles` | `roles:manage` \| `roles:view` \| `users:manage` | Lists all 8 RBAC roles and assigned permission arrays. |
| `GET` | `/api/v2/reports` | `reports:view` | Summary metrics & officer workload counts (`?region_id=`, `?from_date=`, `?to_date=`). |
| `GET` | `/api/v2/reports/export` | `reports:view` | Streams `ethiopia-tcc-report.csv` (`text/csv; charset=utf-8`). |
| `GET` | `/api/v2/audit-logs` | `audit_logs:view` | Returns up to 150 scoped audit entries (`?search=`, `?action=`). |
| `GET` | `/api/v2/notifications` | Authenticated | Lists user notifications + `unread_count`. |
| `PUT` | `/api/v2/notifications/:id/read` | Authenticated | Marks single notification read. |
| `PUT` | `/api/v2/notifications/read-all` | Authenticated | Marks all user notifications read. |
| `GET` | `/api/v2/settings` | `settings:manage` \| `reports:view` | Returns `system_settings`. |
| `PUT` | `/api/v2/settings` | `settings:manage` | Updates allowed settings (`certificate_validity_months`, `renewal_window_days`, `standard_clearance_fee_etb`, `allow_self_registration`, `default_language`). |
| `GET` | `/api/v2/search` | Authenticated | Global topbar search (`?q=`) returning scoped `applications` and `certificates`. |

---

## 6.7 Tax Utilities (`/api/tax` & `/api/tax-prediction`)

Mounted in `backend/server.js`; operates on PostgreSQL or `backend/config/database.js` fallback adapter:
- `GET /api/tax/tax-types`, `GET /api/tax/tax-types/:id`, `GET /api/tax/payment-methods`, `GET /api/tax/tax-periods/:taxTypeId`
- `POST /api/tax/calculate` — Historical growth (10%), bracket income tax, VAT (15%), or Business Profit (30%) calculation.
- `GET /api/tax/payment-history`, `GET /api/tax/payment/:id`, `GET /api/tax/upcoming-deadlines`, `GET /api/tax/deadlines`, `GET /api/tax/check-existing-payment`, `GET /api/tax/profile`, `PUT /api/tax/update-last-year-tax`
- `POST /api/tax/process-payment-manual` — Receipt upload for legacy manual payment review.
- `GET /api/tax-prediction/sector-benchmarks`, `GET /api/tax-prediction/regional-comparison`, `POST /api/tax-prediction/predict`, `POST /api/tax-prediction/optimize-payment-plan`, `POST /api/tax-prediction/inflation-impact`

---

## 6.8 Legacy Compatibility Route Mounts

Preserved in `backend/server.js` for backward compatibility (many require full legacy PostgreSQL tables; see [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md)):
- `/api/applications/*` (`routes/applications.js`)
- `/api/tcc/*` (`routes/tcc.js`)
- `/api/taxpayer/*` (`routes/taxpayer.js`)
- `/api/admin/*` (`routes/admin.js`)
- `/api/regional-admin/*` (`routes/regionalAdmin.js`)
- `/api/town-admin/*` (`routes/townAdmin.js`)
- `/api/town-staff/*` (`routes/townStaff.js`)
- `/api/town-tax/*` (`routes/townTaxManager.js`)
- `/api/staff/*` (`routes/staff.js`)
- `/api/messages/*` (`routes/messages.js`)
- `/api/tax-reduction/*` (`routes/taxReduction.js`)
- `/api/stamp/*` (`routes/stampRoutes.js`)

*(Unmounted route files present in `backend/routes/` not wired in `server.js`: `dataVerification.js`, `staffReceiptReview.js`, `staffStamps.js`, `town.js`, `verification.js`, `verify.js`.)*
