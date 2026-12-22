const express = require('express');
const crypto = require('crypto');
const pool = require('../config/database');
const store = require('../services/store');
const auth = require('../middleware/auth');
const {
  requirePermission,
  canAccessApplication,
  getEffectiveRole,
  createSafeUpload
} = require('../middleware/rbac');
const { logAudit } = require('../services/auditService');
const { notifyUser, notifyOfficeRoles } = require('../services/notificationService');

const router = express.Router();
const docUpload = createSafeUpload('taxpayer-docs', 5 * 1024 * 1024);
const receiptUpload = createSafeUpload('receipts', 5 * 1024 * 1024);

const ACTIVE_NON_TERMINAL_STATUSES = [
  'SUBMITTED',
  'UNDER_INITIAL_REVIEW',
  'CORRECTION_REQUIRED',
  'RESUBMITTED',
  'ACCEPTED_FOR_ASSESSMENT',
  'PENDING_APPROVAL',
  'RETURNED_FOR_REVIEW'
];

function hydrateApplication(app, state) {
  const taxpayer = state.users.find((u) => Number(u.id) === Number(app.user_id)) || {};
  const region = state.regions.find((r) => Number(r.id) === Number(app.region_id)) || {};
  const office = state.tax_offices.find((o) => Number(o.id) === Number(app.tax_office_id)) || {};
  const town = state.towns.find((t) => Number(t.id) === Number(app.town_id)) || {};
  const officer = state.users.find((u) => Number(u.id) === Number(app.assigned_officer_id)) || null;
  const inspector = state.users.find((u) => Number(u.id) === Number(app.assigned_inspector_id)) || null;
  const finance = state.users.find((u) => Number(u.id) === Number(app.assigned_finance_id)) || null;
  const approver = state.users.find((u) => Number(u.id) === Number(app.assigned_approver_id)) || null;
  const cert = state.issued_certificates.find((c) => Number(c.application_id) === Number(app.id)) || null;

  return {
    ...app,
    taxpayer_name: taxpayer.full_name || 'Unknown Taxpayer',
    taxpayer_email: taxpayer.email || '',
    taxpayer_tin: taxpayer.tin || '',
    business_name: taxpayer.business_name || '',
    region_name: region.name || '',
    region_name_am: region.name_am || '',
    office_name: office.name || town.name || '',
    town_name: town.name || '',
    assigned_officer_name: officer ? officer.full_name : null,
    assigned_inspector_name: inspector ? inspector.full_name : null,
    assigned_finance_name: finance ? finance.full_name : null,
    assigned_approver_name: approver ? approver.full_name : null,
    certificate: cert
  };
}

// GET /api/v2/applications — Searchable, filterable, paginated, strictly RBAC-scoped
router.get('/', auth, async (req, res) => {
  try {
    const state = store.getState();
    const {
      search = '',
      status = '',
      region_id = '',
      tax_office_id = '',
      assigned_officer_id = '',
      from_date = '',
      to_date = '',
      sort_by = 'submitted_at',
      sort_dir = 'desc',
      page = 1,
      limit = 15
    } = req.query;

    let items = state.tcc_applications
      .filter((app) => canAccessApplication(req.user, app))
      .map((app) => hydrateApplication(app, state));

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (a) =>
          String(a.application_number || '').toLowerCase().includes(q) ||
          String(a.taxpayer_name || '').toLowerCase().includes(q) ||
          String(a.taxpayer_tin || '').toLowerCase().includes(q) ||
          String(a.business_name || '').toLowerCase().includes(q) ||
          String(a.purpose || '').toLowerCase().includes(q)
      );
    }

    if (status) {
      items = items.filter((a) => String(a.status) === String(status));
    }
    if (region_id) {
      items = items.filter((a) => String(a.region_id) === String(region_id));
    }
    if (tax_office_id) {
      items = items.filter((a) => String(a.tax_office_id) === String(tax_office_id));
    }
    if (assigned_officer_id) {
      items = items.filter((a) => String(a.assigned_officer_id) === String(assigned_officer_id));
    }
    if (from_date) {
      const fromTs = new Date(from_date).getTime();
      items = items.filter((a) => new Date(a.submitted_at).getTime() >= fromTs);
    }
    if (to_date) {
      const toTs = new Date(to_date).getTime() + 86400000;
      items = items.filter((a) => new Date(a.submitted_at).getTime() <= toTs);
    }

    const dir = String(sort_dir).toLowerCase() === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      const va = a[sort_by] || '';
      const vb = b[sort_by] || '';
      return String(va).localeCompare(String(vb)) * dir;
    });

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const total = items.length;
    const paged = items.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.json({
      applications: paged,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        total_pages: Math.max(1, Math.ceil(total / limitNum))
      }
    });
  } catch (err) {
    console.error('List applications error:', err);
    res.status(500).json({ error: 'Failed to load applications' });
  }
});

// POST /api/v2/applications — Stage 2: Submit new TCC application
router.post(
  '/',
  auth,
  requirePermission('applications:create'),
  docUpload.array('documents', 5),
  async (req, res) => {
    try {
      const state = store.getState();
      const {
        purpose,
        taxpayer_category,
        region_id,
        tax_office_id,
        notes,
        requires_payment,
        renewal_of_certificate_id
      } = req.body;

      if (!purpose || !String(purpose).trim()) {
        return res.status(400).json({ error: 'Application purpose is required' });
      }

      const cleanPurpose = String(purpose).trim();
      const user = state.users.find((u) => Number(u.id) === Number(req.user.user_id));

      // Duplicate submission prevention for same purpose while active
      const duplicate = state.tcc_applications.find(
        (a) =>
          Number(a.user_id) === Number(req.user.user_id) &&
          a.purpose.toLowerCase() === cleanPurpose.toLowerCase() &&
          ACTIVE_NON_TERMINAL_STATUSES.includes(a.status)
      );
      if (duplicate) {
        return res.status(400).json({
          error: `An active application (${duplicate.application_number}) already exists for "${cleanPurpose}".`
        });
      }

      const regId = Number(region_id || user?.region_id || 1);
      const office =
        state.tax_offices.find((o) =>
          tax_office_id ? Number(o.id) === Number(tax_office_id) : Number(o.region_id) === regId
        ) || state.tax_offices[0];

      const feeSetting = Number(state.system_settings?.standard_clearance_fee_etb || 250);
      const needPay = requires_payment === 'false' || requires_payment === false ? false : true;
      const appId = store.nextId('tcc_applications');
      const appNumber = `TCC-ETH-${new Date().getFullYear()}-${String(100000 + appId)}`;
      const nowIso = new Date().toISOString();

      const newApp = {
        id: appId,
        application_number: appNumber,
        user_id: req.user.user_id,
        taxpayer_category: taxpayer_category === 'INDIVIDUAL' ? 'INDIVIDUAL' : user?.taxpayer_category || 'BUSINESS',
        purpose: cleanPurpose,
        notes: notes || '',
        region_id: regId,
        town_id: office?.town_id || user?.town_id || 1,
        tax_office_id: office?.id || null,
        status: 'SUBMITTED',
        payment_status: needPay ? 'PENDING' : 'NOT_REQUIRED',
        assessment_outcome: null,
        payment_amount: needPay ? feeSetting : 0,
        renewal_of_certificate_id: renewal_of_certificate_id ? Number(renewal_of_certificate_id) : null,
        submitted_at: nowIso,
        updated_at: nowIso
      };

      state.tcc_applications.unshift(newApp);

      // Save uploaded documents
      const files = req.files || [];
      for (const file of files) {
        state.application_documents.push({
          id: store.nextId('application_documents'),
          application_id: appId,
          uploaded_by: req.user.user_id,
          document_type: req.body.document_type || 'Supporting Document',
          file_name: file.originalname,
          file_path: file.path,
          mime_type: file.mimetype,
          file_size: file.size,
          is_verified: false,
          uploaded_at: nowIso
        });
      }

      state.application_history.push({
        id: store.nextId('application_history'),
        application_id: appId,
        actor_id: req.user.user_id,
        actor_name: req.user.full_name,
        actor_role: getEffectiveRole(req.user),
        from_status: null,
        to_status: 'SUBMITTED',
        action: renewal_of_certificate_id ? 'Renewal Application Submitted' : 'Application Submitted',
        comment: notes || `Submitted for ${cleanPurpose}`,
        created_at: nowIso
      });

      store.saveState();

      await notifyOfficeRoles({
        regionId: regId,
        taxOfficeId: office?.id,
        roles: ['tax_officer', 'regional_admin'],
        title: `New TCC Application: ${appNumber}`,
        titleAm: `አዲስ የTCC ማመልከቻ: ${appNumber}`,
        message: `${req.user.full_name} submitted a new application for ${cleanPurpose}.`,
        messageAm: `${req.user.full_name} ለ${cleanPurpose} አዲስ ማመልከቻ አስገብተዋል።`,
        type: 'application',
        resourceType: 'application',
        resourceId: appId
      });

      await logAudit({
        user: req.user,
        action: 'SUBMIT_APPLICATION',
        resourceType: 'tcc_application',
        resourceId: appId,
        regionId: regId,
        details: { application_number: appNumber, purpose: cleanPurpose },
        ipAddress: req.ip
      });

      res.status(201).json({
        success: true,
        application: hydrateApplication(newApp, state)
      });
    } catch (err) {
      console.error('Submit application error:', err);
      res.status(500).json({ error: 'Failed to submit application' });
    }
  }
);

// GET /api/v2/applications/:id — Full application detail with history, docs, assessment, payment, approval
router.get('/:id', auth, async (req, res) => {
  try {
    const state = store.getState();
    const app = state.tcc_applications.find((a) => Number(a.id) === Number(req.params.id));
    if (!app) return res.status(404).json({ error: 'Application not found' });

    if (!canAccessApplication(req.user, app)) {
      return res.status(403).json({ error: 'Access denied to this application' });
    }

    const documents = state.application_documents.filter((d) => Number(d.application_id) === Number(app.id));
    const history = state.application_history
      .filter((h) => Number(h.application_id) === Number(app.id))
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const assessments = state.tax_assessments.filter((a) => Number(a.application_id) === Number(app.id));
    const payments = state.tax_payments.filter((p) => Number(p.application_id) === Number(app.id));
    const payment_verifications = state.payment_verifications.filter((v) => Number(v.application_id) === Number(app.id));
    const approvals = state.approval_records.filter((r) => Number(r.application_id) === Number(app.id));
    const assignable_staff = state.users
      .filter(
        (u) =>
          u.is_active !== false &&
          ['tax_officer', 'tax_inspector', 'finance_officer', 'approval_officer'].includes(u.role) &&
          (!app.region_id || !u.region_id || Number(u.region_id) === Number(app.region_id))
      )
      .map((u) => ({ id: u.id, full_name: u.full_name, role: u.role, email: u.email }));

    res.json({
      application: hydrateApplication(app, state),
      documents,
      history,
      assessments,
      payments,
      payment_verifications,
      approvals,
      assignable_staff
    });
  } catch (err) {
    console.error('Get application detail error:', err);
    res.status(500).json({ error: 'Failed to load application details' });
  }
});

// POST /api/v2/applications/:id/assign — Assign officers to application
router.post('/:id/assign', auth, requirePermission('applications:assign'), async (req, res) => {
  try {
    const state = store.getState();
    const app = state.tcc_applications.find((a) => Number(a.id) === Number(req.params.id));
    if (!app) return res.status(404).json({ error: 'Application not found' });
    if (!canAccessApplication(req.user, app)) return res.status(403).json({ error: 'Access denied' });

    const { assigned_officer_id, assigned_inspector_id, assigned_finance_id, assigned_approver_id, notes } = req.body;
    if (assigned_officer_id) app.assigned_officer_id = Number(assigned_officer_id);
    if (assigned_inspector_id) app.assigned_inspector_id = Number(assigned_inspector_id);
    if (assigned_finance_id) app.assigned_finance_id = Number(assigned_finance_id);
    if (assigned_approver_id) app.assigned_approver_id = Number(assigned_approver_id);
    app.updated_at = new Date().toISOString();

    state.application_history.push({
      id: store.nextId('application_history'),
      application_id: app.id,
      actor_id: req.user.user_id,
      actor_name: req.user.full_name,
      actor_role: getEffectiveRole(req.user),
      from_status: app.status,
      to_status: app.status,
      action: 'Officers Assigned',
      comment: notes || 'Application workflow staff updated.',
      created_at: new Date().toISOString()
    });
    store.saveState();

    for (const targetId of [assigned_officer_id, assigned_inspector_id, assigned_finance_id, assigned_approver_id].filter(Boolean)) {
      await notifyUser({
        userId: Number(targetId),
        title: `Application Assigned: ${app.application_number}`,
        titleAm: `ማመልከቻ ተመድቧል: ${app.application_number}`,
        message: `You have been assigned to application ${app.application_number}.`,
        messageAm: `ማመልከቻ ${app.application_number} ለእርስዎ ተመድቧል።`,
        type: 'assignment',
        resourceType: 'application',
        resourceId: app.id
      });
    }

    await logAudit({
      user: req.user,
      action: 'ASSIGN_APPLICATION',
      resourceType: 'tcc_application',
      resourceId: app.id,
      regionId: app.region_id,
      details: { assigned_officer_id, assigned_inspector_id, assigned_finance_id, assigned_approver_id },
      ipAddress: req.ip
    });

    res.json({ success: true, application: hydrateApplication(app, state) });
  } catch (err) {
    res.status(500).json({ error: 'Assignment failed' });
  }
});

// POST /api/v2/applications/:id/initial-review — Stage 3: Initial Review
router.post('/:id/initial-review', auth, requirePermission('applications:initial_review'), async (req, res) => {
  try {
    const state = store.getState();
    const app = state.tcc_applications.find((a) => Number(a.id) === Number(req.params.id));
    if (!app) return res.status(404).json({ error: 'Application not found' });
    if (!canAccessApplication(req.user, app)) return res.status(403).json({ error: 'Access denied' });

    const { decision, comment } = req.body;
    const valid = ['UNDER_INITIAL_REVIEW', 'CORRECTION_REQUIRED', 'ACCEPTED_FOR_ASSESSMENT'];
    if (!valid.includes(decision)) {
      return res.status(400).json({ error: 'Invalid initial review decision' });
    }
    if (decision === 'CORRECTION_REQUIRED' && !String(comment || '').trim()) {
      return res.status(400).json({ error: 'Correction instructions are required when requesting corrections' });
    }

    const fromStatus = app.status;
    app.status = decision;
    app.reviewed_by = req.user.user_id;
    app.reviewed_at = new Date().toISOString();
    app.updated_at = new Date().toISOString();
    if (decision === 'CORRECTION_REQUIRED') {
      app.correction_notes = comment;
    }

    state.application_history.push({
      id: store.nextId('application_history'),
      application_id: app.id,
      actor_id: req.user.user_id,
      actor_name: req.user.full_name,
      actor_role: getEffectiveRole(req.user),
      from_status: fromStatus,
      to_status: decision,
      action: `Initial Review: ${decision}`,
      comment: comment || '',
      created_at: new Date().toISOString()
    });
    store.saveState();

    await notifyUser({
      userId: app.user_id,
      title: `Application Update: ${app.application_number}`,
      titleAm: `የማመልከቻ ሁኔታ: ${app.application_number}`,
      message:
        decision === 'CORRECTION_REQUIRED'
          ? `Correction requested: ${comment}`
          : `Application status updated to ${decision}.`,
      messageAm:
        decision === 'CORRECTION_REQUIRED'
          ? `ማስተካከያ ተጠይቋል: ${comment}`
          : `የማመልከቻው ሁኔታ ወደ ${decision} ተቀይሯል።`,
      type: decision === 'CORRECTION_REQUIRED' ? 'correction' : 'workflow',
      resourceType: 'application',
      resourceId: app.id
    });

    await logAudit({
      user: req.user,
      action: 'INITIAL_REVIEW',
      resourceType: 'tcc_application',
      resourceId: app.id,
      regionId: app.region_id,
      details: { fromStatus, decision, comment },
      ipAddress: req.ip
    });

    res.json({ success: true, application: hydrateApplication(app, state) });
  } catch (err) {
    res.status(500).json({ error: 'Initial review failed' });
  }
});

// POST /api/v2/applications/:id/resubmit — Taxpayer responds to CORRECTION_REQUIRED
router.post(
  '/:id/resubmit',
  auth,
  requirePermission('applications:resubmit'),
  docUpload.array('documents', 5),
  async (req, res) => {
    try {
      const state = store.getState();
      const app = state.tcc_applications.find((a) => Number(a.id) === Number(req.params.id));
      if (!app) return res.status(404).json({ error: 'Application not found' });
      if (Number(app.user_id) !== Number(req.user.user_id)) {
        return res.status(403).json({ error: 'Access denied' });
      }
      if (!['CORRECTION_REQUIRED', 'RETURNED_FOR_REVIEW'].includes(app.status)) {
        return res.status(400).json({ error: 'Only applications requiring correction can be resubmitted' });
      }

      const nowIso = new Date().toISOString();
      const fromStatus = app.status;
      app.status = 'RESUBMITTED';
      if (req.body.notes) app.notes = req.body.notes;
      app.updated_at = nowIso;

      for (const file of req.files || []) {
        state.application_documents.push({
          id: store.nextId('application_documents'),
          application_id: app.id,
          uploaded_by: req.user.user_id,
          document_type: req.body.document_type || 'Corrected Document',
          file_name: file.originalname,
          file_path: file.path,
          mime_type: file.mimetype,
          file_size: file.size,
          is_verified: false,
          uploaded_at: nowIso
        });
      }

      state.application_history.push({
        id: store.nextId('application_history'),
        application_id: app.id,
        actor_id: req.user.user_id,
        actor_name: req.user.full_name,
        actor_role: 'taxpayer',
        from_status: fromStatus,
        to_status: 'RESUBMITTED',
        action: 'Taxpayer Resubmitted Corrections',
        comment: req.body.response_notes || 'Updated documents and details submitted.',
        created_at: nowIso
      });
      store.saveState();

      await notifyOfficeRoles({
        regionId: app.region_id,
        taxOfficeId: app.tax_office_id,
        roles: ['tax_officer', 'tax_inspector'],
        title: `Corrections Resubmitted: ${app.application_number}`,
        titleAm: `ማስተካከያ ቀርቧል: ${app.application_number}`,
        message: `${req.user.full_name} resubmitted corrected documents for ${app.application_number}.`,
        messageAm: `${req.user.full_name} ለ${app.application_number} የተስተካከሉ ሰነዶችን አስገብተዋል።`,
        type: 'workflow',
        resourceType: 'application',
        resourceId: app.id
      });

      res.json({ success: true, application: hydrateApplication(app, state) });
    } catch (err) {
      res.status(500).json({ error: 'Resubmission failed' });
    }
  }
);

// POST /api/v2/applications/:id/assess — Stage 4: Tax Assessment
router.post('/:id/assess', auth, requirePermission('applications:assess', 'applications:inspect'), async (req, res) => {
  try {
    const state = store.getState();
    const app = state.tcc_applications.find((a) => Number(a.id) === Number(req.params.id));
    if (!app) return res.status(404).json({ error: 'Application not found' });
    if (!canAccessApplication(req.user, app)) return res.status(403).json({ error: 'Access denied' });

    const { outcome, outstanding_amount = 0, findings, evidence_notes = '' } = req.body;
    const validOutcomes = ['CLEAR', 'OUTSTANDING_TAX', 'UNDER_INVESTIGATION', 'ADDITIONAL_DOCUMENTS_REQUIRED'];
    if (!validOutcomes.includes(outcome)) {
      return res.status(400).json({ error: 'Invalid assessment outcome' });
    }
    if (!String(findings || '').trim()) {
      return res.status(400).json({ error: 'Assessment findings are required' });
    }

    const nowIso = new Date().toISOString();
    const assessment = {
      id: store.nextId('tax_assessments'),
      application_id: app.id,
      officer_id: req.user.user_id,
      officer_name: req.user.full_name,
      outcome,
      outstanding_amount: Number(outstanding_amount) || 0,
      obligations_checked: true,
      findings: String(findings).trim(),
      evidence_notes: String(evidence_notes || '').trim(),
      assessed_at: nowIso
    };
    state.tax_assessments.push(assessment);

    const fromStatus = app.status;
    app.assessment_outcome = outcome;
    if (outcome === 'OUTSTANDING_TAX' && Number(outstanding_amount) > 0) {
      app.payment_amount = Number(outstanding_amount);
      if (app.payment_status === 'NOT_REQUIRED') app.payment_status = 'PENDING';
    }

    if (outcome === 'ADDITIONAL_DOCUMENTS_REQUIRED') {
      app.status = 'CORRECTION_REQUIRED';
      app.correction_notes = findings;
    } else if (
      outcome === 'CLEAR' &&
      (app.payment_status === 'VERIFIED' || app.payment_status === 'NOT_REQUIRED')
    ) {
      app.status = 'PENDING_APPROVAL';
    } else {
      app.status = 'ACCEPTED_FOR_ASSESSMENT';
    }
    app.updated_at = nowIso;

    state.application_history.push({
      id: store.nextId('application_history'),
      application_id: app.id,
      actor_id: req.user.user_id,
      actor_name: req.user.full_name,
      actor_role: getEffectiveRole(req.user),
      from_status: fromStatus,
      to_status: app.status,
      action: `Tax Assessment Recorded: ${outcome}`,
      comment: findings,
      created_at: nowIso
    });
    store.saveState();

    await notifyUser({
      userId: app.user_id,
      title: `Assessment Completed: ${app.application_number}`,
      titleAm: `የግብር ግምገማ ተጠናቋል: ${app.application_number}`,
      message: `Assessment outcome: ${outcome}. ${findings}`,
      messageAm: `የግምገማ ውጤት: ${outcome}። ${findings}`,
      type: 'assessment',
      resourceType: 'application',
      resourceId: app.id
    });

    await logAudit({
      user: req.user,
      action: 'RECORD_ASSESSMENT',
      resourceType: 'tcc_application',
      resourceId: app.id,
      regionId: app.region_id,
      details: { outcome, outstanding_amount, next_status: app.status },
      ipAddress: req.ip
    });

    res.json({ success: true, assessment, application: hydrateApplication(app, state) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to record assessment' });
  }
});

// POST /api/v2/applications/:id/payment-evidence — Stage 5a: Taxpayer submits payment evidence (NEVER auto-verifies!)
router.post(
  '/:id/payment-evidence',
  auth,
  requirePermission('payments:submit_evidence'),
  receiptUpload.single('receipt'),
  async (req, res) => {
    try {
      const state = store.getState();
      const app = state.tcc_applications.find((a) => Number(a.id) === Number(req.params.id));
      if (!app) return res.status(404).json({ error: 'Application not found' });
      if (Number(app.user_id) !== Number(req.user.user_id)) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const { payment_channel, transaction_reference, paid_amount } = req.body;
      if (!payment_channel || !transaction_reference) {
        return res.status(400).json({ error: 'Payment channel and transaction reference are required' });
      }
      const amountNum = Number(paid_amount || app.payment_amount || 0);
      if (amountNum <= 0) {
        return res.status(400).json({ error: 'Valid payment amount greater than zero is required' });
      }

      const nowIso = new Date().toISOString();
      const payment = {
        id: store.nextId('tax_payments'),
        user_id: req.user.user_id,
        application_id: app.id,
        tax_type_id: 1,
        region_id: app.region_id,
        town_id: app.town_id,
        paid_amount: amountNum,
        payment_channel: String(payment_channel).trim(),
        transaction_reference: String(transaction_reference).trim(),
        receipt_file_path: req.file ? req.file.path : '',
        payment_status: 'SUBMITTED',
        payment_date: nowIso,
        created_at: nowIso
      };
      state.tax_payments.unshift(payment);

      // Explicitly set SUBMITTED — NEVER auto-verified on upload
      app.payment_id = payment.id;
      app.payment_status = 'SUBMITTED';
      app.payment_amount = amountNum;
      app.payment_channel = payment.payment_channel;
      app.payment_reference = payment.transaction_reference;
      app.payment_date = nowIso;
      app.updated_at = nowIso;

      state.application_history.push({
        id: store.nextId('application_history'),
        application_id: app.id,
        actor_id: req.user.user_id,
        actor_name: req.user.full_name,
        actor_role: 'taxpayer',
        from_status: app.status,
        to_status: app.status,
        action: 'Payment Evidence Submitted',
        comment: `${payment.payment_channel} ref ${payment.transaction_reference} (ETB ${amountNum}) awaiting Finance Officer verification.`,
        created_at: nowIso
      });
      store.saveState();

      await notifyOfficeRoles({
        regionId: app.region_id,
        taxOfficeId: app.tax_office_id,
        roles: ['finance_officer', 'regional_admin'],
        title: `Payment Evidence Submitted: ${app.application_number}`,
        titleAm: `የክፍያ ማስረጃ ቀርቧል: ${app.application_number}`,
        message: `Ref ${payment.transaction_reference} (ETB ${amountNum}) requires Finance Officer verification.`,
        messageAm: `ማጣቀሻ ${payment.transaction_reference} (ETB ${amountNum}) የፋይናንስ ማረጋገጫ ይፈልጋል።`,
        type: 'payment',
        resourceType: 'application',
        resourceId: app.id
      });

      await logAudit({
        user: req.user,
        action: 'SUBMIT_PAYMENT_EVIDENCE',
        resourceType: 'tax_payment',
        resourceId: payment.id,
        regionId: app.region_id,
        details: { application_id: app.id, amount: amountNum, reference: payment.transaction_reference },
        ipAddress: req.ip
      });

      res.status(201).json({ success: true, payment, application: hydrateApplication(app, state) });
    } catch (err) {
      res.status(500).json({ error: 'Failed to submit payment evidence' });
    }
  }
);

// POST /api/v2/applications/:id/verify-payment — Stage 5b: Finance Officer confirms or rejects payment
router.post('/:id/verify-payment', auth, requirePermission('payments:verify'), async (req, res) => {
  try {
    const state = store.getState();
    const app = state.tcc_applications.find((a) => Number(a.id) === Number(req.params.id));
    if (!app) return res.status(404).json({ error: 'Application not found' });
    if (!canAccessApplication(req.user, app)) return res.status(403).json({ error: 'Access denied' });

    const { decision, notes = '' } = req.body;
    if (!['VERIFIED', 'REJECTED'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be VERIFIED or REJECTED' });
    }
    if (decision === 'REJECTED' && !String(notes).trim()) {
      return res.status(400).json({ error: 'Rejection reason is required when rejecting payment evidence' });
    }

    const nowIso = new Date().toISOString();
    const payment = state.tax_payments.find((p) => Number(p.application_id) === Number(app.id));
    if (payment) {
      payment.payment_status = decision;
    }

    state.payment_verifications.push({
      id: store.nextId('payment_verifications'),
      payment_id: payment ? payment.id : null,
      application_id: app.id,
      finance_officer_id: req.user.user_id,
      finance_officer_name: req.user.full_name,
      decision,
      notes: String(notes || '').trim(),
      verified_at: nowIso
    });

    const fromStatus = app.status;
    app.payment_status = decision;
    if (decision === 'VERIFIED' && app.assessment_outcome === 'CLEAR') {
      app.status = 'PENDING_APPROVAL';
    }
    app.updated_at = nowIso;

    state.application_history.push({
      id: store.nextId('application_history'),
      application_id: app.id,
      actor_id: req.user.user_id,
      actor_name: req.user.full_name,
      actor_role: getEffectiveRole(req.user),
      from_status: fromStatus,
      to_status: app.status,
      action: `Payment ${decision}`,
      comment: notes || `Payment evidence ${decision.toLowerCase()} by Finance Officer.`,
      created_at: nowIso
    });
    store.saveState();

    await notifyUser({
      userId: app.user_id,
      title: `Payment ${decision}: ${app.application_number}`,
      titleAm: `ክፍያ ${decision}: ${app.application_number}`,
      message:
        decision === 'VERIFIED'
          ? 'Your payment evidence was verified by Finance.'
          : `Payment evidence rejected: ${notes}`,
      messageAm:
        decision === 'VERIFIED'
          ? 'የክፍያ ማስረጃዎ በፋይናንስ ተረጋግጧል።'
          : `የክፍያ ማስረጃዎ ውድቅ ሆኗል: ${notes}`,
      type: 'payment',
      resourceType: 'application',
      resourceId: app.id
    });

    if (app.status === 'PENDING_APPROVAL') {
      await notifyOfficeRoles({
        regionId: app.region_id,
        taxOfficeId: app.tax_office_id,
        roles: ['approval_officer', 'regional_admin'],
        title: `Ready for Approval: ${app.application_number}`,
        titleAm: `ለማጽደቅ ዝግጁ: ${app.application_number}`,
        message: `Application ${app.application_number} is ready for final approval decision.`,
        messageAm: `ማመልከቻ ${app.application_number} ለመጨረሻ ውሳኔ ዝግጁ ነው።`,
        type: 'approval',
        resourceType: 'application',
        resourceId: app.id
      });
    }

    await logAudit({
      user: req.user,
      action: `PAYMENT_${decision}`,
      resourceType: 'tax_payment',
      resourceId: payment ? payment.id : app.id,
      regionId: app.region_id,
      details: { application_id: app.id, decision, notes },
      ipAddress: req.ip
    });

    res.json({ success: true, application: hydrateApplication(app, state) });
  } catch (err) {
    res.status(500).json({ error: 'Payment verification failed' });
  }
});

// POST /api/v2/applications/:id/decision — Stage 6 & 7: Approval Officer Final Decision & Certificate Generation
router.post('/:id/decision', auth, requirePermission('applications:approve'), async (req, res) => {
  try {
    const state = store.getState();
    const app = state.tcc_applications.find((a) => Number(a.id) === Number(req.params.id));
    if (!app) return res.status(404).json({ error: 'Application not found' });
    if (!canAccessApplication(req.user, app)) return res.status(403).json({ error: 'Access denied' });

    const { decision, reason = '' } = req.body;
    if (!['APPROVED', 'REJECTED', 'RETURNED_FOR_REVIEW'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be APPROVED, REJECTED, or RETURNED_FOR_REVIEW' });
    }
    if (['REJECTED', 'RETURNED_FOR_REVIEW'].includes(decision) && !String(reason).trim()) {
      return res.status(400).json({ error: 'A documented reason is required when rejecting or returning an application' });
    }

    if (decision === 'APPROVED') {
      if (app.assessment_outcome !== 'CLEAR') {
        return res.status(400).json({ error: 'Cannot approve: tax assessment outcome must be CLEAR' });
      }
      if (!['VERIFIED', 'NOT_REQUIRED'].includes(app.payment_status)) {
        return res.status(400).json({ error: 'Cannot approve: payment must be VERIFIED or NOT_REQUIRED' });
      }
    }

    const nowIso = new Date().toISOString();
    const fromStatus = app.status;
    app.status = decision;
    app.approved_by = req.user.user_id;
    app.approved_at = nowIso;
    app.updated_at = nowIso;
    if (decision === 'REJECTED') {
      app.rejection_reason = String(reason).trim();
    }

    state.approval_records.push({
      id: store.nextId('approval_records'),
      application_id: app.id,
      approval_officer_id: req.user.user_id,
      approval_officer_name: req.user.full_name,
      decision,
      reason: String(reason || '').trim(),
      decided_at: nowIso
    });

    let issuedCert = null;
    if (decision === 'APPROVED') {
      const taxpayer = state.users.find((u) => Number(u.id) === Number(app.user_id)) || {};
      const region = state.regions.find((r) => Number(r.id) === Number(app.region_id)) || {};
      const office = state.tax_offices.find((o) => Number(o.id) === Number(app.tax_office_id)) || {};

      const certId = store.nextId('issued_certificates');
      const tccNumber = `TCC-ETH-${new Date().getFullYear()}-${String(100000 + certId)}`;
      const validityMonths = parseInt(state.system_settings?.certificate_validity_months || '6', 10) || 6;
      const issueDate = new Date();
      const expiryDate = new Date(issueDate);
      expiryDate.setMonth(expiryDate.getMonth() + validityMonths);

      const verificationHash = crypto
        .createHash('sha256')
        .update(`${tccNumber}|${taxpayer.tin || app.user_id}|${issueDate.toISOString()}`)
        .digest('hex')
        .slice(0, 24)
        .toUpperCase();

      issuedCert = {
        id: certId,
        application_id: app.id,
        user_id: app.user_id,
        tcc_number: tccNumber,
        verification_hash: verificationHash,
        issue_date: issueDate.toISOString().slice(0, 10),
        expiry_date: expiryDate.toISOString().slice(0, 10),
        status: 'ACTIVE',
        issuing_authority: `${office.name || region.name || 'Federal Revenue Office'} — Ethiopian Ministry of Revenue`,
        region_id: app.region_id,
        tax_office_id: app.tax_office_id,
        issued_by: req.user.user_id,
        language: taxpayer.preferred_language || 'en',
        created_at: nowIso
      };
      state.issued_certificates.unshift(issuedCert);

      // If this was a renewal, mark the replaced certificate
      if (app.renewal_of_certificate_id) {
        const oldCert = state.issued_certificates.find(
          (c) => Number(c.id) === Number(app.renewal_of_certificate_id)
        );
        if (oldCert) {
          oldCert.status = 'REPLACED';
          oldCert.replaced_by_id = issuedCert.id;
        }
      }
    }

    state.application_history.push({
      id: store.nextId('application_history'),
      application_id: app.id,
      actor_id: req.user.user_id,
      actor_name: req.user.full_name,
      actor_role: getEffectiveRole(req.user),
      from_status: fromStatus,
      to_status: decision,
      action:
        decision === 'APPROVED'
          ? `Approved & Issued Certificate ${issuedCert.tcc_number}`
          : `Final Decision: ${decision}`,
      comment: reason || 'Decision recorded by Approval Officer.',
      created_at: nowIso
    });
    store.saveState();

    await notifyUser({
      userId: app.user_id,
      title:
        decision === 'APPROVED'
          ? `Certificate Issued: ${issuedCert.tcc_number}`
          : `Application ${decision}: ${app.application_number}`,
      titleAm:
        decision === 'APPROVED'
          ? `የምስክር ወረቀት ወጥቷል: ${issuedCert.tcc_number}`
          : `ማመልከቻ ${decision}: ${app.application_number}`,
      message:
        decision === 'APPROVED'
          ? `Congratulations! Your TCC ${issuedCert.tcc_number} is now active and ready to download.`
          : `Application decision: ${decision}. Reason: ${reason}`,
      messageAm:
        decision === 'APPROVED'
          ? `የግብር ንጹህነት የምስክር ወረቀትዎ ${issuedCert.tcc_number} ጸድቆ ለማውረድ ዝግጁ ነው።`
          : `ውሳኔ: ${decision}። ምክንያት: ${reason}`,
      type: decision === 'APPROVED' ? 'certificate' : 'workflow',
      resourceType: decision === 'APPROVED' ? 'certificate' : 'application',
      resourceId: decision === 'APPROVED' ? issuedCert.id : app.id
    });

    await logAudit({
      user: req.user,
      action: `${decision}_APPLICATION`,
      resourceType: 'tcc_application',
      resourceId: app.id,
      regionId: app.region_id,
      details: {
        application_number: app.application_number,
        decision,
        reason,
        tcc_number: issuedCert?.tcc_number || null
      },
      ipAddress: req.ip
    });

    res.json({
      success: true,
      application: hydrateApplication(app, state),
      certificate: issuedCert
    });
  } catch (err) {
    console.error('Approval decision error:', err);
    res.status(500).json({ error: 'Failed to record approval decision' });
  }
});

module.exports = router;
