const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const DATA_DIR = path.join(process.cwd(), 'backend', 'data');
const STORE_FILE = path.join(DATA_DIR, 'etax-store.json');

const DEFAULT_PASSWORD_HASH = bcrypt.hashSync(
  process.env.ETAX_DEMO_PASSWORD || crypto.randomBytes(32).toString('hex'),
  10
);

const ALL_ETHIOPIAN_REGIONS = [
  { id: 1, name: 'Addis Ababa', name_am: 'አዲስ አበባ', code: 'AA', capital: 'Addis Ababa', population: 5460000, is_active: true },
  { id: 2, name: 'Dire Dawa', name_am: 'ድሬዳዋ', code: 'DD', capital: 'Dire Dawa', population: 550000, is_active: true },
  { id: 3, name: 'Afar', name_am: 'አፋር', code: 'AF', capital: 'Semera', population: 2070000, is_active: true },
  { id: 4, name: 'Amhara', name_am: 'አማራ', code: 'AM', capital: 'Bahir Dar', population: 23210000, is_active: true },
  { id: 5, name: 'Benishangul-Gumuz', name_am: 'ቤንሻንጉል ጉሙዝ', code: 'BG', capital: 'Assosa', population: 1250000, is_active: true },
  { id: 6, name: 'Central Ethiopia', name_am: 'ማዕከላዊ ኢትዮጵያ', code: 'CE', capital: 'Hosaena', population: 6400000, is_active: true },
  { id: 7, name: 'Gambela', name_am: 'ጋምቤላ', code: 'GM', capital: 'Gambela', population: 525000, is_active: true },
  { id: 8, name: 'Harari', name_am: 'ሐረሪ', code: 'HR', capital: 'Harar', population: 280000, is_active: true },
  { id: 9, name: 'Oromia', name_am: 'ኦሮሚያ', code: 'OR', capital: 'Adama', population: 40880000, is_active: true },
  { id: 10, name: 'Sidama', name_am: 'ሲዳማ', code: 'SD', capital: 'Hawassa', population: 4600000, is_active: true },
  { id: 11, name: 'Somali', name_am: 'ሶማሌ', code: 'SM', capital: 'Jigjiga', population: 6650000, is_active: true },
  { id: 12, name: 'South Ethiopia', name_am: 'ደቡብ ኢትዮጵያ', code: 'SE', capital: 'Wolaita Sodo', population: 7500000, is_active: true },
  { id: 13, name: "Southwest Ethiopia Peoples' Region", name_am: 'ደቡብ ምዕራብ ኢትዮጵያ', code: 'SW', capital: 'Bonga', population: 3400000, is_active: true },
  { id: 14, name: 'Tigray', name_am: 'ትግራይ', code: 'TG', capital: 'Mekelle', population: 5840000, is_active: true }
];

const DEFAULT_TOWNS = [
  { id: 1, region_id: 1, name: 'Bole Sub-City', name_am: 'ቦሌ ክፍለ ከተማ', code: 'AA-BL', zone: 'Bole', woreda: 'Woreda 03', population: 420000, is_active: true },
  { id: 2, region_id: 1, name: 'Kirkos Sub-City', name_am: 'ቂርቆስ ክፍለ ከተማ', code: 'AA-KK', zone: 'Kirkos', woreda: 'Woreda 02', population: 310000, is_active: true },
  { id: 3, region_id: 9, name: 'Adama', name_am: 'አዳማ', code: 'OR-AD', zone: 'East Shewa', woreda: 'Adama Town', population: 480000, is_active: true },
  { id: 4, region_id: 4, name: 'Bahir Dar', name_am: 'ባህር ዳር', code: 'AM-BD', zone: 'West Gojjam', woreda: 'Bahir Dar City', population: 410000, is_active: true },
  { id: 5, region_id: 10, name: 'Hawassa', name_am: 'ሀዋሳ', code: 'SD-HW', zone: 'Hawassa', woreda: 'Hawassa City', population: 450000, is_active: true },
  { id: 6, region_id: 2, name: 'Dire Dawa City', name_am: 'ድሬዳዋ ከተማ', code: 'DD-CT', zone: 'Dire Dawa', woreda: 'Kebele 01', population: 360000, is_active: true },
  { id: 7, region_id: 14, name: 'Mekelle', name_am: 'መቀሌ', code: 'TG-MK', zone: 'Mekelle', woreda: 'Hawelti', population: 520000, is_active: true },
  { id: 8, region_id: 11, name: 'Jigjiga', name_am: 'ጅግጅጋ', code: 'SM-JG', zone: 'Fafan', woreda: 'Jigjiga City', population: 290000, is_active: true },
  { id: 9, region_id: 3, name: 'Semera', name_am: 'ሰመራ', code: 'AF-SM', zone: 'Awsi Rasu', woreda: 'Dubti', population: 95000, is_active: true },
  { id: 10, region_id: 8, name: 'Harar', name_am: 'ሐረር', code: 'HR-HR', zone: 'Harari', woreda: 'Aboker', population: 190000, is_active: true }
];

const DEFAULT_OFFICES = [
  { id: 1, region_id: 1, town_id: 1, zone: 'Bole', woreda: 'Woreda 03', name: 'Addis Ababa Bole Revenue Branch', name_am: 'አዲስ አበባ ቦሌ ገቢዎች ቅርንጫፍ', code: 'MOR-AA-BOLE', office_level: 'branch', address: 'Bole Medhanialem, Addis Ababa', phone: '+251116670001', is_active: true },
  { id: 2, region_id: 1, town_id: 2, zone: 'Kirkos', woreda: 'Woreda 02', name: 'Addis Ababa Kirkos Revenue Branch', name_am: 'አዲስ አበባ ቂርቆስ ገቢዎች ቅርንጫፍ', code: 'MOR-AA-KIRKOS', office_level: 'branch', address: 'Meskel Square, Addis Ababa', phone: '+251115500002', is_active: true },
  { id: 3, region_id: 9, town_id: 3, zone: 'East Shewa', woreda: 'Adama', name: 'Oromia Adama Revenue Office', name_am: 'ኦሮሚያ አዳማ ገቢዎች ጽ/ቤት', code: 'MOR-OR-ADAMA', office_level: 'regional', address: 'Adama Main Avenue', phone: '+251221110003', is_active: true },
  { id: 4, region_id: 4, town_id: 4, zone: 'West Gojjam', woreda: 'Bahir Dar', name: 'Amhara Bahir Dar Revenue Office', name_am: 'አማራ ባህር ዳር ገቢዎች ጽ/ቤት', code: 'MOR-AM-BD', office_level: 'regional', address: 'Bahir Dar Kebele 04', phone: '+251582200004', is_active: true },
  { id: 5, region_id: 10, town_id: 5, zone: 'Hawassa', woreda: 'Menaharia', name: 'Sidama Hawassa Revenue Office', name_am: 'ሲዳማ ሀዋሳ ገቢዎች ጽ/ቤት', code: 'MOR-SD-HAWASSA', office_level: 'regional', address: 'Hawassa Lake Road', phone: '+251462200005', is_active: true },
  { id: 6, region_id: 2, town_id: 6, zone: 'Dire Dawa', woreda: 'Kebele 01', name: 'Dire Dawa Revenue Authority', name_am: 'ድሬዳዋ ገቢዎች ባለስልጣን', code: 'MOR-DD-MAIN', office_level: 'regional', address: 'Kezira, Dire Dawa', phone: '+251251110006', is_active: true },
  { id: 7, region_id: 14, town_id: 7, zone: 'Mekelle', woreda: 'Hawelti', name: 'Tigray Mekelle Revenue Office', name_am: 'ትግራይ መቀሌ ገቢዎች ጽ/ቤት', code: 'MOR-TG-MEKELLE', office_level: 'regional', address: 'Hawelti Sub-City, Mekelle', phone: '+251344400007', is_active: true }
];

const ROLE_DEFINITIONS = [
  { id: 1, code: 'super_admin', name: 'Super Administrator', name_am: 'ከፍተኛ አስተዳዳሪ', scope_level: 'national', description: 'Full national platform governance, configuration, and security audit' },
  { id: 2, code: 'federal_admin', name: 'Federal Administrator', name_am: 'ፌዴራል አስተዳዳሪ', scope_level: 'national', description: 'Federal oversight, escalated applications, and nationwide reporting' },
  { id: 3, code: 'regional_admin', name: 'Regional Tax Administrator', name_am: 'የክልል ግብር አስተዳዳሪ', scope_level: 'regional', description: 'Regional jurisdiction offices, staff assignment, and regional reports' },
  { id: 4, code: 'tax_officer', name: 'Tax Officer', name_am: 'የግብር ኦፊሰር', scope_level: 'office', description: 'Initial review, completeness check, correction requests, and tax assessment' },
  { id: 5, code: 'tax_inspector', name: 'Tax Inspector / Reviewer', name_am: 'የግብር ኢንስፔክተር', scope_level: 'office', description: 'Document inspection, obligation audit, and assessment verification' },
  { id: 6, code: 'finance_officer', name: 'Finance Officer / Cashier', name_am: 'የፋይናንስ ኦፊሰር', scope_level: 'office', description: 'Payment evidence review, confirmation, and financial reporting' },
  { id: 7, code: 'approval_officer', name: 'Approval Officer', name_am: 'የማጽደቂያ ኦፊሰር', scope_level: 'office', description: 'Final TCC decision and digital certificate authorization' },
  { id: 8, code: 'taxpayer', name: 'Taxpayer', name_am: 'ግብር ከፋይ', scope_level: 'own', description: 'Taxpayer portal for applications, evidence uploads, and certificates' }
];

function createDemoSeedState() {
  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 86400000).toISOString();
  const daysFromNow = (d) => new Date(now.getTime() + d * 86400000).toISOString().slice(0, 10);
  const dateDaysAgo = (d) => new Date(now.getTime() - d * 86400000).toISOString().slice(0, 10);

  const users = [
    {
      id: 1,
      full_name: 'Abebe Bikila Tadesse',
      tin: 'ET0010459821',
      fayda_number: 'FAY-88412039',
      national_id_number: 'ETH-AA-901122',
      email: 'john.smith@email.com',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251911223344',
      business_name: 'Abyssinia Agro-Trading PLC',
      business_type: 'Import / Export Trade',
      taxpayer_category: 'BUSINESS',
      role: 'taxpayer',
      is_super_admin: false,
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      last_year_tax_amount: 145000,
      preferred_language: 'en',
      created_at: daysAgo(90),
      updated_at: daysAgo(5)
    },
    {
      id: 2,
      full_name: 'Selamawit Kebede Alemu',
      tin: 'ET0020884120',
      fayda_number: 'FAY-77219044',
      national_id_number: 'ETH-OR-445511',
      email: 'selam.imports@email.com',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251922334455',
      business_name: 'Rift Valley Logistics & Supply',
      business_type: 'Logistics & Transport',
      taxpayer_category: 'BUSINESS',
      role: 'taxpayer',
      is_super_admin: false,
      region_id: 9,
      town_id: 3,
      tax_office_id: 3,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      last_year_tax_amount: 88000,
      preferred_language: 'en',
      created_at: daysAgo(60),
      updated_at: daysAgo(4)
    },
    {
      id: 3,
      full_name: 'Dawit Mekonnen Tesfaye',
      tin: 'MOR-SA-001',
      email: 'admin@tax.gov.et',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251911000001',
      business_name: 'Ministry of Revenue Headquarters',
      business_type: 'Government Authority',
      taxpayer_category: 'BUSINESS',
      role: 'super_admin',
      is_super_admin: true,
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      preferred_language: 'en',
      created_at: daysAgo(180),
      updated_at: daysAgo(1)
    },
    {
      id: 4,
      full_name: 'Tigist Hailemariam Girma',
      tin: 'MOR-FA-002',
      email: 'federal@tax.gov.et',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251911000002',
      business_name: 'Federal Tax Compliance Directorate',
      role: 'federal_admin',
      is_super_admin: false,
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      preferred_language: 'en',
      created_at: daysAgo(160),
      updated_at: daysAgo(2)
    },
    {
      id: 5,
      full_name: 'Yohannes Berhanu Desta',
      tin: 'MOR-RA-003',
      email: 'regional@tax.gov.et',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251911000003',
      business_name: 'Addis Ababa Revenue Bureau',
      role: 'regional_admin',
      is_super_admin: false,
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      tax_target: 15000000,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      preferred_language: 'en',
      created_at: daysAgo(150),
      updated_at: daysAgo(2)
    },
    {
      id: 6,
      full_name: 'Hanna Bekele Worku',
      tin: 'MOR-TO-004',
      email: 'officer@tax.gov.et',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251911000004',
      business_name: 'Bole Revenue Branch',
      role: 'tax_officer',
      is_super_admin: false,
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      preferred_language: 'en',
      created_at: daysAgo(140),
      updated_at: daysAgo(2)
    },
    {
      id: 7,
      full_name: 'Samuel Lemma Negash',
      tin: 'MOR-TI-005',
      email: 'inspector@tax.gov.et',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251911000005',
      business_name: 'Bole Revenue Branch',
      role: 'tax_inspector',
      is_super_admin: false,
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      preferred_language: 'en',
      created_at: daysAgo(140),
      updated_at: daysAgo(2)
    },
    {
      id: 8,
      full_name: 'Meron Tsegaye Ayele',
      tin: 'MOR-FO-006',
      email: 'finance@tax.gov.et',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251911000006',
      business_name: 'Bole Revenue Branch',
      role: 'finance_officer',
      is_super_admin: false,
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      preferred_language: 'en',
      created_at: daysAgo(140),
      updated_at: daysAgo(2)
    },
    {
      id: 9,
      full_name: 'Girma Assefa Wolde',
      tin: 'MOR-AO-007',
      email: 'approver@tax.gov.et',
      password_hash: DEFAULT_PASSWORD_HASH,
      phone: '+251911000007',
      business_name: 'Bole Revenue Branch',
      role: 'approval_officer',
      is_super_admin: false,
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      preferred_language: 'en',
      created_at: daysAgo(140),
      updated_at: daysAgo(2)
    }
  ];

  const applications = [
    {
      id: 1,
      application_number: 'TCC-ETH-2026-100001',
      user_id: 1,
      taxpayer_category: 'BUSINESS',
      purpose: 'Government Tender Participation',
      notes: 'Annual public procurement clearance for Addis Ababa infrastructure tender.',
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      status: 'APPROVED',
      payment_status: 'VERIFIED',
      assessment_outcome: 'CLEAR',
      payment_amount: 145000,
      payment_channel: 'Commercial Bank of Ethiopia (CBE)',
      payment_reference: 'CBE-FT-2026-99104',
      payment_date: daysAgo(25),
      assigned_officer_id: 6,
      assigned_inspector_id: 7,
      assigned_finance_id: 8,
      assigned_approver_id: 9,
      submitted_at: daysAgo(28),
      reviewed_by: 6,
      reviewed_at: daysAgo(26),
      approved_by: 9,
      approved_at: daysAgo(24),
      updated_at: daysAgo(24)
    },
    {
      id: 2,
      application_number: 'TCC-ETH-2026-100002',
      user_id: 1,
      taxpayer_category: 'BUSINESS',
      purpose: 'Business License Renewal',
      notes: 'Ministry of Trade annual business license renewal clearance.',
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      status: 'PENDING_APPROVAL',
      payment_status: 'VERIFIED',
      assessment_outcome: 'CLEAR',
      payment_amount: 250,
      payment_channel: 'Telebirr',
      payment_reference: 'TB-2026-77321',
      payment_date: daysAgo(2),
      assigned_officer_id: 6,
      assigned_inspector_id: 7,
      assigned_finance_id: 8,
      assigned_approver_id: 9,
      submitted_at: daysAgo(5),
      reviewed_by: 6,
      reviewed_at: daysAgo(3),
      updated_at: daysAgo(1)
    },
    {
      id: 3,
      application_number: 'TCC-ETH-2026-100003',
      user_id: 1,
      taxpayer_category: 'BUSINESS',
      purpose: 'Bank Loan Application',
      notes: 'Working capital facility expansion clearance.',
      region_id: 1,
      town_id: 1,
      tax_office_id: 1,
      status: 'ACCEPTED_FOR_ASSESSMENT',
      payment_status: 'SUBMITTED',
      assessment_outcome: 'CLEAR',
      payment_amount: 250,
      payment_channel: 'Awash Bank',
      payment_reference: 'AW-2026-44019',
      payment_date: daysAgo(1),
      assigned_officer_id: 6,
      assigned_inspector_id: 7,
      assigned_finance_id: 8,
      submitted_at: daysAgo(3),
      reviewed_by: 6,
      reviewed_at: daysAgo(2),
      updated_at: daysAgo(1)
    },
    {
      id: 4,
      application_number: 'TCC-ETH-2026-100004',
      user_id: 2,
      taxpayer_category: 'BUSINESS',
      purpose: 'Customs & Import Clearance',
      notes: 'Annual import permit tax clearance for Rift Valley Logistics.',
      region_id: 9,
      town_id: 3,
      tax_office_id: 3,
      status: 'SUBMITTED',
      payment_status: 'PENDING',
      assessment_outcome: null,
      payment_amount: 250,
      submitted_at: daysAgo(1),
      updated_at: daysAgo(1)
    },
    {
      id: 5,
      application_number: 'TCC-ETH-2026-100005',
      user_id: 1,
      taxpayer_category: 'BUSINESS',
      purpose: 'Property / Asset Transfer',
      notes: 'Warehouse lease and transfer clearance.',
      region_id: 1,
      town_id: 2,
      tax_office_id: 2,
      status: 'CORRECTION_REQUIRED',
      payment_status: 'PENDING',
      assessment_outcome: null,
      correction_notes: 'Please attach the latest signed VAT declaration receipt for Q3.',
      assigned_officer_id: 6,
      submitted_at: daysAgo(6),
      reviewed_by: 6,
      reviewed_at: daysAgo(4),
      updated_at: daysAgo(4)
    }
  ];

  const application_documents = [
    { id: 1, application_id: 1, uploaded_by: 1, document_type: 'Business License', file_name: 'trade-license-2026.pdf', file_path: '', mime_type: 'application/pdf', file_size: 245120, is_verified: true, verified_by: 6, uploaded_at: daysAgo(28) },
    { id: 2, application_id: 2, uploaded_by: 1, document_type: 'Annual Tax Return', file_name: 'annual-return-2025.pdf', file_path: '', mime_type: 'application/pdf', file_size: 412000, is_verified: true, verified_by: 6, uploaded_at: daysAgo(5) },
    { id: 3, application_id: 3, uploaded_by: 1, document_type: 'Financial Statement', file_name: 'audited-fs-2025.pdf', file_path: '', mime_type: 'application/pdf', file_size: 512000, is_verified: true, verified_by: 6, uploaded_at: daysAgo(3) }
  ];

  const application_history = [
    { id: 1, application_id: 1, actor_id: 1, actor_name: 'Abebe Bikila Tadesse', actor_role: 'taxpayer', from_status: null, to_status: 'SUBMITTED', action: 'Application Submitted', comment: 'Initial TCC submission for Government Tender Participation', created_at: daysAgo(28) },
    { id: 2, application_id: 1, actor_id: 6, actor_name: 'Hanna Bekele Worku', actor_role: 'tax_officer', from_status: 'SUBMITTED', to_status: 'ACCEPTED_FOR_ASSESSMENT', action: 'Initial Review Passed', comment: 'All required trade and TIN documents verified.', created_at: daysAgo(27) },
    { id: 3, application_id: 1, actor_id: 7, actor_name: 'Samuel Lemma Negash', actor_role: 'tax_inspector', from_status: 'ACCEPTED_FOR_ASSESSMENT', to_status: 'PENDING_APPROVAL', action: 'Tax Assessment: CLEAR', comment: 'Zero outstanding obligations confirmed for FY 2025/2026.', created_at: daysAgo(26) },
    { id: 4, application_id: 1, actor_id: 8, actor_name: 'Meron Tsegaye Ayele', actor_role: 'finance_officer', from_status: 'PENDING_APPROVAL', to_status: 'PENDING_APPROVAL', action: 'Payment Verified', comment: 'CBE transfer CBE-FT-2026-99104 confirmed.', created_at: daysAgo(25) },
    { id: 5, application_id: 1, actor_id: 9, actor_name: 'Girma Assefa Wolde', actor_role: 'approval_officer', from_status: 'PENDING_APPROVAL', to_status: 'APPROVED', action: 'Application Approved & Certificate Issued', comment: 'Approved for 6-month clearance.', created_at: daysAgo(24) },
    { id: 6, application_id: 2, actor_id: 1, actor_name: 'Abebe Bikila Tadesse', actor_role: 'taxpayer', from_status: null, to_status: 'SUBMITTED', action: 'Application Submitted', comment: 'Submitted for business license renewal.', created_at: daysAgo(5) },
    { id: 7, application_id: 2, actor_id: 6, actor_name: 'Hanna Bekele Worku', actor_role: 'tax_officer', from_status: 'SUBMITTED', to_status: 'ACCEPTED_FOR_ASSESSMENT', action: 'Initial Review Passed', comment: 'Documents verified.', created_at: daysAgo(4) },
    { id: 8, application_id: 2, actor_id: 8, actor_name: 'Meron Tsegaye Ayele', actor_role: 'finance_officer', from_status: 'ACCEPTED_FOR_ASSESSMENT', to_status: 'PENDING_APPROVAL', action: 'Payment Verified', comment: 'Telebirr receipt TB-2026-77321 confirmed.', created_at: daysAgo(1) }
  ];

  const tax_assessments = [
    {
      id: 1,
      application_id: 1,
      officer_id: 6,
      officer_name: 'Hanna Bekele Worku',
      outcome: 'CLEAR',
      outstanding_amount: 0,
      obligations_checked: true,
      findings: 'All income tax, VAT, and withholding returns filed and settled.',
      evidence_notes: 'Verified against annual tax ledger.',
      assessed_at: daysAgo(26)
    },
    {
      id: 2,
      application_id: 2,
      officer_id: 7,
      officer_name: 'Samuel Lemma Negash',
      outcome: 'CLEAR',
      outstanding_amount: 0,
      obligations_checked: true,
      findings: 'Taxpayer is in full compliance with zero arrears.',
      evidence_notes: 'VAT & Income Tax returns reconciled.',
      assessed_at: daysAgo(2)
    }
  ];

  const tax_payments = [
    {
      id: 1,
      user_id: 1,
      application_id: 1,
      tax_type_id: 1,
      region_id: 1,
      town_id: 1,
      paid_amount: 145000,
      payment_channel: 'Commercial Bank of Ethiopia (CBE)',
      transaction_reference: 'CBE-FT-2026-99104',
      receipt_file_path: '',
      payment_status: 'VERIFIED',
      payment_date: daysAgo(25),
      created_at: daysAgo(25)
    },
    {
      id: 2,
      user_id: 1,
      application_id: 2,
      tax_type_id: 1,
      region_id: 1,
      town_id: 1,
      paid_amount: 250,
      payment_channel: 'Telebirr',
      transaction_reference: 'TB-2026-77321',
      receipt_file_path: '',
      payment_status: 'VERIFIED',
      payment_date: daysAgo(2),
      created_at: daysAgo(2)
    },
    {
      id: 3,
      user_id: 1,
      application_id: 3,
      tax_type_id: 1,
      region_id: 1,
      town_id: 1,
      paid_amount: 250,
      payment_channel: 'Awash Bank',
      transaction_reference: 'AW-2026-44019',
      receipt_file_path: '',
      payment_status: 'SUBMITTED',
      payment_date: daysAgo(1),
      created_at: daysAgo(1)
    }
  ];

  const payment_verifications = [
    { id: 1, payment_id: 1, application_id: 1, finance_officer_id: 8, decision: 'VERIFIED', notes: 'Bank slip reconciled', verified_at: daysAgo(25) },
    { id: 2, payment_id: 2, application_id: 2, finance_officer_id: 8, decision: 'VERIFIED', notes: 'Telebirr reference confirmed', verified_at: daysAgo(1) }
  ];

  const approval_records = [
    { id: 1, application_id: 1, approval_officer_id: 9, decision: 'APPROVED', reason: 'All compliance & payment requirements satisfied', decided_at: daysAgo(24) }
  ];

  const issued_certificates = [
    {
      id: 1,
      application_id: 1,
      user_id: 1,
      tcc_number: 'TCC-ETH-2026-000101',
      verification_hash: crypto.createHash('sha256').update('TCC-ETH-2026-000101|ET0010459821').digest('hex').slice(0, 24).toUpperCase(),
      issue_date: dateDaysAgo(24),
      expiry_date: daysFromNow(156),
      status: 'ACTIVE',
      issuing_authority: 'Addis Ababa Bole Revenue Branch — Ethiopian Ministry of Revenue',
      region_id: 1,
      tax_office_id: 1,
      issued_by: 9,
      language: 'en',
      created_at: daysAgo(24)
    },
    {
      id: 2,
      application_id: 1,
      user_id: 1,
      tcc_number: 'TCC-ETH-2025-000084',
      verification_hash: crypto.createHash('sha256').update('TCC-ETH-2025-000084|ET0010459821').digest('hex').slice(0, 24).toUpperCase(),
      issue_date: dateDaysAgo(165),
      expiry_date: daysFromNow(15),
      status: 'ACTIVE',
      issuing_authority: 'Addis Ababa Bole Revenue Branch — Ethiopian Ministry of Revenue',
      region_id: 1,
      tax_office_id: 1,
      issued_by: 9,
      language: 'en',
      created_at: daysAgo(165)
    }
  ];

  const notifications = [
    {
      id: 1,
      user_id: 1,
      title: 'Certificate Issued: TCC-ETH-2026-000101',
      title_am: 'የምስክር ወረቀት ወጥቷል: TCC-ETH-2026-000101',
      message: 'Your Tax Clearance Certificate TCC-ETH-2026-000101 has been approved and is ready to download.',
      message_am: 'የግብር ንጹህነት የምስክር ወረቀትዎ TCC-ETH-2026-000101 ጸድቆ ለማውረድ ዝግጁ ነው።',
      type: 'certificate',
      resource_type: 'certificate',
      resource_id: 1,
      is_read: false,
      created_at: daysAgo(24)
    },
    {
      id: 2,
      user_id: 1,
      title: 'Certificate Expiring Soon',
      title_am: 'የምስክር ወረቀት ጊዜው ሊያበቃ ነው',
      message: 'Certificate TCC-ETH-2025-000084 expires in 15 days. You can apply for renewal now.',
      message_am: 'የምስክር ወረቀት TCC-ETH-2025-000084 በ15 ቀናት ውስጥ ያበቃል። አሁን እድሳት ማመልከት ይችላሉ።',
      type: 'expiry',
      resource_type: 'certificate',
      resource_id: 2,
      is_read: false,
      created_at: daysAgo(1)
    },
    {
      id: 3,
      user_id: 1,
      title: 'Correction Requested on TCC-ETH-2026-100005',
      title_am: 'በማመልከቻ TCC-ETH-2026-100005 ላይ ማስተካከያ ተጠይቋል',
      message: 'Please attach the latest signed VAT declaration receipt for Q3 and resubmit.',
      message_am: 'እባክዎ የQ3 የተፈረመ የVAT ደረሰኝ ያያይዙና እንደገና ያስገቡ።',
      type: 'correction',
      resource_type: 'application',
      resource_id: 5,
      is_read: false,
      created_at: daysAgo(4)
    },
    {
      id: 4,
      user_id: 8,
      title: 'New Payment Evidence Awaiting Verification',
      title_am: 'ማረጋገጫ የሚጠብቅ አዲስ የክፍያ ማስረጃ',
      message: 'Application TCC-ETH-2026-100003 submitted Awash Bank reference AW-2026-44019.',
      message_am: 'ማመልከቻ TCC-ETH-2026-100003 የአዋሽ ባንክ ማጣቀሻ AW-2026-44019 አስገብቷል።',
      type: 'payment',
      resource_type: 'application',
      resource_id: 3,
      is_read: false,
      created_at: daysAgo(1)
    },
    {
      id: 5,
      user_id: 9,
      title: 'Application Ready for Final Approval',
      title_am: 'ለመጨረሻ ማጽደቂያ ዝግጁ የሆነ ማመልከቻ',
      message: 'TCC-ETH-2026-100002 passed assessment and payment verification.',
      message_am: 'TCC-ETH-2026-100002 ግምገማና የክፍያ ማረጋገጫ አልፏል።',
      type: 'approval',
      resource_type: 'application',
      resource_id: 2,
      is_read: false,
      created_at: daysAgo(1)
    }
  ];

  const audit_logs = [
    {
      id: 1,
      user_id: 9,
      actor_email: 'approver@tax.gov.et',
      actor_role: 'approval_officer',
      action: 'APPROVE_APPLICATION',
      resource_type: 'tcc_application',
      resource_id: '1',
      region_id: 1,
      details: { application_number: 'TCC-ETH-2026-100001', tcc_number: 'TCC-ETH-2026-000101' },
      ip_address: '127.0.0.1',
      created_at: daysAgo(24)
    },
    {
      id: 2,
      user_id: 8,
      actor_email: 'finance@tax.gov.et',
      actor_role: 'finance_officer',
      action: 'VERIFY_PAYMENT',
      resource_type: 'tax_payment',
      resource_id: '2',
      region_id: 1,
      details: { application_number: 'TCC-ETH-2026-100002', amount: 250, reference: 'TB-2026-77321' },
      ip_address: '127.0.0.1',
      created_at: daysAgo(1)
    }
  ];

  const tax_types = [
    { id: 1, name: 'Employment & Business Income Tax', name_am: 'የስራ እና የንግድ ገቢ ግብር', code: 'INC_TAX', default_rate: 30, is_active: true },
    { id: 2, name: 'Value Added Tax (VAT)', name_am: 'ተጨማሪ እሴት ታክስ (VAT)', code: 'VAT', default_rate: 15, is_active: true },
    { id: 3, name: 'Turnover Tax (TOT)', name_am: 'ተርንኦቨር ታክስ (TOT)', code: 'TOT', default_rate: 2, is_active: true },
    { id: 4, name: 'Withholding Tax', name_am: 'ዊዝሆልዲንግ ታክስ', code: 'WHT', default_rate: 2, is_active: true }
  ];

  const tax_brackets = [
    { id: 1, tax_type_id: 1, min_income: 0, max_income: 7200, tax_rate: 0, fixed_amount: 0 },
    { id: 2, tax_type_id: 1, min_income: 7201, max_income: 19800, tax_rate: 10, fixed_amount: 0 },
    { id: 3, tax_type_id: 1, min_income: 19801, max_income: 38400, tax_rate: 15, fixed_amount: 0 },
    { id: 4, tax_type_id: 1, min_income: 38401, max_income: 63000, tax_rate: 20, fixed_amount: 0 },
    { id: 5, tax_type_id: 1, min_income: 63001, max_income: 93600, tax_rate: 25, fixed_amount: 0 },
    { id: 6, tax_type_id: 1, min_income: 93601, max_income: 130800, tax_rate: 30, fixed_amount: 0 },
    { id: 7, tax_type_id: 1, min_income: 130801, max_income: null, tax_rate: 35, fixed_amount: 0 }
  ];

  const tax_categories = [
    {
      id: 1,
      town_id: 1,
      category_code: 'CAT-A',
      category_name: 'Category A — Large / Corporate Taxpayers (Turnover > ETB 1M)',
      min_income: 1000000,
      max_income: null,
      formula_type: 'percentage_of_last_year',
      base_rate: 30,
      multiplier: 1.15,
      fixed_amount: 5000,
      requires_review: false,
      auto_approve_threshold: 200000,
      is_active: true
    },
    {
      id: 2,
      town_id: 3,
      category_code: 'CAT-B',
      category_name: 'Category B — Medium Enterprises (ETB 500K – 1M)',
      min_income: 500000,
      max_income: 1000000,
      formula_type: 'percentage_of_last_year',
      base_rate: 20,
      multiplier: 1.10,
      fixed_amount: 2500,
      requires_review: true,
      auto_approve_threshold: 100000,
      is_active: true
    }
  ];

  const taxpayer_profiles = [
    {
      id: 1,
      user_id: 1,
      category_id: 1,
      town_id: 1,
      last_year_income: 2850000,
      last_year_tax_paid: 145000,
      business_start_date: '2018-07-08',
      employee_count: 34,
      business_type: 'Import / Export Trade',
      assigned_category: 'CAT-A',
      confidence_score: 94,
      verification_status: 'verified'
    },
    {
      id: 2,
      user_id: 2,
      category_id: 2,
      town_id: 3,
      last_year_income: 780000,
      last_year_tax_paid: 88000,
      business_start_date: '2020-03-15',
      employee_count: 14,
      business_type: 'Logistics & Transport',
      assigned_category: 'CAT-B',
      confidence_score: 88,
      verification_status: 'verified'
    }
  ];

  const annual_tax_calculations = [
    {
      id: 1,
      user_id: 1,
      tax_year: now.getFullYear(),
      category_id: 1,
      base_income: 2850000,
      calculated_tax: 166750,
      final_tax: 166750,
      payment_status: 'paid',
      paid_at: dateDaysAgo(25)
    },
    {
      id: 2,
      user_id: 2,
      tax_year: now.getFullYear(),
      category_id: 2,
      base_income: 780000,
      calculated_tax: 96800,
      final_tax: 96800,
      payment_status: 'pending',
      paid_at: null
    }
  ];

  const payment_methods = [
    { id: 1, name: 'Commercial Bank of Ethiopia (CBE)', code: 'CBE', account_number: '1000245889102', is_active: true },
    { id: 2, name: 'Telebirr', code: 'TELEBIRR', account_number: '882011', is_active: true },
    { id: 3, name: 'Awash Bank', code: 'AWASH', account_number: '0132089910400', is_active: true },
    { id: 4, name: 'Dashen Bank', code: 'DASHEN', account_number: '0041982210301', is_active: true }
  ];

  const tax_periods = [
    {
      id: 1,
      tax_type_id: 2,
      tax_type_name: 'Value Added Tax (VAT)',
      period_name: 'Monthly VAT Return — Current Period',
      start_date: dateDaysAgo(25),
      end_date: daysFromNow(5),
      due_date: daysFromNow(5),
      grace_period_days: 5,
      deadline_status: 'urgent',
      is_active: true
    },
    {
      id: 2,
      tax_type_id: 1,
      tax_type_name: 'Employment & Business Income Tax',
      period_name: `EFY ${now.getFullYear() - 8} Annual Business Profit Declaration`,
      start_date: dateDaysAgo(60),
      end_date: daysFromNow(45),
      due_date: daysFromNow(45),
      grace_period_days: 15,
      deadline_status: 'upcoming',
      is_active: true
    },
    {
      id: 3,
      tax_type_id: 4,
      tax_type_name: 'Withholding Tax',
      period_name: 'Monthly Withholding Statement',
      start_date: dateDaysAgo(32),
      end_date: dateDaysAgo(2),
      due_date: dateDaysAgo(2),
      grace_period_days: 7,
      deadline_status: 'overdue',
      is_active: true
    },
    {
      id: 4,
      tax_type_id: 3,
      tax_type_name: 'Turnover Tax (TOT)',
      period_name: 'Quarterly Turnover Tax Filing',
      start_date: dateDaysAgo(20),
      end_date: daysFromNow(70),
      due_date: daysFromNow(70),
      grace_period_days: 10,
      deadline_status: 'upcoming',
      is_active: true
    }
  ];

  const business_sectors = [
    { id: 1, sector_code: 'RET001', sector_name: 'Retail & Wholesale Trade', tax_rate: 15.0, vat_applicable: true, withholding_rate: 2.0, turnover_threshold: 1000000, category: 'B', avg_payment: 64000 },
    { id: 2, sector_code: 'SER001', sector_name: 'Professional & ICT Services', tax_rate: 30.0, vat_applicable: true, withholding_rate: 2.0, turnover_threshold: 500000, category: 'A', avg_payment: 112000 },
    { id: 3, sector_code: 'MAN001', sector_name: 'Manufacturing & Agro-Processing', tax_rate: 25.0, vat_applicable: true, withholding_rate: 2.0, turnover_threshold: 1500000, category: 'A', avg_payment: 185000 },
    { id: 4, sector_code: 'CON001', sector_name: 'Construction & Engineering', tax_rate: 30.0, vat_applicable: true, withholding_rate: 2.0, turnover_threshold: 2000000, category: 'A', avg_payment: 240000 },
    { id: 5, sector_code: 'LOG001', sector_name: 'Logistics & Import/Export', tax_rate: 30.0, vat_applicable: true, withholding_rate: 2.0, turnover_threshold: 1000000, category: 'A', avg_payment: 145000 }
  ];

  const system_settings = {
    certificate_validity_months: '6',
    renewal_window_days: '30',
    standard_clearance_fee_etb: '250',
    allow_self_registration: 'true',
    default_language: 'en'
  };

  return {
    roles: ROLE_DEFINITIONS,
    regions: ALL_ETHIOPIAN_REGIONS,
    towns: DEFAULT_TOWNS,
    tax_offices: DEFAULT_OFFICES,
    users,
    tax_types,
    tax_brackets,
    tax_categories,
    taxpayer_profiles,
    annual_tax_calculations,
    payment_methods,
    tax_periods,
    business_sectors,
    tax_obligations: [],
    tcc_applications: applications,
    application_documents,
    application_assignments: [],
    application_history,
    tax_assessments,
    tax_payments,
    payment_verifications,
    approval_records,
    issued_certificates,
    certificate_verification_logs: [],
    notifications,
    audit_logs,
    system_settings,
    government_stamps: [],
    taxpayer_records: [
      { id: 1, tin: 'ET0010459821', has_filed_returns: true, has_paid_taxes: true, outstanding_balance: 0 },
      { id: 2, tin: 'ET0020884120', has_filed_returns: true, has_paid_taxes: false, outstanding_balance: 12500 }
    ]
  };
}

function createSeedState() {
  const state = createDemoSeedState();
  if (process.env.ETAX_DEMO_MODE === 'true') return state;

  for (const collection of [
    'users',
    'taxpayer_profiles',
    'annual_tax_calculations',
    'tax_obligations',
    'tcc_applications',
    'application_documents',
    'application_assignments',
    'application_history',
    'tax_assessments',
    'tax_payments',
    'payment_verifications',
    'approval_records',
    'issued_certificates',
    'certificate_verification_logs',
    'notifications',
    'audit_logs',
    'taxpayer_records'
  ]) {
    state[collection] = [];
  }

  return state;
}

let stateCache = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getState() {
  if (stateCache) return stateCache;
  ensureDataDir();
  if (fs.existsSync(STORE_FILE)) {
    try {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      stateCache = JSON.parse(raw);
      return stateCache;
    } catch (err) {
      console.warn('Could not parse store file, reinitializing seed state:', err.message);
    }
  }
  stateCache = createSeedState();
  saveState();
  return stateCache;
}

function saveState() {
  try {
    ensureDataDir();
    fs.writeFileSync(STORE_FILE, JSON.stringify(stateCache, null, 2), 'utf8');
  } catch (err) {
    console.warn('Failed to persist store file:', err.message);
  }
}

function nextId(collectionName) {
  const state = getState();
  const list = state[collectionName] || [];
  if (list.length === 0) return 1;
  return Math.max(...list.map((item) => Number(item.id) || 0)) + 1;
}

function resetState() {
  stateCache = createSeedState();
  saveState();
  return stateCache;
}

module.exports = {
  getState,
  saveState,
  nextId,
  resetState,
  ROLE_DEFINITIONS
};
