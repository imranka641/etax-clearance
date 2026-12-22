# 8. Business Workflows — Ethiopian Tax Clearance Management System

**Document Version:** 2.0  
**Implementation Reference:** `backend/routes/workflow.js`, `backend/routes/v2Admin.js`, `frontend/src/components/pages/ApplicationDetailPage.js`  
**Related:** [PRD.md](./PRD.md) | [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | [RBAC_MATRIX.md](./RBAC_MATRIX.md)

---

## 8.1 End-to-End 9-Stage TCC State Machine

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: Stage 2 - Taxpayer submits application
    SUBMITTED --> UNDER_INITIAL_REVIEW: Stage 3 - Tax Officer begins review
    SUBMITTED --> CORRECTION_REQUIRED: Stage 3 - Missing/invalid docs
    SUBMITTED --> ACCEPTED_FOR_ASSESSMENT: Stage 3 - Intake passed

    UNDER_INITIAL_REVIEW --> CORRECTION_REQUIRED: Request corrections
    UNDER_INITIAL_REVIEW --> ACCEPTED_FOR_ASSESSMENT: Pass initial review

    CORRECTION_REQUIRED --> RESUBMITTED: Taxpayer uploads corrected docs
    RESUBMITTED --> UNDER_INITIAL_REVIEW: Officer re-checks
    RESUBMITTED --> ACCEPTED_FOR_ASSESSMENT: Pass initial review

    ACCEPTED_FOR_ASSESSMENT --> CORRECTION_REQUIRED: Assessment = ADDITIONAL_DOCUMENTS_REQUIRED
    ACCEPTED_FOR_ASSESSMENT --> PENDING_APPROVAL: Assessment = CLEAR AND Payment = VERIFIED/NOT_REQUIRED

    RETURNED_FOR_REVIEW --> RESUBMITTED: Taxpayer resubmits
    RETURNED_FOR_REVIEW --> ACCEPTED_FOR_ASSESSMENT: Re-assessment
    PENDING_APPROVAL --> RETURNED_FOR_REVIEW: Stage 6 - Approval Officer returns
    PENDING_APPROVAL --> REJECTED: Stage 6 - Approval Officer rejects (reason required)
    PENDING_APPROVAL --> APPROVED: Stage 6 & 7 - Approval Officer approves & issues TCC

    APPROVED --> [*]: Stage 8 & 9 - Public verification / Renewal replaces cert
    REJECTED --> [*]
```

---

## 8.2 Detailed Stage-by-Stage Workflow

| Stage | Actor(s) | Trigger / Endpoint | State Changes & Validations | Side Effects |
|---|---|---|---|---|
| **1. Registration & Identity** | Taxpayer | `POST /api/auth/register` or `/register-with-id` | Forces `role = 'taxpayer'`; validates unique `email` & `tin`; optional National/Fayda ID upload | Writes `users`, `taxpayer_records`, `audit_logs`, returns 7-day JWT |
| **2. Application Submission** | Taxpayer | `POST /api/v2/applications` | Checks duplicate active app with same `purpose`; assigns `TCC-ETH-<YEAR>-<id>`; `status = SUBMITTED`; `payment_status = PENDING \| NOT_REQUIRED` | Saves up to 5 docs, logs `application_history`, notifies regional `tax_officer` & `regional_admin` |
| **3. Assignment & Initial Review** | Regional/Federal/Super Admin; Tax Officer/Inspector | `POST .../assign`, `POST .../initial-review`, `POST .../resubmit` | Assigns staff IDs; initial review transitions to `UNDER_INITIAL_REVIEW`, `CORRECTION_REQUIRED` (comment required), or `ACCEPTED_FOR_ASSESSMENT`. Taxpayer resubmits to `RESUBMITTED`. | Appends `application_history`, notifies taxpayer/staff, writes `audit_logs` |
| **4. Tax Assessment** | Tax Officer / Inspector | `POST .../assess` | Records `tax_assessments` (`CLEAR`, `OUTSTANDING_TAX`, `UNDER_INVESTIGATION`, `ADDITIONAL_DOCUMENTS_REQUIRED`). Updates `payment_amount` if `OUTSTANDING_TAX > 0`. Advances to `PENDING_APPROVAL` if `CLEAR` and payment `VERIFIED`/`NOT_REQUIRED`. | Appends `application_history`, notifies taxpayer, writes `audit_logs` |
| **5. Payment Evidence & Finance Verification** | Taxpayer (5a); Finance Officer (5b) | `POST .../payment-evidence`, `POST .../verify-payment` | Upload creates `tax_payments` and sets `payment_status = 'SUBMITTED'` (**never** auto-verified). Finance Officer sets `VERIFIED` or `REJECTED` (reason mandatory if rejected). If `VERIFIED` & `CLEAR`, sets `PENDING_APPROVAL`. | Notifies Finance Officer on upload; notifies taxpayer & Approval Officer on verification; writes `audit_logs` |
| **6. Final Review & Approval** | Approval Officer | `POST .../decision` | Supports `APPROVED`, `REJECTED`, `RETURNED_FOR_REVIEW`. Rejection/return require non-empty `reason`. `APPROVED` requires `assessment_outcome === 'CLEAR'` and `payment_status IN ('VERIFIED', 'NOT_REQUIRED')`. | Records `approval_records` & `application_history` |
| **7. Certificate Issuance** | System (on Stage 6 `APPROVED`) | Automatic inside `/decision` | Generates `tcc_number`, 24-char uppercase SHA-256 `verification_hash`, `issue_date`, `expiry_date` (`+certificate_validity_months`, default 6). Downloadable as EN/AM PDF with QR code via `/api/v2/certificates/:id/pdf`. | If `renewal_of_certificate_id` set, marks prior cert `REPLACED` & sets `replaced_by_id` |
| **8. Public Verification** | Public / Third Party | `GET /api/public/verify-certificate/:tccNumber` | Computes effective status (`ACTIVE`, `EXPIRED`, `REVOKED`, `REPLACED`). Masks TIN; omits email/phone/ID numbers. | Writes `certificate_verification_logs` |
| **9. Expiration, Renewal & Revocation** | Taxpayer / Approval & Admin Officers | `NewApplicationPage` (`?renew=<certId>`), `POST /api/v2/certificates/:id/revoke` | Expiring certificates (`<= renewal_window_days`, default 30) flagged `EXPIRING_SOON`. Admins/Approval Officers can revoke with mandatory `reason`. | Notifies taxpayer on revocation; logs `REVOKE_CERTIFICATE` audit |

---

## 8.3 Supporting Tax & Account Workflows

1. **Password Recovery Workflow**:
   - User submits email at `/forgot-password` -> `POST /api/auth/forgot-password` stores 1-hour `reset_token` -> User submits token + new password at `/reset-password` -> `POST /api/auth/reset-password` hashes new password and clears token.
2. **Tax Calculation & Forecasting Workflow**:
   - **Tax Calculator (`/tax/calculator`)**: Queries `/api/tax/tax-types` and `/api/tax/calculate` using historical growth (10%), Ethiopian progressive annual income brackets (`0%` to `35%`), VAT (`15%`), or Business Profit (`30%`).
   - **Tax Predictions (`/tax/predict`)**: Queries `/api/tax-prediction/sector-benchmarks`, `/regional-comparison`, and runs interactive projections (`POST /api/tax-prediction/predict`), payment plan optimization (`POST /optimize-payment-plan`), and inflation impact (`POST /inflation-impact`).
