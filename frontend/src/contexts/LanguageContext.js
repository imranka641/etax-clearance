import React, { createContext, useState, useContext, useEffect } from 'react';

const LanguageContext = createContext();

const translations = {
  en: {
    appName: 'Ethiopian Tax Clearance System',
    ministryName: 'Ministry of Revenue · Federal Democratic Republic of Ethiopia',
    welcome: 'Welcome',
    nav: {
      dashboard: 'Dashboard',
      applications: 'Applications',
      newApplication: 'New Application',
      certificates: 'Certificates',
      verifyCertificate: 'Verify Certificate',
      taxCalculator: 'Tax Calculator',
      taxPredictions: 'Tax Predictions',
      paymentHistory: 'Payment History',
      deadlines: 'Tax Deadlines',
      regionsOffices: 'Regions & Offices',
      usersRoles: 'Users & Roles',
      reports: 'Reports & Analytics',
      auditLogs: 'Audit Logs',
      notifications: 'Notifications',
      settings: 'System Settings',
      stamps: 'Digital Stamps',
      profile: 'Account Profile',
      logout: 'Sign Out',
      login: 'Sign In',
      register: 'Register'
    },
    sections: {
      overview: 'Overview',
      workflow: 'Clearance Workflow',
      taxTools: 'Tax Utilities',
      administration: 'Administration',
      governance: 'Governance & Audit'
    },
    roles: {
      super_admin: 'Super Administrator',
      federal_admin: 'Federal Administrator',
      regional_admin: 'Regional Tax Administrator',
      tax_officer: 'Tax Officer',
      tax_inspector: 'Tax Inspector',
      finance_officer: 'Finance Officer',
      approval_officer: 'Approval Officer',
      taxpayer: 'Taxpayer'
    },
    common: {
      submit: 'Submit',
      cancel: 'Cancel',
      save: 'Save Changes',
      edit: 'Edit',
      delete: 'Delete',
      view: 'View',
      download: 'Download',
      search: 'Search',
      searchPlaceholder: 'Search reference, TIN, taxpayer, or certificate...',
      filter: 'Filter',
      reset: 'Reset',
      status: 'Status',
      actions: 'Actions',
      date: 'Date',
      amount: 'Amount',
      description: 'Description',
      loading: 'Loading...',
      noData: 'No records found matching your criteria.',
      back: 'Back',
      confirm: 'Confirm',
      exportCsv: 'Export CSV',
      refresh: 'Refresh',
      lightMode: 'Light Mode',
      darkMode: 'Dark Mode',
      allStatuses: 'All Statuses',
      allRegions: 'All Regions',
      allOffices: 'All Tax Offices'
    },
    auth: {
      email: 'Email Address',
      password: 'Password',
      confirmPassword: 'Confirm Password',
      fullName: 'Full Name',
      tin: 'Taxpayer Identification Number (TIN)',
      fayda: 'Fayda Number (Optional)',
      nationalId: 'National ID Number (Optional)',
      phone: 'Phone Number',
      businessName: 'Business / Trade Name',
      category: 'Taxpayer Category',
      individual: 'Individual',
      business: 'Business / PLC',
      region: 'Region / City Administration',
      office: 'Tax Office / Branch',
      createAccount: 'Create Taxpayer Account',
      login: 'Sign In',
      register: 'Register',
      noAccount: "Don't have an account?",
      haveAccount: 'Already registered?',
      forgotPassword: 'Forgot Password?',
      resetPassword: 'Reset Password',
      loginTitle: 'Sign in to Ethiopian Tax Clearance Portal'
    },
    dashboard: {
      totalTaxpayers: 'Registered Taxpayers',
      totalApplications: 'Total Applications',
      pendingApplications: 'Pending Intake',
      underReview: 'In Review & Assessment',
      approvedApplications: 'Approved',
      rejectedApplications: 'Rejected',
      issuedCertificates: 'Issued Certificates',
      expiringCertificates: 'Expiring Within 30d',
      pendingPayments: 'Payments to Verify',
      verifiedRevenue: 'Verified Revenue (ETB)',
      statusChartTitle: 'Application Status Distribution',
      trendsChartTitle: 'Monthly Application Trends',
      regionalTableTitle: 'Regional Performance Overview',
      pendingTasksTitle: 'Action Required Queue',
      recentActivityTitle: 'Recent Workflow Activity'
    },
    statuses: {
      SUBMITTED: 'Submitted',
      UNDER_INITIAL_REVIEW: 'Under Initial Review',
      CORRECTION_REQUIRED: 'Correction Required',
      RESUBMITTED: 'Resubmitted',
      ACCEPTED_FOR_ASSESSMENT: 'In Assessment',
      PENDING_APPROVAL: 'Pending Approval',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      RETURNED_FOR_REVIEW: 'Returned for Review',
      CLEAR: 'Clear',
      OUTSTANDING_TAX: 'Outstanding Tax',
      UNDER_INVESTIGATION: 'Under Investigation',
      ADDITIONAL_DOCUMENTS_REQUIRED: 'Docs Required',
      NOT_REQUIRED: 'Not Required',
      PENDING: 'Pending',
      VERIFIED: 'Verified',
      ACTIVE: 'Active',
      EXPIRING_SOON: 'Expiring Soon',
      EXPIRED: 'Expired',
      REVOKED: 'Revoked',
      REPLACED: 'Replaced'
    },
    workflow: {
      applyNew: 'New TCC Application',
      purpose: 'Clearance Purpose',
      jurisdiction: 'Jurisdiction & Tax Office',
      documents: 'Supporting Documents',
      initialReview: 'Initial Review',
      taxAssessment: 'Tax Assessment',
      paymentVerification: 'Payment Verification',
      finalApproval: 'Final Approval',
      certificate: 'Clearance Certificate',
      historyTimeline: 'Application Audit Timeline',
      submitEvidence: 'Submit Payment Evidence',
      verifyPayment: 'Verify Payment',
      rejectPayment: 'Reject Payment',
      approveAndIssue: 'Approve & Issue Certificate',
      rejectApplication: 'Reject Application',
      returnForReview: 'Return for Review',
      resubmitCorrections: 'Resubmit Corrections',
      downloadEnPdf: 'Download PDF (English)',
      downloadAmPdf: 'Download PDF (Amharic)'
    },
    verify: {
      title: 'Public Certificate Verification',
      subtitle: 'Verify authenticity of any Ethiopian Tax Clearance Certificate using its number or QR code.',
      placeholder: 'Enter certificate number (e.g. TCC-ETH-2026-000101)',
      verifyBtn: 'Verify Certificate',
      validMessage: 'Certificate is Authentic and Active',
      invalidMessage: 'Certificate Not Found or Invalid',
      revokedMessage: 'Certificate Has Been Revoked',
      expiredMessage: 'Certificate Has Expired'
    }
  },
  am: {
    appName: 'የኢትዮጵያ የግብር ንጹህነት ማረጋገጫ ሲስተም',
    ministryName: 'የገቢዎች ሚኒስቴር · የኢትዮጵያ ፌዴራላዊ ዲሞክራሲያዊ ሪፐብሊክ',
    welcome: 'እንኳን ደህና መጡ',
    nav: {
      dashboard: 'ዳሽቦርድ',
      applications: 'ማመልከቻዎች',
      newApplication: 'አዲስ ማመልከቻ',
      certificates: 'የምስክር ወረቀቶች',
      verifyCertificate: 'ሰርተፍኬት አረጋግጥ',
      taxCalculator: 'የግብር ማስያ',
      taxPredictions: 'የግብር ትንበያ',
      paymentHistory: 'የክፍያ ታሪክ',
      deadlines: 'የግብር ጊዜ ገደቦች',
      regionsOffices: 'ክልሎችና ጽ/ቤቶች',
      usersRoles: 'ተጠቃሚዎችና ሚናዎች',
      reports: 'ሪፖርቶችና ትንታኔ',
      auditLogs: 'የኦዲት መዝገቦች',
      notifications: 'ማሳወቂያዎች',
      settings: 'የሲስተም ቅንብሮች',
      stamps: 'ዲጂታል ማህተሞች',
      profile: 'የመለያ መገለጫ',
      logout: 'ውጣ',
      login: 'ግባ',
      register: 'ተመዝገብ'
    },
    sections: {
      overview: 'አጠቃላይ እይታ',
      workflow: 'የንጹህነት የስራ ሂደት',
      taxTools: 'የግብር አገልግሎቶች',
      administration: 'አስተዳደር',
      governance: 'ቁጥጥርና ኦዲት'
    },
    roles: {
      super_admin: 'ከፍተኛ አስተዳዳሪ',
      federal_admin: 'ፌዴራል አስተዳዳሪ',
      regional_admin: 'የክልል ግብር አስተዳዳሪ',
      tax_officer: 'የግብር ኦፊሰር',
      tax_inspector: 'የግብር ኢንስፔክተር',
      finance_officer: 'የፋይናንስ ኦፊሰር',
      approval_officer: 'የማጽደቂያ ኦፊሰር',
      taxpayer: 'ግብር ከፋይ'
    },
    common: {
      submit: 'አስገባ',
      cancel: 'ሰርዝ',
      save: 'ለውጦችን አስቀምጥ',
      edit: 'አርትዕ',
      delete: 'አጥፋ',
      view: 'ተመልከት',
      download: 'አውርድ',
      search: 'ፈልግ',
      searchPlaceholder: 'ማመልከቻ ቁጥር፣ TIN፣ ግብር ከፋይ ወይም ሰርተፍኬት ፈልግ...',
      filter: 'አጣራ',
      reset: 'ዳግም አስጀምር',
      status: 'ሁኔታ',
      actions: 'ድርጊቶች',
      date: 'ቀን',
      amount: 'መጠን',
      description: 'መግለጫ',
      loading: 'በመጫን ላይ...',
      noData: 'ምንም መረጃ አልተገኘም።',
      back: 'ተመለስ',
      confirm: 'አረጋግጥ',
      exportCsv: 'CSV አውርድ',
      refresh: 'አድስ',
      lightMode: 'ብሩህ ገጽታ',
      darkMode: 'ጨለማ ገጽታ',
      allStatuses: 'ሁሉም ሁኔታዎች',
      allRegions: 'ሁሉም ክልሎች',
      allOffices: 'ሁሉም ጽ/ቤቶች'
    },
    auth: {
      email: 'ኢሜይል አድራሻ',
      password: 'የይለፍ ቃል',
      confirmPassword: 'የይለፍ ቃል አረጋግጥ',
      fullName: 'ሙሉ ስም',
      tin: 'የግብር ከፋይ መለያ ቁጥር (TIN)',
      fayda: 'የፋይዳ ቁጥር (አማራጭ)',
      nationalId: 'ብሔራዊ መታወቂያ ቁጥር (አማራጭ)',
      phone: 'ስልክ ቁጥር',
      businessName: 'የንግድ ስም',
      category: 'የግብር ከፋይ ምድብ',
      individual: 'ግለሰብ',
      business: 'ድርጅት / ንግድ',
      region: 'ክልል / ከተማ አስተዳደር',
      office: 'የግብር ጽ/ቤት / ቅርንጫፍ',
      createAccount: 'የግብር ከፋይ መለያ ፍጠር',
      login: 'ግባ',
      register: 'ተመዝገብ',
      noAccount: 'መለያ የለዎትም?',
      haveAccount: 'ቀድሞውኑ መለያ አለዎት?',
      forgotPassword: 'የይለፍ ቃል ረስተዋል?',
      resetPassword: 'የይለፍ ቃል ቀይር',
      loginTitle: 'ወደ የኢትዮጵያ ግብር ንጹህነት ሲስተም ይግቡ'
    },
    dashboard: {
      totalTaxpayers: 'የተመዘገቡ ግብር ከፋዮች',
      totalApplications: 'ጠቅላላ ማመልከቻዎች',
      pendingApplications: 'በመጠባበቅ ላይ',
      underReview: 'በግምገማ ላይ',
      approvedApplications: 'የጸደቁ',
      rejectedApplications: 'ውድቅ የተደረጉ',
      issuedCertificates: 'የወጡ ሰርተፍኬቶች',
      expiringCertificates: 'በ30 ቀን ውስጥ የሚያበቁ',
      pendingPayments: 'ማረጋገጫ የሚጠብቁ ክፍያዎች',
      verifiedRevenue: 'የተረጋገጠ ገቢ (ETB)',
      statusChartTitle: 'የማመልከቻዎች ሁኔታ ክፍፍል',
      trendsChartTitle: 'ወርሃዊ የማመልከቻ ሂደት',
      regionalTableTitle: 'የክልሎች አፈጻጸም',
      pendingTasksTitle: 'ትኩረት የሚፈልጉ ስራዎች',
      recentActivityTitle: 'የቅርብ ጊዜ እንቅስቃሴዎች'
    },
    statuses: {
      SUBMITTED: 'ገብቷል',
      UNDER_INITIAL_REVIEW: 'በመጀመሪያ ግምገማ ላይ',
      CORRECTION_REQUIRED: 'ማስተካከያ ያስፈልጋል',
      RESUBMITTED: 'እንደገና ገብቷል',
      ACCEPTED_FOR_ASSESSMENT: 'በግብር ግምገማ ላይ',
      PENDING_APPROVAL: 'ማጽደቂያ ይጠብቃል',
      APPROVED: 'ጸድቋል',
      REJECTED: 'ውድቅ ተደርጓል',
      RETURNED_FOR_REVIEW: 'ለግምገማ ተመልሷል',
      CLEAR: 'ንጹህ (እዳ የለም)',
      OUTSTANDING_TAX: 'ያልተከፈለ ግብር አለ',
      UNDER_INVESTIGATION: 'በምርመራ ላይ',
      ADDITIONAL_DOCUMENTS_REQUIRED: 'ተጨማሪ ሰነድ ያስፈልጋል',
      NOT_REQUIRED: 'አያስፈልግም',
      PENDING: 'በመጠባበቅ ላይ',
      VERIFIED: 'ተረጋግጧል',
      ACTIVE: 'ንቁ (የሚሰራ)',
      EXPIRING_SOON: 'በቅርቡ ያበቃል',
      EXPIRED: 'ጊዜው አልፏል',
      REVOKED: 'ተሰርዟል',
      REPLACED: 'ተተክቷል'
    },
    workflow: {
      applyNew: 'አዲስ የTCC ማመልከቻ',
      purpose: 'የማመልከቻ ዓላማ',
      jurisdiction: 'ክልልና የግብር ጽ/ቤት',
      documents: 'ደጋፊ ሰነዶች',
      initialReview: 'የመጀመሪያ ግምገማ',
      taxAssessment: 'የግብር ግምገማ',
      paymentVerification: 'የክፍያ ማረጋገጫ',
      finalApproval: 'የመጨረሻ ማጽደቂያ',
      certificate: 'የንጹህነት የምስክር ወረቀት',
      historyTimeline: 'የማመልከቻ ታሪክ',
      submitEvidence: 'የክፍያ ማስረጃ አስገባ',
      verifyPayment: 'ክፍያ አረጋግጥ',
      rejectPayment: 'ክፍያ ውድቅ አድርግ',
      approveAndIssue: 'አጽድቅና ሰርተፍኬት ስጥ',
      rejectApplication: 'ማመልከቻ ውድቅ አድርግ',
      returnForReview: 'ለግምገማ መልስ',
      resubmitCorrections: 'ማስተካከያ አስገባ',
      downloadEnPdf: 'PDF አውርድ (English)',
      downloadAmPdf: 'PDF አውርድ (አማርኛ)'
    },
    verify: {
      title: 'የህዝብ የምስክር ወረቀት ማረጋገጫ',
      subtitle: 'የማንኛውንም የኢትዮጵያ ግብር ንጹህነት የምስክር ወረቀት ትክክለኛነት በቁጥሩ ወይም በQR ኮድ ያረጋግጡ።',
      placeholder: 'የምስክር ወረቀት ቁጥር ያስገቡ (ለምሳሌ TCC-ETH-2026-000101)',
      verifyBtn: 'ሰርተፍኬት አረጋግጥ',
      validMessage: 'የምስክር ወረቀቱ ትክክለኛና በስራ ላይ ያለ ነው',
      invalidMessage: 'የምስክር ወረቀቱ አልተገኘም',
      revokedMessage: 'የምስክር ወረቀቱ ተሰርዟል',
      expiredMessage: 'የምስክር ወረቀቱ ጊዜው አልፏል'
    }
  }
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem('language');
    return saved && translations[saved] ? saved : 'en';
  });

  useEffect(() => {
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  const changeLanguage = (langCode) => {
    if (translations[langCode]) {
      setLanguage(langCode);
      localStorage.setItem('language', langCode);
    }
  };

  const t = (key) => {
    const keys = key.split('.');
    let value = translations[language] || translations.en;
    for (const k of keys) {
      if (value && value[k] !== undefined) {
        value = value[k];
      } else {
        let fallback = translations.en;
        for (const fk of keys) {
          fallback = fallback?.[fk];
        }
        return fallback !== undefined ? fallback : key;
      }
    }
    return value !== undefined ? value : key;
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};