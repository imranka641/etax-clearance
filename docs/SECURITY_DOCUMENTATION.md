# 13. Security Documentation

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Related Documents:** [RBAC_MATRIX.md](./RBAC_MATRIX.md) | [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | [PRODUCTION_DEPLOYMENT.md](./PRODUCTION_DEPLOYMENT.md) | [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md)

---

## 13.1 Implemented Security Controls

### 13.1.1 Password Hashing & Credential Lifecycle
- Passwords are hashed using `bcryptjs` (`^3.0.3`) with cost factor `10` (`bcrypt.hash(password, 10)`) during taxpayer registration (`backend/routes/auth.js`), user creation (`backend/routes/v2Admin.js`), and password reset (`POST /api/auth/reset-password`).
- Self-registration (`POST /api/auth/register` and `POST /api/auth/register-with-id`) explicitly hardcodes `role = 'taxpayer'` and `is_super_admin = false`, blocking client-injected role escalation.
- Password reset tokens are generated with `crypto.randomBytes(24).toString('hex')` and expire after 1 hour (`3600000 ms`).

### 13.1.2 JWT Authentication (`backend/middleware/auth.js`)
- `signToken()` generates HMAC-signed JWTs (`jsonwebtoken ^9.0.2`) with a `7d` expiration containing `user_id`, `email`, `role`, `effective_role`, `region_id`, `town_id`, `tax_office_id`, and `is_super_admin`.
- Every protected request validates the token signature via `jwt.verify(token, getJwtSecret())` and **re-fetches the user record** from `store.js` or PostgreSQL `users`, rejecting deactivated accounts (`is_active === false`) with `403 Forbidden` even if the JWT has not yet expired.
- No hardcoded fallback secret string exists in source code: if `process.env.JWT_SECRET` is unset, `RUNTIME_FALLBACK_SECRET` is generated dynamically via `crypto.randomBytes(32).toString('hex')`.

### 13.1.3 Role-Based Access Control & Jurisdictional Isolation (`backend/middleware/rbac.js`)
- **Permission Guard (`requirePermission(...permissions)`):** Enforced across all `/api/v2/*` and `/api/v2/applications/*` endpoints.
- **Role Resolution (`getEffectiveRole`):** Resolves `is_super_admin === true` to `super_admin` and maps legacy aliases (`town_admin`, `staff` -> `tax_officer`).
- **Jurisdiction Enforcement (`canAccessRegion`, `canAccessApplication`):**
  - `taxpayer` can only read/resubmit/submit-payment on applications where `app.user_id === req.user.user_id`.
  - `regional_admin` is restricted to `app.region_id === req.user.region_id`.
  - Office-level roles (`tax_officer`, `tax_inspector`, `finance_officer`, `approval_officer`) are restricted by `region_id` and (when assigned) `tax_office_id`.
- **Segregation of Duties:** Payment evidence upload (`POST /api/v2/applications/:id/payment-evidence`) transitions `payment_status` to `SUBMITTED` only—never `VERIFIED`. Finance verification requires `payments:verify` (`finance_officer`/`regional_admin`/`super_admin`), and final approval requires `applications:approve` AND verified payment AND `CLEAR` assessment.

### 13.1.4 Secure File Uploads (`createSafeUpload` in `backend/middleware/rbac.js`)
- **Path Confinement:** `targetDir = path.resolve(baseUploads, subDir)` verified with `targetDir.startsWith(baseUploads + path.sep)` to prevent directory traversal.
- **Extension & MIME Allowlist:** Only `.jpg`, `.jpeg`, `.png`, and `.pdf` matching `image/(jpeg|jpg|png)` or `application/pdf` are permitted.
- **Size Limit:** Default `5 MB` per file (`5 * 1024 * 1024` bytes); filenames are randomized (`${subDir}-${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`).

### 13.1.5 Rate Limiting (`createRateLimiter` in `backend/middleware/rbac.js`)
- Custom in-memory sliding window rate limiter:
  - Applied to `/api/auth/*` (`register`, `register-with-id`, `login`, `forgot-password`, `reset-password`): `max: 40` requests per `60,000 ms` per `IP + baseUrl`.
  - Applied to `/api/public/*` (`verify-certificate`): `max: 90` requests per `60,000 ms`.
- Returns `429 Too Many Requests` when exceeded.

### 13.1.6 Public Verification PII Minimization
- `GET /api/public/verify-certificate/:certificateNumber` returns strictly non-sensitive verification metadata (`tcc_number`, `status`, `issue_date`, `expiry_date`, `purpose`, `issuing_authority`, `taxpayer_name`, `business_name`, and `tin_masked` formatted as `ET****1234`), explicitly omitting `email`, `phone`, `national_id_number`, `fayda_number`, and full `tin`.
- `certificatePdfService.js` QR codes embed only `{ tcc_number, hash, verify_url }`—no taxpayer PII is encoded in QR images.
- Every verification query is recorded in `certificate_verification_logs` with `ip_address` and `user_agent`.

### 13.1.7 Immutable Audit Trail (`backend/services/auditService.js`)
- Logs `LOGIN_SUCCESS`, `LOGIN_FAILED`, `TAXPAYER_REGISTERED`, `PASSWORD_RESET_REQUESTED`, `PASSWORD_RESET_COMPLETED`, application workflow transitions, user creations/updates, certificate issuance/revocation, and system setting modifications with actor ID, email, role, resource type/ID, JSON details, IP address, and UTC timestamp.

---

## 13.2 Security Gaps & Mandatory Pre-Production Remediations

| Severity | Finding | Verified Source Location | Required Remediation Before Production |
|---|---|---|---|
| **High** | **`/uploads` served publicly via `express.static`** | `backend/server.js:50` | Anyone guessing a randomized filename under `/uploads/ids/*` or `/uploads/receipts/*` can fetch uploaded National IDs or bank receipts without a JWT. Replace `express.static` with an authenticated endpoint checking `canAccessApplication` / `super_admin`. |
| **High** | **Permissive `cors()` configuration** | `backend/server.js:48` | `app.use(cors())` allows any origin. Restrict to explicit `FRONTEND_URL` allowlist. |
| **High** | **Synthetic demo accounts and legacy SQL seed** | `backend/services/store.js`, `002_seed_ethiopia_data.sql` | Synthetic accounts with a shared password are only loaded by the fallback store when `ETAX_DEMO_MODE=true`; the login quick-fill panel has been removed. Do not enable demo mode or execute demo seed SQL in production, and provision production users through a controlled process. |
| **High** | **Legacy routes lack centralized `rbac.js` guards** | `backend/routes/admin.js`, `staff.js`, `townAdmin.js`, `regionalAdmin.js`, `tax.js`, `stampRoutes.js`, etc. | Legacy endpoints mounted in `server.js` rely on older inline role checks or lack jurisdictional isolation checks. Audit and either protect with `requirePermission()` or unmount unused legacy routes. |
| **Medium** | **`reset_token_preview` returned in HTTP response** | `backend/routes/auth.js:361` | Returns the password reset token directly in JSON when `SMTP_HOST` is unset. Wire real SMTP delivery via `nodemailer` and remove `reset_token_preview` in production. |
| **Medium** | **Unauthenticated `GET /api/routes` debug endpoint** | `backend/server.js:105` | Exposes full Express route inventory publicly. Remove or gate behind `auth` + `requirePermission('settings:manage')`. |
| **Medium** | **Legacy `qrCodeService.js` encodes PII** | `backend/services/qrCodeService.js` | Not called by v2 PDF generation (`certificatePdfService.js`), but legacy callers using `qrCodeService.js` embed full taxpayer details (`tin`, etc.) in QR payloads. Deprecate/delete `qrCodeService.js`. |
| **Low** | **In-memory rate limiter state** | `backend/middleware/rbac.js:162` | `hits` `Map` resets on server restart, does not share state across multiple instances, and is not bounded with an eviction sweep. Move to Redis-backed rate limiting if scaling horizontally. |
