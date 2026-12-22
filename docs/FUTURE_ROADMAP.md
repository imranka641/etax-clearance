# 16. Future Development Roadmap

**Document Version:** 1.0  
**Last Updated:** 2026-11-23  
**Related Documents:** [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md) | [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | [SECURITY_DOCUMENTATION.md](./SECURITY_DOCUMENTATION.md)

This roadmap sequences recommended post-handover engineering phases to transition `etax-ethiopia` from its current commercial handover baseline to high-availability government production.

---

## Phase 1: Production Hardening & Data Unification (Priority: Immediate)

| Workstream | Objective | Key Technical Actions |
|---|---|---|
| **1.1 Wire `/api/v2/*` to PostgreSQL** | Eliminate dual-persistence split between `store.js` and `pool` | Refactor `routes/workflow.js`, `routes/v2Admin.js`, `services/auditService.js`, and `services/notificationService.js` to execute parameterized transactions via `pool` (`001_complete_schema.sql`); add SQL migrations for missing tax-utility tables (`tax_periods`, `payment_methods`, `taxpayer_profiles`, `annual_tax_calculations`, `business_sectors`). |
| **1.2 Fix Verified Functional Bugs** | Resolve known UI and PDF defects | Fix `NewApplicationPage.js` (`res.data.offices \|\| res.data.tax_offices`); bundle and register `NotoSansEthiopic` TTF fonts in `certificatePdfService.js` for true Ge'ez script Amharic PDFs. |
| **1.3 Security & Auth Hardening** | Close handover security checklist | Replace public `/uploads` static middleware with RBAC-checked download route; restrict `cors()` to `FRONTEND_URL`; remove `GET /api/routes`; wire `nodemailer` SMTP transport and remove `reset_token_preview`; disable demo user seeding & `Login.js` demo panel in production. |

---

## Phase 2: Repository Cleanup & Operational Scalability (Short-Term)

| Workstream | Objective | Key Technical Actions |
|---|---|---|
| **2.1 Retire Legacy Modules** | Reduce attack surface and maintenance overhead | Audit and unmount/remove deprecated legacy routes (`admin.js`, `staff.js`, `townAdmin.js`, `regionalAdmin.js`, `tcc.js`, `stampRoutes.js`, plus unmounted `dataVerification.js`, `staffReceiptReview.js`, `staffStamps.js`, `town.js`, `verification.js`, `verify.js`), legacy `qrCodeService.js` / `pdfGenerator.js` / `pdfService.js`, unused React folders, and stray artifacts (`backend/server.zip`, `frontend/package-lock.zip`, `backend/{`). |
| **2.2 Object Storage for Documents** | Support stateless horizontal scaling | Migrate `createSafeUpload` storage from local `uploads/` disk to encrypted S3-compatible / GCS bucket with short-lived signed download URLs. |
| **2.3 Distributed Rate Limiting & Caching** | Multi-instance readiness | Back `createRateLimiter` with Redis so auth/public rate limits are shared across replicas behind a load balancer. |
| **2.4 Automated CI/CD & UI Tests** | Prevent regressions | Add GitHub Actions pipeline running `workflow.test.js`, ESLint (`eslint src` without suppression), and Playwright browser E2E tests covering all 8 roles. |

---

## Phase 3: External Integrations & Enterprise Capabilities (Medium/Long-Term)

| Workstream | Objective | Key Technical Actions |
|---|---|---|
| **3.1 Live Payment Gateway Integration** | Replace simulated `paymentService.js` | Integrate official Telebirr, CBE Birr, Awash, and Dashen merchant APIs + signed webhook callbacks so verified bank receipts automatically reconcile `tax_payments`. |
| **3.2 National ID (Fayda) & E-Signature Verification** | Strengthen taxpayer identity & certificate non-repudiation | Integrate Fayda e-KYC verification during taxpayer onboarding (`RegisterWithLocation.js`) and sign PDF certificates with Ministry PKI / X.509 digital signatures (replacing visual seal box + `StampManagement.js`). |
| **3.3 Automated Tax Ledger Sync** | Real-time balance checks | Connect `tax_obligations` / `taxpayer_records` to regional/federal revenue core tax accounting ledgers (SIGTAS / ERCA feeds) for automated assessment pre-checks. |
| **3.4 SMS & Amharic Email Alerts** | Multi-channel citizen outreach | Pair `notificationService.js` bilingual templates with Ethiopian SMS gateways (Ethio Telecom) and transactional email for submission, correction, expiry, and revocation alerts. |
