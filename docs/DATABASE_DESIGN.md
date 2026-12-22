# 5. Database Design and Entity-Relationship Diagram (ERD)

**Document Version:** 2.0  
**Related:** [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | [INSTALLATION_AND_CONFIGURATION.md](./INSTALLATION_AND_CONFIGURATION.md) | [KNOWN_ISSUES_AND_LIMITATIONS.md](./KNOWN_ISSUES_AND_LIMITATIONS.md)

---

## 5.1 Database Architecture Overview

The repository contains two persistence definitions:
1. **Primary Relational Schema (`backend/migrations/001_complete_schema.sql` & `002_seed_ethiopia_data.sql`)**: Defines **31 PostgreSQL tables**, foreign keys, `CHECK` constraints, and **12 explicit performance indexes** (plus PK/UNIQUE indexes).
2. **File-Backed Fallback Repository (`backend/services/store.js` -> `backend/data/etax-store.json`)**: Provides 29 in-memory/JSON collections used automatically when PostgreSQL is unavailable and used directly by `/api/v2/*` workflow and admin routes (`routes/workflow.js`, `routes/v2Admin.js`).
3. **Legacy Baseline Script (`backend/scripts/create-tables.sql`)**: Outdated 4-table script (`users`, `taxpayer_records`, `tcc_applications`, `issued_certificates`) kept only for historical reference; **do not use for new deployments**.

---

## 5.2 Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    REGIONS ||--o{ ZONES : contains
    REGIONS ||--o{ WOREDAS : contains
    ZONES ||--o{ WOREDAS : contains
    REGIONS ||--o{ TOWNS : contains
    REGIONS ||--o{ TAX_OFFICES : operates
    ZONES ||--o{ TAX_OFFICES : hosts
    WOREDAS ||--o{ TAX_OFFICES : hosts
    TOWNS ||--o{ TAX_OFFICES : hosts

    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : mapped_to
    ROLES ||--o{ USERS : default_role
    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : defines

    REGIONS ||--o{ USERS : jurisdiction
    TOWNS ||--o{ USERS : jurisdiction
    TAX_OFFICES ||--o{ USERS : assigned_office

    USERS ||--o| TAXPAYERS : profile
    USERS ||--o{ TAXPAYER_DOCUMENTS : uploads
    TAX_TYPES ||--o{ TAX_BRACKETS : defines
    TOWNS ||--o{ TAX_CATEGORIES : configures
    USERS ||--o{ TAX_OBLIGATIONS : owes
    TAX_TYPES ||--o{ TAX_OBLIGATIONS : categorizes

    USERS ||--o{ TCC_APPLICATIONS : submits
    REGIONS ||--o{ TCC_APPLICATIONS : scoped_to
    TAX_OFFICES ||--o{ TCC_APPLICATIONS : processed_by
    TCC_APPLICATIONS ||--o{ APPLICATION_DOCUMENTS : attaches
    TCC_APPLICATIONS ||--o{ APPLICATION_ASSIGNMENTS : routes
    TCC_APPLICATIONS ||--o{ APPLICATION_HISTORY : audits
    TCC_APPLICATIONS ||--o{ TAX_ASSESSMENTS : evaluated_in
    TCC_APPLICATIONS ||--o{ TAX_PAYMENTS : funded_by
    TAX_PAYMENTS ||--o{ PAYMENT_VERIFICATIONS : verified_by
    TCC_APPLICATIONS ||--o{ APPROVAL_RECORDS : decided_in
    TCC_APPLICATIONS ||--o{ ISSUED_CERTIFICATES : produces

    ISSUED_CERTIFICATES ||--o{ CERTIFICATE_VERIFICATION_LOGS : tracks
    ISSUED_CERTIFICATES o|--o| ISSUED_CERTIFICATES : replaced_by
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ SYSTEM_AUDIT_LOG : triggers
```

---

## 5.3 Complete Table Reference (`backend/migrations/001_complete_schema.sql`)

### Group 1: Identity & RBAC

#### 1. `roles`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` | |
| `code` | `VARCHAR(50)` | `UNIQUE NOT NULL` | e.g., `super_admin`, `tax_officer`, `taxpayer` |
| `name` | `VARCHAR(100)` | `NOT NULL` | English role title |
| `name_am` | `VARCHAR(150)` | | Amharic role title |
| `description` | `TEXT` | | |
| `scope_level` | `VARCHAR(20)` | `NOT NULL CHECK (scope_level IN ('national', 'regional', 'office', 'own'))` | Jurisdictional boundary |
| `is_system` | `BOOLEAN` | `DEFAULT true` | |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | |

#### 2. `permissions`
| Column | Type | Constraints |
|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` |
| `code` | `VARCHAR(100)` | `UNIQUE NOT NULL` |
| `resource` | `VARCHAR(50)` | `NOT NULL` |
| `action` | `VARCHAR(50)` | `NOT NULL` |
| `description` | `TEXT` | |

#### 3. `role_permissions`
| Column | Type | Constraints |
|---|---|---|
| `role_id` | `INTEGER` | `NOT NULL REFERENCES roles(id) ON DELETE CASCADE` |
| `permission_id` | `INTEGER` | `NOT NULL REFERENCES permissions(id) ON DELETE CASCADE` |
| *Composite PK* | | `PRIMARY KEY (role_id, permission_id)` |

#### 4. `users`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` | |
| `full_name` | `VARCHAR(255)` | `NOT NULL` | |
| `tin` | `VARCHAR(50)` | `UNIQUE NOT NULL` | Taxpayer Identification Number |
| `fayda_number` | `VARCHAR(64)` | | Ethiopian National Digital ID |
| `national_id_number` | `VARCHAR(64)` | | |
| `national_id_file_path` | `VARCHAR(500)` | | Path in `uploads/ids/` |
| `email` | `VARCHAR(255)` | `UNIQUE NOT NULL` | Stored normalized lowercase |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | `bcryptjs` hash |
| `phone` | `VARCHAR(30)` | | |
| `business_name` | `VARCHAR(255)` | | |
| `business_type` | `VARCHAR(100)` | `DEFAULT 'General Trade'` | |
| `taxpayer_category` | `VARCHAR(30)` | `CHECK (taxpayer_category IN ('INDIVIDUAL', 'BUSINESS')) DEFAULT 'BUSINESS'` | |
| `role` | `VARCHAR(50)` | `NOT NULL DEFAULT 'taxpayer'` | Primary role code |
| `role_id` | `INTEGER` | `REFERENCES roles(id) ON DELETE SET NULL` | |
| `is_super_admin` | `BOOLEAN` | `DEFAULT false` | Elevates effective role to `super_admin` |
| `region_id` | `INTEGER` | `REFERENCES regions(id) ON DELETE SET NULL` | |
| `town_id` | `INTEGER` | `REFERENCES towns(id) ON DELETE SET NULL` | |
| `tax_office_id` | `INTEGER` | `REFERENCES tax_offices(id) ON DELETE SET NULL` | |
| `tax_target` | `DECIMAL(15,2)` | `DEFAULT 0` | |
| `last_year_tax_amount` | `DECIMAL(15,2)` | `DEFAULT 0` | |
| `verification_status` | `VARCHAR(30)` | `DEFAULT 'pending'` | |
| `email_verified` | `BOOLEAN` | `DEFAULT false` | |
| `verification_token` | `VARCHAR(128)` | | |
| `reset_token` | `VARCHAR(128)` | | 24-byte hex reset token |
| `reset_token_expires` | `TIMESTAMP` | | |
| `preferred_language` | `VARCHAR(10)` | `DEFAULT 'en'` | `en` or `am` |
| `is_active` | `BOOLEAN` | `DEFAULT true` | Deactivated accounts blocked with `403` |
| `last_login` | `TIMESTAMP` | | |
| `created_at`, `updated_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | |

#### 5. `user_roles`
| Column | Type | Constraints |
|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` |
| `user_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `role_id` | `INTEGER` | `NOT NULL REFERENCES roles(id) ON DELETE CASCADE` |
| `region_id` | `INTEGER` | `REFERENCES regions(id) ON DELETE SET NULL` |
| `tax_office_id` | `INTEGER` | `REFERENCES tax_offices(id) ON DELETE SET NULL` |
| `assigned_by` | `INTEGER` | `REFERENCES users(id) ON DELETE SET NULL` |
| `assigned_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` |
| `is_active` | `BOOLEAN` | `DEFAULT true` |

---

### Group 2: Ethiopian Administrative Hierarchy

#### 6. `regions`
| Column | Type | Constraints |
|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` |
| `name` | `VARCHAR(150)` | `UNIQUE NOT NULL` |
| `name_am`, `name_om`, `name_so` | `VARCHAR(150)` | Multilingual names |
| `code` | `VARCHAR(20)` | `UNIQUE NOT NULL` (`AA`, `DD`, `AF`, `AM`, `BG`, `CE`, `GM`, `HR`, `OR`, `SD`, `SM`, `SE`, `SW`, `TG`) |
| `capital` | `VARCHAR(150)` | |
| `population` | `INTEGER` | `DEFAULT 0` |
| `is_active` | `BOOLEAN` | `DEFAULT true` |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` |

#### 7. `zones`
- `id (PK)`, `region_id (FK -> regions ON DELETE CASCADE)`, `name (NOT NULL)`, `name_am`, `code (UNIQUE NOT NULL)`, `is_active (DEFAULT true)`, `created_at`.

#### 8. `woredas`
- `id (PK)`, `region_id (FK -> regions ON DELETE CASCADE)`, `zone_id (FK -> zones ON DELETE SET NULL)`, `name (NOT NULL)`, `name_am`, `code (UNIQUE NOT NULL)`, `is_active (DEFAULT true)`, `created_at`.

#### 9. `towns`
- `id (PK)`, `region_id (FK -> regions ON DELETE CASCADE)`, `name (NOT NULL)`, `name_am`, `name_om`, `name_so`, `code (UNIQUE NOT NULL)`, `zone`, `woreda`, `population (DEFAULT 0)`, `is_active (DEFAULT true)`, `created_at`.

#### 10. `tax_offices`
| Column | Type | Constraints |
|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` |
| `region_id` | `INTEGER` | `NOT NULL REFERENCES regions(id) ON DELETE CASCADE` |
| `zone_id` | `INTEGER` | `REFERENCES zones(id) ON DELETE SET NULL` |
| `woreda_id` | `INTEGER` | `REFERENCES woredas(id) ON DELETE SET NULL` |
| `town_id` | `INTEGER` | `REFERENCES towns(id) ON DELETE SET NULL` |
| `name` | `VARCHAR(200)` | `NOT NULL` |
| `name_am` | `VARCHAR(200)` | |
| `code` | `VARCHAR(40)` | `UNIQUE NOT NULL` |
| `office_level` | `VARCHAR(30)` | `CHECK (office_level IN ('federal', 'regional', 'zonal', 'woreda', 'branch')) DEFAULT 'branch'` |
| `address`, `phone` | `VARCHAR` | |
| `is_active` | `BOOLEAN` | `DEFAULT true` |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` |

---

### Group 3: Taxpayer Profiles, Documents & Tax Configuration

#### 11. `taxpayers`
- `id (PK)`, `user_id (UNIQUE NOT NULL FK -> users ON DELETE CASCADE)`, `tin (UNIQUE NOT NULL)`, `taxpayer_category CHECK ('INDIVIDUAL', 'BUSINESS')`, `business_sector`, `trade_license_number`, `registered_office_id (FK -> tax_offices ON DELETE SET NULL)`, `registration_status CHECK ('PENDING', 'VERIFIED', 'SUSPENDED')`, `verified_by (FK -> users)`, `verified_at`, `created_at`, `updated_at`.

#### 12. `taxpayer_records`
- `id (PK)`, `tin (UNIQUE NOT NULL)`, `has_filed_returns (DEFAULT false)`, `has_paid_taxes (DEFAULT false)`, `outstanding_balance (DECIMAL(15,2) DEFAULT 0.00)`, `last_updated`.

#### 13. `taxpayer_documents`
- `id (PK)`, `user_id (NOT NULL FK -> users ON DELETE CASCADE)`, `document_type (NOT NULL)`, `file_name (NOT NULL)`, `file_path (NOT NULL)`, `mime_type`, `file_size`, `verification_status (DEFAULT 'PENDING')`, `uploaded_at`.

#### 14. `tax_types`
- `id (PK)`, `name (NOT NULL)`, `name_am`, `code (UNIQUE NOT NULL)`, `description`, `default_rate (DECIMAL(6,2) DEFAULT 0.00)`, `is_active (DEFAULT true)`.

#### 15. `tax_brackets`
- `id (PK)`, `tax_type_id (FK -> tax_types ON DELETE CASCADE)`, `min_income (NOT NULL)`, `max_income`, `tax_rate (NOT NULL)`, `fixed_amount (DEFAULT 0.00)`.

#### 16. `tax_categories`
- `id (PK)`, `town_id (FK -> towns ON DELETE CASCADE)`, `category_code (NOT NULL)`, `category_name (NOT NULL)`, `min_income (DEFAULT 0)`, `max_income`, `formula`, `requires_review (DEFAULT true)`, `is_active (DEFAULT true)`.

#### 17. `tax_obligations`
- `id (PK)`, `user_id (NOT NULL FK -> users ON DELETE CASCADE)`, `tax_type_id (FK -> tax_types ON DELETE SET NULL)`, `tax_year (NOT NULL)`, `assessed_amount (DEFAULT 0.00)`, `paid_amount (DEFAULT 0.00)`, `due_date (DATE)`, `status CHECK ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE', 'WAIVED')`, `created_at`.

---

### Group 4: 9-Stage TCC Workflow Tables

#### 18. `tcc_applications`
| Column | Type | Constraints |
|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` |
| `application_number` | `VARCHAR(60)` | `UNIQUE NOT NULL` |
| `user_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `taxpayer_category` | `VARCHAR(30)` | `CHECK (taxpayer_category IN ('INDIVIDUAL', 'BUSINESS')) DEFAULT 'BUSINESS'` |
| `purpose` | `VARCHAR(150)` | `NOT NULL` |
| `notes` | `TEXT` | |
| `region_id`, `town_id`, `tax_office_id` | `INTEGER` | `REFERENCES regions/towns/tax_offices ON DELETE SET NULL` |
| `status` | `VARCHAR(40)` | `NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'UNDER_INITIAL_REVIEW', 'CORRECTION_REQUIRED', 'RESUBMITTED', 'ACCEPTED_FOR_ASSESSMENT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'RETURNED_FOR_REVIEW'))` |
| `payment_status` | `VARCHAR(30)` | `NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('NOT_REQUIRED', 'PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED'))` |
| `assessment_outcome` | `VARCHAR(40)` | `CHECK (assessment_outcome IN ('CLEAR', 'OUTSTANDING_TAX', 'UNDER_INVESTIGATION', 'ADDITIONAL_DOCUMENTS_REQUIRED'))` |
| `payment_id`, `payment_amount`, `payment_channel`, `payment_reference`, `payment_date` | Mixed | Payment linkage fields |
| `assigned_officer_id`, `assigned_inspector_id`, `assigned_finance_id`, `assigned_approver_id` | `INTEGER` | `REFERENCES users(id) ON DELETE SET NULL` |
| `correction_notes`, `rejection_reason` | `TEXT` | |
| `renewal_of_certificate_id` | `INTEGER` | Link to prior certificate on renewal |
| `submitted_at`, `reviewed_by`, `reviewed_at`, `approved_by`, `approved_at`, `updated_at` | Timestamps/FKs | |

#### 19. `application_documents`
- `id (PK)`, `application_id (FK -> tcc_applications ON DELETE CASCADE)`, `uploaded_by (FK -> users ON DELETE CASCADE)`, `document_type`, `file_name`, `file_path`, `mime_type`, `file_size`, `is_verified (DEFAULT false)`, `verified_by (FK -> users)`, `uploaded_at`.

#### 20. `application_assignments`
- `id (PK)`, `application_id (FK -> tcc_applications ON DELETE CASCADE)`, `assigned_to (FK -> users ON DELETE CASCADE)`, `assigned_by (FK -> users ON DELETE CASCADE)`, `role_stage`, `notes`, `assigned_at`, `is_active (DEFAULT true)`.

#### 21. `application_history`
- `id (PK)`, `application_id (FK -> tcc_applications ON DELETE CASCADE)`, `actor_id (FK -> users ON DELETE SET NULL)`, `actor_name`, `actor_role`, `from_status`, `to_status (NOT NULL)`, `action (NOT NULL)`, `comment`, `created_at`.

#### 22. `tax_assessments`
- `id (PK)`, `application_id (FK -> tcc_applications ON DELETE CASCADE)`, `officer_id (FK -> users ON DELETE CASCADE)`, `outcome CHECK ('CLEAR', 'OUTSTANDING_TAX', 'UNDER_INVESTIGATION', 'ADDITIONAL_DOCUMENTS_REQUIRED')`, `outstanding_amount (DEFAULT 0.00)`, `obligations_checked (DEFAULT true)`, `findings (NOT NULL)`, `evidence_notes`, `assessed_at`.

#### 23. `tax_payments`
- `id (PK)`, `user_id (FK -> users ON DELETE CASCADE)`, `application_id (FK -> tcc_applications ON DELETE SET NULL)`, `tax_type_id (FK -> tax_types ON DELETE SET NULL)`, `region_id`, `town_id`, `paid_amount (DECIMAL(15,2) NOT NULL)`, `payment_channel`, `transaction_reference`, `receipt_file_path`, `payment_status (DEFAULT 'SUBMITTED')`, `payment_date`, `created_at`.

#### 24. `payment_verifications`
- `id (PK)`, `payment_id (FK -> tax_payments ON DELETE CASCADE)`, `application_id (FK -> tcc_applications ON DELETE CASCADE)`, `finance_officer_id (FK -> users ON DELETE CASCADE)`, `decision CHECK ('VERIFIED', 'REJECTED')`, `notes`, `verified_at`.

#### 25. `approval_records`
- `id (PK)`, `application_id (FK -> tcc_applications ON DELETE CASCADE)`, `approval_officer_id (FK -> users ON DELETE CASCADE)`, `decision CHECK ('APPROVED', 'REJECTED', 'RETURNED_FOR_REVIEW')`, `reason`, `decided_at`.

---

### Group 5: Certificates, Verification, Notifications, Audit & Settings

#### 26. `issued_certificates`
- `id (PK)`, `application_id (FK -> tcc_applications ON DELETE CASCADE)`, `user_id (FK -> users ON DELETE CASCADE)`, `tcc_number (UNIQUE NOT NULL)`, `verification_hash (NOT NULL)`, `issue_date (DATE NOT NULL)`, `expiry_date (DATE NOT NULL)`, `status CHECK ('ACTIVE', 'EXPIRED', 'REVOKED', 'REPLACED') DEFAULT 'ACTIVE'`, `issuing_authority (NOT NULL)`, `region_id`, `tax_office_id`, `issued_by`, `revoked_by`, `revoked_at`, `revocation_reason`, `replaced_by_id (self-FK -> issued_certificates)`, `language (DEFAULT 'en')`, `pdf_file_path`, `created_at`.

#### 27. `certificate_verification_logs`
- `id (PK)`, `certificate_id (FK -> issued_certificates ON DELETE SET NULL)`, `tcc_number (NOT NULL)`, `verifier_ip`, `verification_result (NOT NULL)`, `verified_at`.

#### 28. `notifications`
- `id (PK)`, `user_id (FK -> users ON DELETE CASCADE)`, `title (NOT NULL)`, `title_am`, `message (NOT NULL)`, `message_am`, `type (DEFAULT 'workflow')`, `resource_type`, `resource_id`, `is_read (DEFAULT false)`, `created_at`.

#### 29. `system_audit_log`
- `id (PK)`, `user_id (FK -> users ON DELETE SET NULL)`, `actor_email`, `actor_role`, `action (NOT NULL)`, `resource_type (NOT NULL)`, `resource_id`, `region_id (FK -> regions ON DELETE SET NULL)`, `details (JSONB)`, `ip_address`, `created_at`.

#### 30. `system_settings`
- `key (VARCHAR(100) PRIMARY KEY)`, `value (TEXT NOT NULL)`, `description`, `updated_by (FK -> users ON DELETE SET NULL)`, `updated_at`.

#### 31. `government_stamps`
- `id (PK)`, `level (NOT NULL)`, `region_id`, `town_id`, `stamp_image_path`, `signature_path`, `is_approved (DEFAULT false)`, `uploaded_by`, `created_at`.

---

## 5.4 Explicit Indexes (`001_complete_schema.sql`)

```sql
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_tin ON users(tin);
CREATE INDEX IF NOT EXISTS idx_users_region ON users(region_id);
CREATE INDEX IF NOT EXISTS idx_tcc_apps_user ON tcc_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_tcc_apps_status ON tcc_applications(status);
CREATE INDEX IF NOT EXISTS idx_tcc_apps_region ON tcc_applications(region_id);
CREATE INDEX IF NOT EXISTS idx_tcc_apps_office ON tcc_applications(tax_office_id);
CREATE INDEX IF NOT EXISTS idx_app_history_app ON application_history(application_id);
CREATE INDEX IF NOT EXISTS idx_certs_number ON issued_certificates(tcc_number);
CREATE INDEX IF NOT EXISTS idx_certs_status ON issued_certificates(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON system_audit_log(created_at DESC);
```

---

## 5.5 Schema Discrepancies (Seed / Legacy Routes vs `001_complete_schema.sql`)

For a clean commercial handover, note the following collections/tables referenced outside `001_complete_schema.sql`:
1. **Present in `backend/services/store.js` & `backend/config/database.js` fallback, missing from `001_complete_schema.sql`**:
   - `taxpayer_profiles`, `annual_tax_calculations`, `payment_methods`, `tax_periods`, `business_sectors`. (Note: `taxPrediction.js` creates `business_sectors` dynamically on first call if absent in PostgreSQL.)
2. **Referenced by legacy/unmigrated route modules, missing from `001_complete_schema.sql`**:
   - `admin_stamps`, `tax_calculations`, `taxpayer_messages`, `tax_reduction_requests`, `document_verification_queue`, `town_staff_roles`, `town_staff_assignments`, `tax_predictions`, `financial_declarations`, `economic_indicators`, `prediction_logs`, `tax_types_town`.

---

## 5.6 Safe SQL Installation & Export Instructions

### Installing Schema & Seed Data into PostgreSQL
```bash
# 1. Create target database (run as postgres superuser)
createdb taxclearance

# 2. Apply schema and Ethiopian seed data cleanly
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/001_complete_schema.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/002_seed_ethiopia_data.sql
```

### Safe Schema / Data Export (Excluding Passwords & Tokens)
```bash
# Export schema structure only (safe for version control)
pg_dump --schema-only --no-owner --no-privileges "$DATABASE_URL" > schema_backup.sql

# Export non-sensitive operational reference tables
pg_dump --data-only --inserts \
  -t regions -t zones -t woredas -t towns -t tax_offices \
  -t tax_types -t tax_brackets -t roles -t system_settings \
  "$DATABASE_URL" > reference_data_export.sql

# Safe sanitized export of user directory (omitting password_hash, reset_token, verification_token)
psql "$DATABASE_URL" -c "\COPY (SELECT id, full_name, tin, email, role, region_id, tax_office_id, is_active, created_at FROM users) TO 'users_sanitized.csv' CSV HEADER;"
```

### JSON Store Backup (Default Fallback Mode)
When running with `backend/data/etax-store.json`, back up the store file while stopped or via atomic copy, and strip `password_hash` / `reset_token` before sharing outside secure infrastructure.
