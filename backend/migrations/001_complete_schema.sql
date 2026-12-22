-- ============================================================================
-- Ethiopian Tax Clearance Management System - Complete PostgreSQL Schema
-- Migration 001: Core Tables, RBAC, Ethiopian Admin Structure, 9-Stage Workflow
-- ============================================================================

-- 1. RBAC Tables
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    name_am VARCHAR(150),
    description TEXT,
    scope_level VARCHAR(20) CHECK (scope_level IN ('national', 'regional', 'office', 'own')) NOT NULL,
    is_system BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS permissions (
    id SERIAL PRIMARY KEY,
    code VARCHAR(100) UNIQUE NOT NULL,
    resource VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- 2. Ethiopian Administrative Hierarchy
CREATE TABLE IF NOT EXISTS regions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) UNIQUE NOT NULL,
    name_am VARCHAR(150),
    name_om VARCHAR(150),
    name_so VARCHAR(150),
    code VARCHAR(20) UNIQUE NOT NULL,
    capital VARCHAR(150),
    population INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS zones (
    id SERIAL PRIMARY KEY,
    region_id INTEGER NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    name_am VARCHAR(150),
    code VARCHAR(30) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS woredas (
    id SERIAL PRIMARY KEY,
    region_id INTEGER NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
    zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL,
    name VARCHAR(150) NOT NULL,
    name_am VARCHAR(150),
    code VARCHAR(30) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS towns (
    id SERIAL PRIMARY KEY,
    region_id INTEGER NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    name_am VARCHAR(150),
    name_om VARCHAR(150),
    name_so VARCHAR(150),
    code VARCHAR(30) UNIQUE NOT NULL,
    zone VARCHAR(100),
    woreda VARCHAR(100),
    population INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tax_offices (
    id SERIAL PRIMARY KEY,
    region_id INTEGER NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
    zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL,
    woreda_id INTEGER REFERENCES woredas(id) ON DELETE SET NULL,
    town_id INTEGER REFERENCES towns(id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    name_am VARCHAR(200),
    code VARCHAR(40) UNIQUE NOT NULL,
    office_level VARCHAR(30) CHECK (office_level IN ('federal', 'regional', 'zonal', 'woreda', 'branch')) DEFAULT 'branch',
    address VARCHAR(255),
    phone VARCHAR(30),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Users & Role Assignments
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    tin VARCHAR(50) UNIQUE NOT NULL,
    fayda_number VARCHAR(64),
    national_id_number VARCHAR(64),
    national_id_file_path VARCHAR(500),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30),
    business_name VARCHAR(255),
    business_type VARCHAR(100) DEFAULT 'General Trade',
    taxpayer_category VARCHAR(30) CHECK (taxpayer_category IN ('INDIVIDUAL', 'BUSINESS')) DEFAULT 'BUSINESS',
    role VARCHAR(50) NOT NULL DEFAULT 'taxpayer',
    role_id INTEGER REFERENCES roles(id) ON DELETE SET NULL,
    is_super_admin BOOLEAN DEFAULT false,
    region_id INTEGER REFERENCES regions(id) ON DELETE SET NULL,
    town_id INTEGER REFERENCES towns(id) ON DELETE SET NULL,
    tax_office_id INTEGER REFERENCES tax_offices(id) ON DELETE SET NULL,
    tax_target DECIMAL(15,2) DEFAULT 0,
    last_year_tax_amount DECIMAL(15,2) DEFAULT 0,
    verification_status VARCHAR(30) DEFAULT 'pending',
    email_verified BOOLEAN DEFAULT false,
    verification_token VARCHAR(128),
    reset_token VARCHAR(128),
    reset_token_expires TIMESTAMP,
    preferred_language VARCHAR(10) DEFAULT 'en',
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_roles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    region_id INTEGER REFERENCES regions(id) ON DELETE SET NULL,
    tax_office_id INTEGER REFERENCES tax_offices(id) ON DELETE SET NULL,
    assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true
);

-- 4. Taxpayer Profiles, Documents & Tax Configuration
CREATE TABLE IF NOT EXISTS taxpayers (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tin VARCHAR(50) UNIQUE NOT NULL,
    taxpayer_category VARCHAR(30) CHECK (taxpayer_category IN ('INDIVIDUAL', 'BUSINESS')) DEFAULT 'BUSINESS',
    business_sector VARCHAR(120),
    trade_license_number VARCHAR(100),
    registered_office_id INTEGER REFERENCES tax_offices(id) ON DELETE SET NULL,
    registration_status VARCHAR(30) CHECK (registration_status IN ('PENDING', 'VERIFIED', 'SUSPENDED')) DEFAULT 'PENDING',
    verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS taxpayer_records (
    id SERIAL PRIMARY KEY,
    tin VARCHAR(50) UNIQUE NOT NULL,
    has_filed_returns BOOLEAN DEFAULT false,
    has_paid_taxes BOOLEAN DEFAULT false,
    outstanding_balance DECIMAL(15,2) DEFAULT 0.00,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS taxpayer_documents (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    document_type VARCHAR(80) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    mime_type VARCHAR(100),
    file_size INTEGER,
    verification_status VARCHAR(30) DEFAULT 'PENDING',
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tax_types (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    name_am VARCHAR(150),
    code VARCHAR(30) UNIQUE NOT NULL,
    description TEXT,
    default_rate DECIMAL(6,2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS tax_brackets (
    id SERIAL PRIMARY KEY,
    tax_type_id INTEGER REFERENCES tax_types(id) ON DELETE CASCADE,
    min_income DECIMAL(15,2) NOT NULL,
    max_income DECIMAL(15,2),
    tax_rate DECIMAL(5,2) NOT NULL,
    fixed_amount DECIMAL(15,2) DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS tax_categories (
    id SERIAL PRIMARY KEY,
    town_id INTEGER REFERENCES towns(id) ON DELETE CASCADE,
    category_code VARCHAR(30) NOT NULL,
    category_name VARCHAR(150) NOT NULL,
    min_income DECIMAL(15,2) DEFAULT 0,
    max_income DECIMAL(15,2),
    formula TEXT,
    requires_review BOOLEAN DEFAULT true,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS tax_obligations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tax_type_id INTEGER REFERENCES tax_types(id) ON DELETE SET NULL,
    tax_year INTEGER NOT NULL,
    assessed_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    paid_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    due_date DATE,
    status VARCHAR(30) CHECK (status IN ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE', 'WAIVED')) DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. TCC Applications & 9-Stage Workflow Tables
CREATE TABLE IF NOT EXISTS tcc_applications (
    id SERIAL PRIMARY KEY,
    application_number VARCHAR(60) UNIQUE NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    taxpayer_category VARCHAR(30) CHECK (taxpayer_category IN ('INDIVIDUAL', 'BUSINESS')) DEFAULT 'BUSINESS',
    purpose VARCHAR(150) NOT NULL,
    notes TEXT,
    region_id INTEGER REFERENCES regions(id) ON DELETE SET NULL,
    town_id INTEGER REFERENCES towns(id) ON DELETE SET NULL,
    tax_office_id INTEGER REFERENCES tax_offices(id) ON DELETE SET NULL,
    status VARCHAR(40) CHECK (status IN (
        'SUBMITTED', 'UNDER_INITIAL_REVIEW', 'CORRECTION_REQUIRED', 'RESUBMITTED',
        'ACCEPTED_FOR_ASSESSMENT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'RETURNED_FOR_REVIEW'
    )) NOT NULL DEFAULT 'SUBMITTED',
    payment_status VARCHAR(30) CHECK (payment_status IN (
        'NOT_REQUIRED', 'PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED'
    )) NOT NULL DEFAULT 'PENDING',
    assessment_outcome VARCHAR(40) CHECK (assessment_outcome IN (
        'CLEAR', 'OUTSTANDING_TAX', 'UNDER_INVESTIGATION', 'ADDITIONAL_DOCUMENTS_REQUIRED'
    )),
    payment_id INTEGER,
    payment_amount DECIMAL(15,2) DEFAULT 0.00,
    payment_channel VARCHAR(80),
    payment_reference VARCHAR(120),
    payment_date TIMESTAMP,
    assigned_officer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    assigned_inspector_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    assigned_finance_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    assigned_approver_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    correction_notes TEXT,
    rejection_reason TEXT,
    renewal_of_certificate_id INTEGER,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMP,
    approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS application_documents (
    id SERIAL PRIMARY KEY,
    application_id INTEGER NOT NULL REFERENCES tcc_applications(id) ON DELETE CASCADE,
    uploaded_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    document_type VARCHAR(80) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    mime_type VARCHAR(100),
    file_size INTEGER,
    is_verified BOOLEAN DEFAULT false,
    verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS application_assignments (
    id SERIAL PRIMARY KEY,
    application_id INTEGER NOT NULL REFERENCES tcc_applications(id) ON DELETE CASCADE,
    assigned_to INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_stage VARCHAR(40) NOT NULL,
    notes TEXT,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS application_history (
    id SERIAL PRIMARY KEY,
    application_id INTEGER NOT NULL REFERENCES tcc_applications(id) ON DELETE CASCADE,
    actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(255),
    actor_role VARCHAR(50),
    from_status VARCHAR(40),
    to_status VARCHAR(40) NOT NULL,
    action VARCHAR(100) NOT NULL,
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tax_assessments (
    id SERIAL PRIMARY KEY,
    application_id INTEGER NOT NULL REFERENCES tcc_applications(id) ON DELETE CASCADE,
    officer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outcome VARCHAR(40) CHECK (outcome IN (
        'CLEAR', 'OUTSTANDING_TAX', 'UNDER_INVESTIGATION', 'ADDITIONAL_DOCUMENTS_REQUIRED'
    )) NOT NULL,
    outstanding_amount DECIMAL(15,2) DEFAULT 0.00,
    obligations_checked BOOLEAN DEFAULT true,
    findings TEXT NOT NULL,
    evidence_notes TEXT,
    assessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tax_payments (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    application_id INTEGER REFERENCES tcc_applications(id) ON DELETE SET NULL,
    tax_type_id INTEGER REFERENCES tax_types(id) ON DELETE SET NULL,
    region_id INTEGER REFERENCES regions(id) ON DELETE SET NULL,
    town_id INTEGER REFERENCES towns(id) ON DELETE SET NULL,
    paid_amount DECIMAL(15,2) NOT NULL,
    payment_channel VARCHAR(80),
    transaction_reference VARCHAR(120),
    receipt_file_path VARCHAR(500),
    payment_status VARCHAR(30) DEFAULT 'SUBMITTED',
    payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_verifications (
    id SERIAL PRIMARY KEY,
    payment_id INTEGER REFERENCES tax_payments(id) ON DELETE CASCADE,
    application_id INTEGER NOT NULL REFERENCES tcc_applications(id) ON DELETE CASCADE,
    finance_officer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    decision VARCHAR(30) CHECK (decision IN ('VERIFIED', 'REJECTED')) NOT NULL,
    notes TEXT,
    verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS approval_records (
    id SERIAL PRIMARY KEY,
    application_id INTEGER NOT NULL REFERENCES tcc_applications(id) ON DELETE CASCADE,
    approval_officer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    decision VARCHAR(30) CHECK (decision IN ('APPROVED', 'REJECTED', 'RETURNED_FOR_REVIEW')) NOT NULL,
    reason TEXT,
    decided_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Certificates, Verification, Notifications, Audit & Settings
CREATE TABLE IF NOT EXISTS issued_certificates (
    id SERIAL PRIMARY KEY,
    application_id INTEGER NOT NULL REFERENCES tcc_applications(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tcc_number VARCHAR(100) UNIQUE NOT NULL,
    verification_hash VARCHAR(128) NOT NULL,
    issue_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    status VARCHAR(30) CHECK (status IN ('ACTIVE', 'EXPIRED', 'REVOKED', 'REPLACED')) DEFAULT 'ACTIVE',
    issuing_authority VARCHAR(255) NOT NULL,
    region_id INTEGER REFERENCES regions(id) ON DELETE SET NULL,
    tax_office_id INTEGER REFERENCES tax_offices(id) ON DELETE SET NULL,
    issued_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    revoked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    revoked_at TIMESTAMP,
    revocation_reason TEXT,
    replaced_by_id INTEGER REFERENCES issued_certificates(id) ON DELETE SET NULL,
    language VARCHAR(10) DEFAULT 'en',
    pdf_file_path VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS certificate_verification_logs (
    id SERIAL PRIMARY KEY,
    certificate_id INTEGER REFERENCES issued_certificates(id) ON DELETE SET NULL,
    tcc_number VARCHAR(100) NOT NULL,
    verifier_ip VARCHAR(64),
    verification_result VARCHAR(30) NOT NULL,
    verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    title_am VARCHAR(200),
    message TEXT NOT NULL,
    message_am TEXT,
    type VARCHAR(40) DEFAULT 'workflow',
    resource_type VARCHAR(50),
    resource_id INTEGER,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_audit_log (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_email VARCHAR(255),
    actor_role VARCHAR(50),
    action VARCHAR(120) NOT NULL,
    resource_type VARCHAR(60) NOT NULL,
    resource_id VARCHAR(60),
    region_id INTEGER REFERENCES regions(id) ON DELETE SET NULL,
    details JSONB,
    ip_address VARCHAR(64),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(100) PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS government_stamps (
    id SERIAL PRIMARY KEY,
    level VARCHAR(30) NOT NULL,
    region_id INTEGER REFERENCES regions(id) ON DELETE SET NULL,
    town_id INTEGER REFERENCES towns(id) ON DELETE SET NULL,
    stamp_image_path VARCHAR(500),
    signature_path VARCHAR(500),
    is_approved BOOLEAN DEFAULT false,
    uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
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
