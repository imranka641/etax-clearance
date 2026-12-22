-- ============================================================================
-- Ethiopian Tax Clearance Management System - Seed Data
-- Migration 002: All 14 Ethiopian Regions, Tax Offices, RBAC Roles, Tax Brackets
-- ============================================================================

-- 1. All 14 Official Ethiopian Regions & Chartered Cities
INSERT INTO regions (id, name, name_am, code, capital, is_active) VALUES
(1, 'Addis Ababa', 'አዲስ አበባ', 'AA', 'Addis Ababa', true),
(2, 'Dire Dawa', 'ድሬዳዋ', 'DD', 'Dire Dawa', true),
(3, 'Afar', 'አፋር', 'AF', 'Semera', true),
(4, 'Amhara', 'አማራ', 'AM', 'Bahir Dar', true),
(5, 'Benishangul-Gumuz', 'ቤንሻንጉል ጉሙዝ', 'BG', 'Assosa', true),
(6, 'Central Ethiopia', 'ማዕከላዊ ኢትዮጵያ', 'CE', 'Hosaena', true),
(7, 'Gambela', 'ጋምቤላ', 'GM', 'Gambela', true),
(8, 'Harari', 'ሐረሪ', 'HR', 'Harar', true),
(9, 'Oromia', 'ኦሮሚያ', 'OR', 'Adama', true),
(10, 'Sidama', 'ሲዳማ', 'SD', 'Hawassa', true),
(11, 'Somali', 'ሶማሌ', 'SM', 'Jigjiga', true),
(12, 'South Ethiopia', 'ደቡብ ኢትዮጵያ', 'SE', 'Wolaita Sodo', true),
(13, 'Southwest Ethiopia Peoples'' Region', 'ደቡብ ምዕራብ ኢትዮጵያ', 'SW', 'Bonga', true),
(14, 'Tigray', 'ትግራይ', 'TG', 'Mekelle', true)
ON CONFLICT (code) DO NOTHING;

-- 2. RBAC Roles
INSERT INTO roles (code, name, name_am, description, scope_level) VALUES
('super_admin', 'Super Administrator', 'ከፍተኛ አስተዳዳሪ', 'Full national platform administration and configuration', 'national'),
('federal_admin', 'Federal Administrator', 'ፌዴራል አስተዳዳሪ', 'Federal oversight, escalated reviews, and national reporting', 'national'),
('regional_admin', 'Regional Tax Administrator', 'የክልል ግብር አስተዳዳሪ', 'Regional tax office, staff, and application management', 'regional'),
('tax_officer', 'Tax Officer', 'የግብር ኦፊሰር', 'Initial review, completeness check, and tax assessment', 'office'),
('tax_inspector', 'Tax Inspector / Reviewer', 'የግብር ኢንስፔክተር', 'Document inspection and assessment verification', 'office'),
('finance_officer', 'Finance Officer / Cashier', 'የፋይናንስ ኦፊሰር', 'Payment instruction and receipt verification', 'office'),
('approval_officer', 'Approval Officer', 'የማጽደቂያ ኦፊሰር', 'Final application decision and certificate authorization', 'office'),
('taxpayer', 'Taxpayer', 'ግብር ከፋይ', 'Taxpayer self-service portal for applications and certificates', 'own')
ON CONFLICT (code) DO NOTHING;

-- 3. Sample Zones & Tax Offices across Ethiopia
INSERT INTO towns (id, region_id, name, name_am, code, zone, woreda, is_active) VALUES
(1, 1, 'Bole Sub-City', 'ቦሌ ክፍለ ከተማ', 'AA-BL', 'Bole', 'Woreda 03', true),
(2, 1, 'Kirkos Sub-City', 'ቂርቆስ ክፍለ ከተማ', 'AA-KK', 'Kirkos', 'Woreda 02', true),
(3, 9, 'Adama', 'አዳማ', 'OR-AD', 'East Shewa', 'Adama Town', true),
(4, 4, 'Bahir Dar', 'ባህር ዳር', 'AM-BD', 'West Gojjam', 'Bahir Dar City', true),
(5, 10, 'Hawassa', 'ሀዋሳ', 'SD-HW', 'Hawassa', 'Hawassa City', true),
(6, 2, 'Dire Dawa City', 'ድሬዳዋ ከተማ', 'DD-CT', 'Dire Dawa', 'Kebele 01', true),
(7, 14, 'Mekelle', 'መቀሌ', 'TG-MK', 'Mekelle', 'Hawelti', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO tax_offices (id, region_id, town_id, name, name_am, code, office_level, address, phone, is_active) VALUES
(1, 1, 1, 'Addis Ababa Bole Revenue Branch', 'አዲስ አበባ ቦሌ ገቢዎች ቅርንጫፍ', 'MOR-AA-BOLE', 'branch', 'Bole Sub-City, Addis Ababa', '+251116670001', true),
(2, 1, 2, 'Addis Ababa Kirkos Revenue Branch', 'አዲስ አበባ ቂርቆስ ገቢዎች ቅርንጫፍ', 'MOR-AA-KIRKOS', 'branch', 'Kirkos Sub-City, Addis Ababa', '+251115500002', true),
(3, 9, 3, 'Oromia Adama Revenue Office', 'ኦሮሚያ አዳማ ገቢዎች ጽ/ቤት', 'MOR-OR-ADAMA', 'regional', 'Adama City Center', '+251221110003', true),
(4, 4, 4, 'Amhara Bahir Dar Revenue Office', 'አማራ ባህር ዳር ገቢዎች ጽ/ቤት', 'MOR-AM-BD', 'regional', 'Bahir Dar', '+251582200004', true),
(5, 10, 5, 'Sidama Hawassa Revenue Office', 'ሲዳማ ሀዋሳ ገቢዎች ጽ/ቤት', 'MOR-SD-HAWASSA', 'regional', 'Hawassa', '+251462200005', true),
(6, 2, 6, 'Dire Dawa Revenue Authority', 'ድሬዳዋ ገቢዎች ባለስልጣን', 'MOR-DD-MAIN', 'regional', 'Dire Dawa', '+251251110006', true),
(7, 14, 7, 'Tigray Mekelle Revenue Office', 'ትግራይ መቀሌ ገቢዎች ጽ/ቤት', 'MOR-TG-MEKELLE', 'regional', 'Mekelle', '+251344400007', true)
ON CONFLICT (code) DO NOTHING;

-- 4. Ethiopian Tax Types & Statutory Income Brackets
INSERT INTO tax_types (id, name, name_am, code, default_rate, is_active) VALUES
(1, 'Employment & Business Income Tax', 'የስራ እና የንግድ ገቢ ግብር', 'INC_TAX', 30.00, true),
(2, 'Value Added Tax (VAT)', 'ተጨማሪ እሴት ታክስ (VAT)', 'VAT', 15.00, true),
(3, 'Turnover Tax (TOT)', 'ተርንኦቨር ታክስ (TOT)', 'TOT', 2.00, true),
(4, 'Withholding Tax', 'ዊዝሆልዲንግ ታክስ', 'WHT', 2.00, true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO tax_brackets (tax_type_id, min_income, max_income, tax_rate, fixed_amount) VALUES
(1, 0, 7200, 0, 0),
(1, 7201, 19800, 10, 0),
(1, 19801, 38400, 15, 0),
(1, 38401, 63000, 20, 0),
(1, 63001, 93600, 25, 0),
(1, 93601, 130800, 30, 0),
(1, 130801, NULL, 35, 0);

-- 5. System Settings
INSERT INTO system_settings (key, value, description) VALUES
('certificate_validity_months', '6', 'Default Tax Clearance Certificate validity duration in months'),
('renewal_window_days', '30', 'Days prior to expiry when taxpayer can submit a renewal'),
('standard_clearance_fee_etb', '250', 'Standard processing fee in ETB when payment is required'),
('allow_self_registration', 'true', 'Allow taxpayers to self-register online'),
('default_language', 'en', 'Default platform interface language (en or am)')
ON CONFLICT (key) DO NOTHING;
