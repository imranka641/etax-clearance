const express = require('express');
const bcrypt = require('bcryptjs');
const store = require('../services/store');
const auth = require('../middleware/auth');
const {
  ROLE_PERMISSIONS,
  getEffectiveRole,
  requirePermission,
  canAccessRegion,
  canAccessApplication
} = require('../middleware/rbac');
const { logAudit } = require('../services/auditService');
const { notifyUser } = require('../services/notificationService');
const { generateOfficialTCCPdf } = require('../services/certificatePdfService');

const router = express.Router();

function computeCertStatus(cert, renewalWindowDays = 30) {
  if (cert.status === 'REVOKED') return 'REVOKED';
  if (cert.status === 'REPLACED') return 'REPLACED';
  const today = new Date();
  const exp = new Date(cert.expiry_date);
  if (exp < new Date(today.toISOString().slice(0, 10))) return 'EXPIRED';
  const diffDays = Math.ceil((exp - today) / 86400000);
  if (diffDays <= renewalWindowDays) return 'EXPIRING_SOON';
  return 'ACTIVE';
}

// 1. Role-Scoped Live Dashboard Metrics (100% computed from actual records)
router.get('/dashboard', auth, async (req, res) => {
  try {
    const state = store.getState();
    const role = getEffectiveRole(req.user);
    const renewalWindow = parseInt(state.system_settings?.renewal_window_days || '30', 10) || 30;

    const scopedApps = state.tcc_applications.filter((a) => canAccessApplication(req.user, a));
    const scopedCerts = state.issued_certificates.filter((c) => {
      if (role === 'super_admin' || role === 'federal_admin') return true;
      if (role === 'taxpayer') return Number(c.user_id) === Number(req.user.user_id);
      if (role === 'regional_admin') return Number(c.region_id) === Number(req.user.region_id);
      return !req.user.region_id || Number(c.region_id) === Number(req.user.region_id);
    });

    const scopedTaxpayers = state.users.filter((u) => {
      if (u.role !== 'taxpayer') return false;
      if (role === 'super_admin' || role === 'federal_admin') return true;
      if (role === 'taxpayer') return Number(u.id) === Number(req.user.user_id);
      return !req.user.region_id || Number(u.region_id) === Number(req.user.region_id);
    });

    const scopedPayments = state.tax_payments.filter((p) => {
      if (role === 'super_admin' || role === 'federal_admin') return true;
      if (role === 'taxpayer') return Number(p.user_id) === Number(req.user.user_id);
      return !req.user.region_id || Number(p.region_id) === Number(req.user.region_id);
    });

    const pendingStatuses = ['SUBMITTED', 'RESUBMITTED'];
    const reviewStatuses = ['UNDER_INITIAL_REVIEW', 'CORRECTION_REQUIRED', 'ACCEPTED_FOR_ASSESSMENT', 'PENDING_APPROVAL', 'RETURNED_FOR_REVIEW'];

    const statusCounts = {};
    for (const app of scopedApps) {
      statusCounts[app.status] = (statusCounts[app.status] || 0) + 1;
    }

    const expiringCerts = scopedCerts.filter((c) => computeCertStatus(c, renewalWindow) === 'EXPIRING_SOON');
    const verifiedRevenue = scopedPayments
      .filter((p) => p.payment_status === 'VERIFIED' || p.payment_status === 'completed')
      .reduce((sum, p) => sum + (Number(p.paid_amount) || 0), 0);

    // Monthly trends (last 6 months computed from submitted_at)
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const inMonth = scopedApps.filter((a) => String(a.submitted_at || '').startsWith(key));
      months.push({
        month: label,
        submitted: inMonth.length,
        approved: inMonth.filter((a) => a.status === 'APPROVED').length,
        rejected: inMonth.filter((a) => a.status === 'REJECTED').length
      });
    }

    // Regional performance
    const regionalPerformance = state.regions
      .filter((r) => role === 'super_admin' || role === 'federal_admin' || Number(r.id) === Number(req.user.region_id))
      .map((r) => {
        const regApps = state.tcc_applications.filter((a) => Number(a.region_id) === Number(r.id));
        const regCerts = state.issued_certificates.filter((c) => Number(c.region_id) === Number(r.id));
        const regRev = state.tax_payments
          .filter((p) => Number(p.region_id) === Number(r.id) && (p.payment_status === 'VERIFIED' || p.payment_status === 'completed'))
          .reduce((s, p) => s + (Number(p.paid_amount) || 0), 0);
        return {
          region_id: r.id,
          region_name: r.name,
          region_name_am: r.name_am,
          code: r.code,
          total_applications: regApps.length,
          approved: regApps.filter((a) => a.status === 'APPROVED').length,
          pending: regApps.filter((a) => !['APPROVED', 'REJECTED'].includes(a.status)).length,
          issued_certificates: regCerts.length,
          revenue_etb: regRev
        };
      })
      .filter((r) => r.total_applications > 0 || ['AA', 'OR', 'AM', 'SD', 'DD', 'TG'].includes(r.code));

    // Pending tasks relevant to actor
    let pendingTasks = [];
    if (role === 'taxpayer') {
      pendingTasks = scopedApps
        .filter((a) => ['CORRECTION_REQUIRED', 'RETURNED_FOR_REVIEW'].includes(a.status) || a.payment_status === 'PENDING' || a.payment_status === 'REJECTED')
        .slice(0, 6);
    } else if (role === 'finance_officer') {
      pendingTasks = scopedApps.filter((a) => a.payment_status === 'SUBMITTED').slice(0, 8);
    } else if (role === 'approval_officer') {
      pendingTasks = scopedApps.filter((a) => a.status === 'PENDING_APPROVAL').slice(0, 8);
    } else if (role === 'tax_officer' || role === 'tax_inspector') {
      pendingTasks = scopedApps
        .filter((a) => ['SUBMITTED', 'RESUBMITTED', 'UNDER_INITIAL_REVIEW', 'ACCEPTED_FOR_ASSESSMENT', 'RETURNED_FOR_REVIEW'].includes(a.status))
        .slice(0, 8);
    } else {
      pendingTasks = scopedApps.filter((a) => !['APPROVED', 'REJECTED'].includes(a.status)).slice(0, 8);
    }

    const hydratedTasks = pendingTasks.map((a) => {
      const taxpayer = state.users.find((u) => Number(u.id) === Number(a.user_id)) || {};
      const region = state.regions.find((r) => Number(r.id) === Number(a.region_id)) || {};
      return {
        ...a,
        taxpayer_name: taxpayer.full_name,
        taxpayer_tin: taxpayer.tin,
        region_name: region.name
      };
    });

    const recentActivities = state.application_history
      .filter((h) => scopedApps.some((a) => Number(a.id) === Number(h.application_id)))
      .slice(-8)
      .reverse();

    const unreadNotifications = state.notifications.filter(
      (n) => Number(n.user_id) === Number(req.user.user_id) && !n.is_read
    ).length;

    res.json({
      role,
      metrics: {
        total_taxpayers: scopedTaxpayers.length,
        total_applications: scopedApps.length,
        pending_applications: scopedApps.filter((a) => pendingStatuses.includes(a.status)).length,
        under_review: scopedApps.filter((a) => reviewStatuses.includes(a.status)).length,
        approved_applications: scopedApps.filter((a) => a.status === 'APPROVED').length,
        rejected_applications: scopedApps.filter((a) => a.status === 'REJECTED').length,
        issued_certificates: scopedCerts.length,
        expiring_certificates: expiringCerts.length,
        pending_payments: scopedApps.filter((a) => a.payment_status === 'SUBMITTED').length,
        verified_revenue_etb: verifiedRevenue
      },
      status_breakdown: statusCounts,
      monthly_trends: months,
      regional_performance: regionalPerformance,
      pending_tasks: hydratedTasks,
      recent_activities: recentActivities,
      unread_notifications: unreadNotifications
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard data' });
  }
});

// 2. Certificates Management & Bilingual PDF Download
router.get('/certificates', auth, requirePermission('certificates:view'), async (req, res) => {
  try {
    const state = store.getState();
    const role = getEffectiveRole(req.user);
    const renewalWindow = parseInt(state.system_settings?.renewal_window_days || '30', 10) || 30;
    const { search = '', status = '' } = req.query;

    let certs = state.issued_certificates.filter((c) => {
      if (role === 'super_admin' || role === 'federal_admin') return true;
      if (role === 'taxpayer') return Number(c.user_id) === Number(req.user.user_id);
      if (role === 'regional_admin') return Number(c.region_id) === Number(req.user.region_id);
      return !req.user.region_id || Number(c.region_id) === Number(req.user.region_id);
    });

    let hydrated = certs.map((c) => {
      const taxpayer = state.users.find((u) => Number(u.id) === Number(c.user_id)) || {};
      const region = state.regions.find((r) => Number(r.id) === Number(c.region_id)) || {};
      const office = state.tax_offices.find((o) => Number(o.id) === Number(c.tax_office_id)) || {};
      const app = state.tcc_applications.find((a) => Number(a.id) === Number(c.application_id)) || {};
      const effectiveStatus = computeCertStatus(c, renewalWindow);
      return {
        ...c,
        effective_status: effectiveStatus,
        taxpayer_name: taxpayer.full_name || '',
        business_name: taxpayer.business_name || '',
        tin: taxpayer.tin || '',
        region_name: region.name || '',
        office_name: office.name || '',
        purpose: app.purpose || ''
      };
    });

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      hydrated = hydrated.filter(
        (c) =>
          String(c.tcc_number).toLowerCase().includes(q) ||
          String(c.taxpayer_name).toLowerCase().includes(q) ||
          String(c.tin).toLowerCase().includes(q)
      );
    }
    if (status) {
      hydrated = hydrated.filter((c) => c.effective_status === status);
    }

    res.json({ certificates: hydrated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load certificates' });
  }
});

router.get('/certificates/:id/pdf', auth, requirePermission('certificates:view'), async (req, res) => {
  try {
    const state = store.getState();
    const role = getEffectiveRole(req.user);
    const cert = state.issued_certificates.find((c) => Number(c.id) === Number(req.params.id));
    if (!cert) return res.status(404).json({ error: 'Certificate not found' });

    if (role === 'taxpayer' && Number(cert.user_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (role === 'regional_admin' && !canAccessRegion(req.user, cert.region_id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const taxpayer = state.users.find((u) => Number(u.id) === Number(cert.user_id)) || {};
    const application = state.tcc_applications.find((a) => Number(a.id) === Number(cert.application_id)) || {};
    const lang = req.query.lang === 'am' ? 'am' : 'en';
    const baseUrl = `${req.protocol}://${req.get('host')}`;

    const pdfBuffer = await generateOfficialTCCPdf({
      certificate: cert,
      taxpayer,
      application,
      language: lang,
      baseUrl
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${cert.tcc_number}-${lang}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('PDF generation error:', err);
    res.status(500).json({ error: 'Failed to generate certificate PDF' });
  }
});

router.post('/certificates/:id/revoke', auth, requirePermission('certificates:revoke'), async (req, res) => {
  try {
    const state = store.getState();
    const cert = state.issued_certificates.find((c) => Number(c.id) === Number(req.params.id));
    if (!cert) return res.status(404).json({ error: 'Certificate not found' });
    if (!canAccessRegion(req.user, cert.region_id)) return res.status(403).json({ error: 'Access denied' });

    const { reason } = req.body;
    if (!String(reason || '').trim()) {
      return res.status(400).json({ error: 'Revocation reason is required' });
    }

    cert.status = 'REVOKED';
    cert.revoked_by = req.user.user_id;
    cert.revoked_at = new Date().toISOString();
    cert.revocation_reason = String(reason).trim();
    store.saveState();

    await notifyUser({
      userId: cert.user_id,
      title: `Certificate Revoked: ${cert.tcc_number}`,
      titleAm: `የምስክር ወረቀት ተሰርዟል: ${cert.tcc_number}`,
      message: `Your certificate ${cert.tcc_number} was revoked. Reason: ${cert.revocation_reason}`,
      messageAm: `የምስክር ወረቀት ${cert.tcc_number} ተሰርዟል። ምክንያት: ${cert.revocation_reason}`,
      type: 'certificate',
      resourceType: 'certificate',
      resourceId: cert.id
    });

    await logAudit({
      user: req.user,
      action: 'REVOKE_CERTIFICATE',
      resourceType: 'certificate',
      resourceId: cert.id,
      regionId: cert.region_id,
      details: { tcc_number: cert.tcc_number, reason: cert.revocation_reason },
      ipAddress: req.ip
    });

    res.json({ success: true, certificate: cert });
  } catch (err) {
    res.status(500).json({ error: 'Failed to revoke certificate' });
  }
});

// 3. Ethiopian Regions & Tax Offices Administration
router.get('/regions', auth, async (req, res) => {
  const state = store.getState();
  const role = getEffectiveRole(req.user);
  const regions = state.regions
    .filter((r) => role === 'super_admin' || role === 'federal_admin' || !req.user.region_id || Number(r.id) === Number(req.user.region_id) || req.query.all === 'true')
    .map((r) => ({
      ...r,
      office_count: state.tax_offices.filter((o) => Number(o.region_id) === Number(r.id)).length,
      application_count: state.tcc_applications.filter((a) => Number(a.region_id) === Number(r.id)).length
    }));
  res.json({ regions });
});

router.post('/regions', auth, requirePermission('regions:manage'), async (req, res) => {
  const role = getEffectiveRole(req.user);
  if (role !== 'super_admin') {
    return res.status(403).json({ error: 'Only Super Administrator can create regions' });
  }
  const state = store.getState();
  const { name, name_am, code, capital, population = 0 } = req.body;
  if (!name || !code) return res.status(400).json({ error: 'Region name and code are required' });
  if (state.regions.some((r) => r.code.toUpperCase() === String(code).toUpperCase())) {
    return res.status(400).json({ error: 'Region code already exists' });
  }
  const region = {
    id: store.nextId('regions'),
    name: String(name).trim(),
    name_am: String(name_am || name).trim(),
    code: String(code).trim().toUpperCase(),
    capital: String(capital || '').trim(),
    population: Number(population) || 0,
    is_active: true
  };
  state.regions.push(region);
  store.saveState();
  await logAudit({ user: req.user, action: 'CREATE_REGION', resourceType: 'region', resourceId: region.id, details: region, ipAddress: req.ip });
  res.status(201).json({ success: true, region });
});

router.get('/tax-offices', auth, async (req, res) => {
  const state = store.getState();
  const role = getEffectiveRole(req.user);
  const { region_id = '' } = req.query;
  let offices = state.tax_offices.map((o) => ({
    ...o,
    region_name: state.regions.find((r) => Number(r.id) === Number(o.region_id))?.name || ''
  }));
  if (role === 'regional_admin') {
    offices = offices.filter((o) => Number(o.region_id) === Number(req.user.region_id));
  } else if (region_id) {
    offices = offices.filter((o) => String(o.region_id) === String(region_id));
  }
  res.json({ offices });
});

router.post('/tax-offices', auth, requirePermission('offices:manage'), async (req, res) => {
  const state = store.getState();
  const { region_id, name, name_am, code, zone, woreda, office_level = 'branch', address, phone } = req.body;
  if (!region_id || !name || !code) {
    return res.status(400).json({ error: 'Region, office name, and code are required' });
  }
  if (!canAccessRegion(req.user, region_id)) {
    return res.status(403).json({ error: 'Cannot create tax office outside your assigned region' });
  }
  if (state.tax_offices.some((o) => o.code.toUpperCase() === String(code).toUpperCase())) {
    return res.status(400).json({ error: 'Office code already exists' });
  }
  const office = {
    id: store.nextId('tax_offices'),
    region_id: Number(region_id),
    name: String(name).trim(),
    name_am: String(name_am || name).trim(),
    code: String(code).trim().toUpperCase(),
    zone: zone || '',
    woreda: woreda || '',
    office_level,
    address: address || '',
    phone: phone || '',
    is_active: true
  };
  state.tax_offices.push(office);
  store.saveState();
  await logAudit({ user: req.user, action: 'CREATE_TAX_OFFICE', resourceType: 'tax_office', resourceId: office.id, regionId: office.region_id, details: office, ipAddress: req.ip });
  res.status(201).json({ success: true, office });
});

router.put('/tax-offices/:id/toggle', auth, requirePermission('offices:manage'), async (req, res) => {
  const state = store.getState();
  const office = state.tax_offices.find((o) => Number(o.id) === Number(req.params.id));
  if (!office) return res.status(404).json({ error: 'Tax office not found' });
  if (!canAccessRegion(req.user, office.region_id)) return res.status(403).json({ error: 'Access denied' });
  office.is_active = !office.is_active;
  store.saveState();
  res.json({ success: true, office });
});

// 4. Users & RBAC Roles Matrix
router.get('/users', auth, requirePermission('users:manage', 'users:view'), async (req, res) => {
  const state = store.getState();
  const role = getEffectiveRole(req.user);
  const { search = '', role_filter = '' } = req.query;

  let users = state.users
    .filter((u) => role === 'super_admin' || role === 'federal_admin' || Number(u.region_id) === Number(req.user.region_id))
    .map((u) => ({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      tin: u.tin,
      phone: u.phone,
      business_name: u.business_name,
      role: u.role,
      effective_role: getEffectiveRole(u),
      is_super_admin: Boolean(u.is_super_admin),
      region_id: u.region_id,
      region_name: state.regions.find((r) => Number(r.id) === Number(u.region_id))?.name || '',
      tax_office_id: u.tax_office_id,
      office_name: state.tax_offices.find((o) => Number(o.id) === Number(u.tax_office_id))?.name || '',
      is_active: u.is_active !== false,
      created_at: u.created_at
    }));

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    users = users.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        String(u.tin || '').toLowerCase().includes(q)
    );
  }
  if (role_filter) {
    users = users.filter((u) => u.effective_role === role_filter || u.role === role_filter);
  }
  res.json({ users });
});

router.post('/users', auth, requirePermission('users:manage'), async (req, res) => {
  try {
    const state = store.getState();
    const actorRole = getEffectiveRole(req.user);
    const { full_name, email, tin, password, phone, role, region_id, tax_office_id } = req.body;
    if (!full_name || !email || !password || !role) {
      return res.status(400).json({ error: 'Full name, email, password, and role are required' });
    }
    if (!ROLE_PERMISSIONS[role]) {
      return res.status(400).json({ error: 'Invalid role specified' });
    }
    if (actorRole === 'regional_admin') {
      if (['super_admin', 'federal_admin', 'regional_admin'].includes(role)) {
        return res.status(403).json({ error: 'Regional Admin cannot create national or regional admin accounts' });
      }
      if (region_id && Number(region_id) !== Number(req.user.region_id)) {
        return res.status(403).json({ error: 'Regional Admin can only create staff within their assigned region' });
      }
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const newUser = {
      id: store.nextId('users'),
      full_name: String(full_name).trim(),
      tin: tin || `MOR-${Date.now().toString().slice(-6)}`,
      email: cleanEmail,
      password_hash,
      phone: phone || '',
      business_name: 'Ministry of Revenue',
      role,
      is_super_admin: role === 'super_admin',
      region_id: Number(region_id || req.user.region_id || 1),
      tax_office_id: tax_office_id ? Number(tax_office_id) : null,
      verification_status: 'verified',
      email_verified: true,
      is_active: true,
      preferred_language: 'en',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    state.users.push(newUser);
    store.saveState();

    await logAudit({
      user: req.user,
      action: 'CREATE_USER',
      resourceType: 'user',
      resourceId: newUser.id,
      regionId: newUser.region_id,
      details: { email: cleanEmail, role },
      ipAddress: req.ip
    });

    res.status(201).json({ success: true, user: { id: newUser.id, full_name: newUser.full_name, email: newUser.email, role: newUser.role } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create user' });
  }
});

router.put('/users/:id/role', auth, requirePermission('users:manage'), async (req, res) => {
  const state = store.getState();
  const actorRole = getEffectiveRole(req.user);
  const target = state.users.find((u) => Number(u.id) === Number(req.params.id));
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (Number(target.id) === Number(req.user.user_id)) {
    return res.status(400).json({ error: 'Cannot modify your own role' });
  }
  const { role, region_id, tax_office_id, is_active } = req.body;
  if (actorRole === 'regional_admin') {
    if (!canAccessRegion(req.user, target.region_id) || ['super_admin', 'federal_admin', 'regional_admin'].includes(role)) {
      return res.status(403).json({ error: 'Insufficient permission for this role change' });
    }
  }
  if (role && ROLE_PERMISSIONS[role]) {
    target.role = role;
    target.is_super_admin = role === 'super_admin';
  }
  if (region_id !== undefined) target.region_id = region_id ? Number(region_id) : null;
  if (tax_office_id !== undefined) target.tax_office_id = tax_office_id ? Number(tax_office_id) : null;
  if (typeof is_active === 'boolean') target.is_active = is_active;
  target.updated_at = new Date().toISOString();
  store.saveState();

  await logAudit({
    user: req.user,
    action: 'UPDATE_USER_ROLE',
    resourceType: 'user',
    resourceId: target.id,
    regionId: target.region_id,
    details: { role: target.role, is_active: target.is_active },
    ipAddress: req.ip
  });
  res.json({ success: true });
});

router.get('/roles', auth, requirePermission('roles:manage', 'roles:view', 'users:manage'), async (req, res) => {
  const state = store.getState();
  const roles = state.roles.map((r) => ({
    ...r,
    permissions: ROLE_PERMISSIONS[r.code] || []
  }));
  res.json({ roles });
});

// 5. Reports & Analytics + CSV Export
router.get('/reports', auth, requirePermission('reports:view'), async (req, res) => {
  const state = store.getState();
  const role = getEffectiveRole(req.user);
  const { region_id = '', from_date = '', to_date = '' } = req.query;

  let apps = state.tcc_applications.filter((a) => canAccessApplication(req.user, a));
  if (region_id && (role === 'super_admin' || role === 'federal_admin')) {
    apps = apps.filter((a) => String(a.region_id) === String(region_id));
  }
  if (from_date) {
    apps = apps.filter((a) => new Date(a.submitted_at) >= new Date(from_date));
  }
  if (to_date) {
    apps = apps.filter((a) => new Date(a.submitted_at) <= new Date(new Date(to_date).getTime() + 86400000));
  }

  const officers = state.users
    .filter((u) => ['tax_officer', 'tax_inspector', 'finance_officer', 'approval_officer'].includes(u.role))
    .filter((u) => role === 'super_admin' || role === 'federal_admin' || Number(u.region_id) === Number(req.user.region_id))
    .map((u) => ({
      id: u.id,
      full_name: u.full_name,
      role: u.role,
      assigned_count: apps.filter(
        (a) =>
          Number(a.assigned_officer_id) === u.id ||
          Number(a.assigned_inspector_id) === u.id ||
          Number(a.assigned_finance_id) === u.id ||
          Number(a.assigned_approver_id) === u.id
      ).length,
      completed_count: state.application_history.filter((h) => Number(h.actor_id) === u.id).length
    }));

  const summary = {
    total_applications: apps.length,
    approved: apps.filter((a) => a.status === 'APPROVED').length,
    rejected: apps.filter((a) => a.status === 'REJECTED').length,
    pending: apps.filter((a) => !['APPROVED', 'REJECTED'].includes(a.status)).length,
    assessments_clear: apps.filter((a) => a.assessment_outcome === 'CLEAR').length,
    payments_verified: apps.filter((a) => a.payment_status === 'VERIFIED').length,
    payments_rejected: apps.filter((a) => a.payment_status === 'REJECTED').length
  };

  res.json({ summary, officer_workload: officers });
});

router.get('/reports/export', auth, requirePermission('reports:view'), async (req, res) => {
  const state = store.getState();
  const apps = state.tcc_applications.filter((a) => canAccessApplication(req.user, a));
  const header = 'Application Number,Taxpayer,TIN,Region,Office,Purpose,Status,Assessment,Payment Status,Amount ETB,Submitted At\n';
  const rows = apps.map((a) => {
    const u = state.users.find((x) => Number(x.id) === Number(a.user_id)) || {};
    const r = state.regions.find((x) => Number(x.id) === Number(a.region_id)) || {};
    const o = state.tax_offices.find((x) => Number(x.id) === Number(a.tax_office_id)) || {};
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    return [
      esc(a.application_number),
      esc(u.full_name),
      esc(u.tin),
      esc(r.name),
      esc(o.name),
      esc(a.purpose),
      esc(a.status),
      esc(a.assessment_outcome || 'PENDING'),
      esc(a.payment_status),
      esc(a.payment_amount || 0),
      esc(a.submitted_at)
    ].join(',');
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="ethiopia-tcc-report.csv"');
  res.send(header + rows.join('\n'));
});

// 6. Audit Logs
router.get('/audit-logs', auth, requirePermission('audit_logs:view'), async (req, res) => {
  const state = store.getState();
  const role = getEffectiveRole(req.user);
  const { search = '', action = '' } = req.query;

  let logs = state.audit_logs.filter(
    (l) => role === 'super_admin' || role === 'federal_admin' || !l.region_id || Number(l.region_id) === Number(req.user.region_id)
  );
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    logs = logs.filter(
      (l) =>
        String(l.actor_email || '').toLowerCase().includes(q) ||
        String(l.action || '').toLowerCase().includes(q) ||
        String(l.resource_type || '').toLowerCase().includes(q)
    );
  }
  if (action) {
    logs = logs.filter((l) => l.action === action);
  }
  res.json({ logs: logs.slice(0, 150) });
});

// 7. Notifications
router.get('/notifications', auth, async (req, res) => {
  const state = store.getState();
  const list = state.notifications
    .filter((n) => Number(n.user_id) === Number(req.user.user_id))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json({
    notifications: list,
    unread_count: list.filter((n) => !n.is_read).length
  });
});

router.put('/notifications/:id/read', auth, async (req, res) => {
  const state = store.getState();
  const notif = state.notifications.find(
    (n) => Number(n.id) === Number(req.params.id) && Number(n.user_id) === Number(req.user.user_id)
  );
  if (!notif) return res.status(404).json({ error: 'Notification not found' });
  notif.is_read = true;
  store.saveState();
  res.json({ success: true });
});

router.put('/notifications/read-all', auth, async (req, res) => {
  const state = store.getState();
  state.notifications
    .filter((n) => Number(n.user_id) === Number(req.user.user_id))
    .forEach((n) => {
      n.is_read = true;
    });
  store.saveState();
  res.json({ success: true });
});

// 8. System Settings
router.get('/settings', auth, requirePermission('settings:manage', 'reports:view'), async (req, res) => {
  const state = store.getState();
  res.json({ settings: state.system_settings });
});

router.put('/settings', auth, requirePermission('settings:manage'), async (req, res) => {
  const state = store.getState();
  const allowedKeys = [
    'certificate_validity_months',
    'renewal_window_days',
    'standard_clearance_fee_etb',
    'allow_self_registration',
    'default_language'
  ];
  for (const key of allowedKeys) {
    if (req.body[key] !== undefined) {
      state.system_settings[key] = String(req.body[key]);
    }
  }
  store.saveState();
  await logAudit({
    user: req.user,
    action: 'UPDATE_SYSTEM_SETTINGS',
    resourceType: 'system_settings',
    details: state.system_settings,
    ipAddress: req.ip
  });
  res.json({ success: true, settings: state.system_settings });
});

// 9. Global Scoped Search
router.get('/search', auth, async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) return res.json({ applications: [], certificates: [] });

  const state = store.getState();
  const role = getEffectiveRole(req.user);

  const applications = state.tcc_applications
    .filter((a) => canAccessApplication(req.user, a))
    .filter((a) => {
      const u = state.users.find((x) => Number(x.id) === Number(a.user_id)) || {};
      return (
        String(a.application_number).toLowerCase().includes(q) ||
        String(a.purpose).toLowerCase().includes(q) ||
        String(u.full_name || '').toLowerCase().includes(q) ||
        String(u.tin || '').toLowerCase().includes(q)
      );
    })
    .slice(0, 8)
    .map((a) => ({
      id: a.id,
      application_number: a.application_number,
      purpose: a.purpose,
      status: a.status
    }));

  const certificates = state.issued_certificates
    .filter((c) => role !== 'taxpayer' || Number(c.user_id) === Number(req.user.user_id))
    .filter((c) => String(c.tcc_number).toLowerCase().includes(q))
    .slice(0, 6)
    .map((c) => ({
      id: c.id,
      tcc_number: c.tcc_number,
      status: c.status,
      expiry_date: c.expiry_date
    }));

  res.json({ applications, certificates });
});

module.exports = router;
