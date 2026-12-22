# 2. Product Requirements Document (PRD) — Ethiopian Tax Clearance Management System

**Document Version:** 2.0  
**Related:** [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | [SRS.md](./SRS.md) | [WORKFLOW.md](./WORKFLOW.md) | [RBAC_MATRIX.md](./RBAC_MATRIX.md)

---

## 2.1 Product Vision & Objectives

The **Ethiopian Tax Clearance Management System (eTax Ethiopia)** provides the Ethiopian Ministry of Revenue and regional tax authorities with a unified digital portal to replace fragmented, paper-based Tax Clearance Certificate (TCC) processing.

### Core Business Objectives
1. **Standardize National TCC Processing**: Enforce a single, auditable 9-stage clearance workflow across federal and regional offices.
2. **Enforce Separation of Duties**: Prevent self-approval or premature certificate issuance by separating intake review, tax assessment, payment reconciliation, and final authorization across distinct roles.
3. **Eliminate Certificate Forgery**: Embed SHA-256 verification hashes and QR codes into generated A4 PDF certificates backed by a public, privacy-preserving verification registry.
4. **Support Ethiopian Administrative Governance**: Reflect Ethiopia's 14 official administrative regions and chartered cities, sub-cities/towns, and branch tax offices.
5. **Bilingual Accessibility**: Deliver English (`en`) and Amharic (`am`) support across navigation, workflow statuses, notifications, and certificate downloads.

---

## 2.2 Target Personas & User Goals

| Actor | Role Code | Scope | Primary Goals |
|---|---|---|---|
| **Super Administrator** | `super_admin` | National | Govern platform configuration, manage regions/offices/users/roles, inspect national reports and audit logs |
| **Federal Administrator** | `federal_admin` | National | Monitor nationwide compliance KPIs, review regional performance, handle escalated applications and revocations |
| **Regional Tax Administrator** | `regional_admin` | Assigned Region | Manage regional tax offices and staff, assign workflow officers, oversee regional clearance throughput |
| **Tax Officer** | `tax_officer` | Assigned Office / Region | Perform initial application completeness review, request corrections, and record tax compliance assessments |
| **Tax Inspector / Reviewer** | `tax_inspector` | Assigned Office / Region | Audit taxpayer filings/supporting documents and record technical assessment findings (`CLEAR` / `OUTSTANDING_TAX` / etc.) |
| **Finance Officer / Cashier** | `finance_officer` | Assigned Office / Region | Reconcile taxpayer-submitted bank/mobile payment references and receipts; verify or reject payments |
| **Approval Officer** | `approval_officer` | Assigned Office / Region | Conduct holistic final review and approve (issuing TCC), reject, or return applications for re-review |
| **Taxpayer** | `taxpayer` | Own Records | Register business/individual profile, apply for TCC, upload documents & payment receipts, download/renew certificates |
| **Public Verifier (Unauthenticated)** | Anonymous | Public Registry | Verify authenticity and active status of any TCC number or scanned QR code without viewing private PII |

---

## 2.3 Product Capabilities Matrix

| ID | Capability | Status | Details |
|---|---|---|---|
| **CAP-01** | Taxpayer Self-Registration & Profile Management | **Implemented** | Supports `INDIVIDUAL` and `BUSINESS`, TIN, optional Fayda/National ID & document upload, region/office selection |
| **CAP-02** | Role-Based Dashboards & Analytics | **Implemented** | Live KPI cards, Chart.js status doughnut & 6-month trend bars, regional performance table, action queue |
| **CAP-03** | 9-Stage TCC Application Lifecycle | **Implemented** | Submission, assignment, initial review, correction/resubmission, assessment, payment evidence, finance verification, approval, renewal |
| **CAP-04** | Bilingual PDF & QR Certificate Issuance | **Implemented** | A4 PDF via `pdfkit` + QR via `qrcode` with SHA-256 verification hash (`en` and `am` download options) |
| **CAP-05** | Non-PII Public Certificate Verification | **Implemented** | `/verify-certificate/:certificateNumber` returns validity, masked TIN, dates, and issuing authority; logs verification checks |
| **CAP-06** | Ethiopian Regional & Office Management | **Implemented** | All 14 regions pre-seeded; region creation (`super_admin`), tax office creation & active/inactive toggle |
| **CAP-07** | User Directory & RBAC Policy Inspection | **Implemented** | Scoped staff creation, role/status updates, and interactive RBAC permissions matrix view |
| **CAP-08** | Reports & CSV Export | **Implemented** | Filterable application/assessment/payment summaries, officer workload bar chart, and UTF-8 CSV download |
| **CAP-09** | Audit Logging & Bilingual Notifications | **Implemented** | Security/workflow audit trail (`audit_logs`) and bilingual EN/AM in-app notification center |
| **CAP-10** | Tax Calculator, Predictions, History & Deadlines | **Partially Implemented** | Interactive calculator, sector benchmarks, payment history, and filing deadline tracker via `/api/tax/*` & `/api/tax-prediction/*` |
| **CAP-11** | Digital Stamps & Taxpayer-to-Officer Messaging | **Legacy / Partially Implemented** | Mounted at `/api/stamp` and `/api/messages`; depends on legacy PostgreSQL tables not present in `001_complete_schema.sql` |
| **CAP-12** | Email Notifications & Payment Gateway APIs | **Planned** | Password reset currently exposes preview token when `SMTP_HOST` is unset; Telebirr/CBE integrations are manual reference + receipt upload |

---

## 2.4 Key Business Rules

1. **Duplicate Active Purpose Prevention**: A taxpayer cannot submit a second active application (`SUBMITTED`, `UNDER_INITIAL_REVIEW`, `CORRECTION_REQUIRED`, `RESUBMITTED`, `ACCEPTED_FOR_ASSESSMENT`, `PENDING_APPROVAL`, `RETURNED_FOR_REVIEW`) for the same `purpose` string.
2. **Manual Payment Verification**: Uploading payment evidence (`POST /api/v2/applications/:id/payment-evidence`) transitions `payment_status` strictly to `SUBMITTED`. Only a `finance_officer` (or authorized regional/super admin) can mark it `VERIFIED` or `REJECTED`.
3. **Approval Preconditions**: An application can only transition to `APPROVED` when `assessment_outcome === 'CLEAR'` AND `payment_status` is either `'VERIFIED'` or `'NOT_REQUIRED'`.
4. **Certificate Replacement on Renewal**: Submitting with `renewal_of_certificate_id` links the new application; upon approval, the previous certificate automatically transitions to `REPLACED` and sets `replaced_by_id`.
5. **Mandatory Justifications**: Requesting corrections (`CORRECTION_REQUIRED`), rejecting payment evidence (`REJECTED`), returning/rejecting final applications (`RETURNED_FOR_REVIEW` / `REJECTED`), and revoking certificates (`REVOKED`) all require non-empty reason/notes strings.

---

## 2.5 Success Criteria & Acceptance Metrics

- **Workflow Integrity**: 100% of status transitions recorded in `application_history` and `audit_logs`.
- **Zero Unauthorized Access**: Cross-region, cross-taxpayer, and cross-role privilege escalation attempts rejected with HTTP `403`.
- **Responsive Delivery**: Full usability across desktop (`1440px+`) and mobile (`360px`) viewports via collapsible sidebar and responsive tables.
- **Verification Accuracy**: Public verification reflects revocations (`REVOKED`), expirations (`EXPIRED`), and replacements (`REPLACED`) immediately.
