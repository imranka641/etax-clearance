import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FiArrowLeft,
  FiDownload,
  FiFileText,
  FiCheckCircle,
  FiCreditCard,
  FiUserCheck,
  FiClipboard,
  FiAward,
  FiUpload
} from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import StatusText from '../common/StatusText';

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasPermission, hasAnyPermission } = useAuth();
  const { language, t } = useLanguage();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // Action states
  const [assignForm, setAssignForm] = useState({
    assigned_officer_id: '',
    assigned_inspector_id: '',
    assigned_finance_id: '',
    assigned_approver_id: '',
    notes: ''
  });
  const [reviewForm, setReviewForm] = useState({ decision: 'ACCEPTED_FOR_ASSESSMENT', comment: '' });
  const [resubmitNotes, setResubmitNotes] = useState('');
  const [resubmitFiles, setResubmitFiles] = useState([]);
  const [assessForm, setAssessForm] = useState({
    outcome: 'CLEAR',
    outstanding_amount: '0',
    findings: '',
    evidence_notes: ''
  });
  const [paymentForm, setPaymentForm] = useState({
    payment_channel: 'Commercial Bank of Ethiopia (CBE)',
    transaction_reference: '',
    paid_amount: ''
  });
  const [receiptFile, setReceiptFile] = useState(null);
  const [verifyPaymentForm, setVerifyPaymentForm] = useState({ decision: 'VERIFIED', notes: '' });
  const [finalDecisionForm, setFinalDecisionForm] = useState({ decision: 'APPROVED', reason: '' });

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/v2/applications/${id}`);
      setDetail(res.data);
      const app = res.data.application;
      setAssignForm({
        assigned_officer_id: app.assigned_officer_id ? String(app.assigned_officer_id) : '',
        assigned_inspector_id: app.assigned_inspector_id ? String(app.assigned_inspector_id) : '',
        assigned_finance_id: app.assigned_finance_id ? String(app.assigned_finance_id) : '',
        assigned_approver_id: app.assigned_approver_id ? String(app.assigned_approver_id) : '',
        notes: ''
      });
      setPaymentForm((p) => ({
        ...p,
        paid_amount: p.paid_amount || String(app.payment_amount || 250)
      }));
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load application details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runAction = async (fn, successText) => {
    setBusy(true);
    setError('');
    setActionMessage('');
    try {
      await fn();
      setActionMessage(successText);
      await loadDetail();
    } catch (err) {
      setError(err.response?.data?.error || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async (certId, tccNumber, langCode) => {
    try {
      const res = await api.get(`/v2/certificates/${certId}/pdf?lang=${langCode}`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${tccNumber}-${langCode}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to download certificate PDF');
    }
  };

  if (loading) {
    return (
      <div className="py-5 text-center" style={{ color: 'var(--text-muted)' }}>
        <div className="spinner-border spinner-border-sm me-2" role="status" />
        <span>{t('common.loading')}</span>
      </div>
    );
  }

  if (!detail?.application) {
    return (
      <div className="etax-card">
        <div className="alert alert-danger mb-3">{error || 'Application not found.'}</div>
        <button type="button" className="etax-btn-outline" onClick={() => navigate('/applications')}>
          <FiArrowLeft size={15} />
          <span>{t('common.back')}</span>
        </button>
      </div>
    );
  }

  const {
    application: app,
    documents = [],
    history = [],
    assessments = [],
    payments = [],
    payment_verifications: paymentVerifications = [],
    approvals = [],
    assignable_staff: assignableStaff = []
  } = detail;

  const isOwner = Number(app.user_id) === Number(user?.user_id);
  const canAssign = hasPermission('applications:assign');
  const canInitialReview = hasPermission('applications:initial_review') && !['APPROVED', 'REJECTED'].includes(app.status);
  const canResubmit =
    isOwner &&
    hasPermission('applications:resubmit') &&
    ['CORRECTION_REQUIRED', 'RETURNED_FOR_REVIEW'].includes(app.status);
  const canAssess =
    hasAnyPermission('applications:assess', 'applications:inspect') && !['APPROVED', 'REJECTED'].includes(app.status);
  const canSubmitPayment =
    isOwner &&
    hasPermission('payments:submit_evidence') &&
    ['PENDING', 'REJECTED'].includes(app.payment_status) &&
    !['APPROVED', 'REJECTED'].includes(app.status);
  const canVerifyPayment =
    hasPermission('payments:verify') && app.payment_status === 'SUBMITTED' && !['APPROVED', 'REJECTED'].includes(app.status);
  const canApprove =
    hasPermission('applications:approve') && !['APPROVED', 'REJECTED'].includes(app.status);

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <h1 className="h4 fw-bold mb-0 font-mono">{app.application_number}</h1>
            <StatusText status={app.status} />
          </div>
          <div className="small mt-1" style={{ color: 'var(--text-muted)' }}>
            {app.taxpayer_name} ({app.taxpayer_tin}) · {app.purpose}
          </div>
        </div>
        <Link to="/applications" className="etax-btn-outline">
          <FiArrowLeft size={15} />
          <span>{t('common.back')}</span>
        </Link>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}
      {actionMessage && <div className="alert alert-success mb-0">{actionMessage}</div>}

      {app.status === 'CORRECTION_REQUIRED' && app.correction_notes && (
        <div className="alert alert-warning mb-0">
          <strong>Correction Requested:</strong> {app.correction_notes}
        </div>
      )}

      {/* Issued Certificate Banner */}
      {app.certificate && (
        <div className="etax-card">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <FiAward size={18} style={{ color: 'var(--brand-accent)' }} />
                <span className="fw-bold">{t('workflow.certificate')}</span>
                <StatusText status={app.certificate.status} />
              </div>
              <div className="small" style={{ color: 'var(--text-secondary)' }}>
                Number: <span className="font-mono fw-semibold">{app.certificate.tcc_number}</span> · Valid{' '}
                <span className="font-mono">{app.certificate.issue_date}</span> to{' '}
                <span className="font-mono">{app.certificate.expiry_date}</span>
              </div>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="etax-btn-primary"
                onClick={() => handleDownloadPdf(app.certificate.id, app.certificate.tcc_number, 'en')}
              >
                <FiDownload size={14} />
                <span>{t('workflow.downloadEnPdf')}</span>
              </button>
              <button
                type="button"
                className="etax-btn-outline"
                onClick={() => handleDownloadPdf(app.certificate.id, app.certificate.tcc_number, 'am')}
              >
                <FiDownload size={14} />
                <span>{t('workflow.downloadAmPdf')}</span>
              </button>
              <Link to={`/verify-certificate/${app.certificate.tcc_number}`} className="etax-btn-accent">
                {t('nav.verifyCertificate')}
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="row g-4">
        {/* Left Column: Summary, Docs, Assessments, Payments, Approvals */}
        <div className="col-lg-7 d-flex flex-column gap-4">
          <div className="etax-card">
            <h2 className="h6 fw-bold mb-3">Application & Jurisdiction Summary</h2>
            <div className="row g-3 small">
              <div className="col-sm-6">
                <div style={{ color: 'var(--text-muted)' }}>{t('auth.fullName')}</div>
                <div className="fw-semibold">{app.taxpayer_name}</div>
              </div>
              <div className="col-sm-6">
                <div style={{ color: 'var(--text-muted)' }}>{t('auth.businessName')}</div>
                <div className="fw-semibold">{app.business_name || '—'}</div>
              </div>
              <div className="col-sm-6">
                <div style={{ color: 'var(--text-muted)' }}>{t('auth.tin')}</div>
                <div className="font-mono fw-semibold">{app.taxpayer_tin}</div>
              </div>
              <div className="col-sm-6">
                <div style={{ color: 'var(--text-muted)' }}>{t('auth.region')}</div>
                <div className="fw-semibold">
                  {language === 'am' && app.region_name_am ? app.region_name_am : app.region_name}
                </div>
              </div>
              <div className="col-sm-6">
                <div style={{ color: 'var(--text-muted)' }}>{t('auth.office')}</div>
                <div className="fw-semibold">{app.office_name || '—'}</div>
              </div>
              <div className="col-sm-6">
                <div style={{ color: 'var(--text-muted)' }}>{t('workflow.taxAssessment')}</div>
                <div>{app.assessment_outcome ? <StatusText status={app.assessment_outcome} /> : 'Pending'}</div>
              </div>
              <div className="col-sm-6">
                <div style={{ color: 'var(--text-muted)' }}>{t('workflow.paymentVerification')}</div>
                <div>
                  <StatusText status={app.payment_status} />{' '}
                  {app.payment_amount ? <span className="font-mono ms-1">(ETB {Number(app.payment_amount).toLocaleString()})</span> : ''}
                </div>
              </div>
              <div className="col-sm-6">
                <div style={{ color: 'var(--text-muted)' }}>Assigned Officers</div>
                <div className="small">
                  {[app.assigned_officer_name, app.assigned_inspector_name, app.assigned_finance_name, app.assigned_approver_name]
                    .filter(Boolean)
                    .join(', ') || 'Unassigned'}
                </div>
              </div>
              {app.notes && (
                <div className="col-12">
                  <div style={{ color: 'var(--text-muted)' }}>Notes</div>
                  <div>{app.notes}</div>
                </div>
              )}
            </div>
          </div>

          {/* Supporting Documents */}
          <div className="etax-card">
            <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
              <FiFileText size={16} />
              <span>{t('workflow.documents')} ({documents.length})</span>
            </h2>
            {documents.length === 0 ? (
              <div className="small" style={{ color: 'var(--text-muted)' }}>{t('common.noData')}</div>
            ) : (
              <div className="table-responsive">
                <table className="etax-table">
                  <thead>
                    <tr>
                      <th>Document Type</th>
                      <th>File Name</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((d) => (
                      <tr key={d.id}>
                        <td className="small fw-semibold">{d.document_type}</td>
                        <td className="font-mono small">{d.file_name}</td>
                        <td className="font-mono small" style={{ color: 'var(--text-muted)' }}>
                          {new Date(d.uploaded_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Assessments & Payments History */}
          <div className="etax-card">
            <h2 className="h6 fw-bold mb-3">Assessments, Payments & Decisions</h2>
            <div className="d-flex flex-column gap-3 small">
              {assessments.map((a) => (
                <div key={`assess-${a.id}`} className="p-3 rounded border" style={{ borderColor: 'var(--border-color)' }}>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <strong>Tax Assessment ({a.officer_name})</strong>
                    <StatusText status={a.outcome} />
                  </div>
                  <div>{a.findings}</div>
                  {Number(a.outstanding_amount) > 0 && (
                    <div className="font-mono mt-1" style={{ color: 'var(--status-warning)' }}>
                      Outstanding Tax: ETB {Number(a.outstanding_amount).toLocaleString()}
                    </div>
                  )}
                </div>
              ))}
              {payments.map((p) => (
                <div key={`pay-${p.id}`} className="p-3 rounded border" style={{ borderColor: 'var(--border-color)' }}>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <strong>{p.payment_channel} · Ref <span className="font-mono">{p.transaction_reference}</span></strong>
                    <StatusText status={p.payment_status} />
                  </div>
                  <div className="font-mono">ETB {Number(p.paid_amount).toLocaleString()}</div>
                </div>
              ))}
              {paymentVerifications.map((pv) => (
                <div key={`pv-${pv.id}`} className="p-2 rounded" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  Finance Verification by <strong>{pv.finance_officer_name || 'Finance Officer'}</strong>:{' '}
                  <StatusText status={pv.decision} /> {pv.notes ? `— ${pv.notes}` : ''}
                </div>
              ))}
              {approvals.map((ap) => (
                <div key={`ap-${ap.id}`} className="p-2 rounded" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  Approval Decision by <strong>{ap.approval_officer_name || 'Approval Officer'}</strong>:{' '}
                  <StatusText status={ap.decision} /> {ap.reason ? `— ${ap.reason}` : ''}
                </div>
              ))}
              {assessments.length === 0 && payments.length === 0 && approvals.length === 0 && (
                <div style={{ color: 'var(--text-muted)' }}>No assessment or payment records recorded yet.</div>
              )}
            </div>
          </div>

          {/* Audit Timeline */}
          <div className="etax-card">
            <h2 className="h6 fw-bold mb-3">{t('workflow.historyTimeline')}</h2>
            <div className="d-flex flex-column gap-3">
              {history.map((h) => (
                <div key={h.id} className="pb-3 border-bottom" style={{ borderColor: 'var(--border-color)' }}>
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <span className="fw-semibold small">{h.action}</span>
                    <span className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      {new Date(h.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="small mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {h.actor_name} ({h.actor_role}) {h.comment ? `— ${h.comment}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Role-Authorized Workflow Actions */}
        <div className="col-lg-5 d-flex flex-column gap-4">
          {canResubmit && (
            <div className="etax-card">
              <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                <FiUpload size={16} />
                <span>{t('workflow.resubmitCorrections')}</span>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData();
                  fd.append('response_notes', resubmitNotes);
                  for (const f of resubmitFiles) fd.append('documents', f);
                  runAction(
                    () => api.post(`/v2/applications/${id}/resubmit`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
                    'Corrected documents resubmitted.'
                  );
                }}
                className="d-flex flex-column gap-3"
              >
                <textarea
                  className="etax-textarea"
                  rows={3}
                  placeholder="Describe the corrections made..."
                  value={resubmitNotes}
                  onChange={(e) => setResubmitNotes(e.target.value)}
                  required
                />
                <input
                  type="file"
                  className="etax-input"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setResubmitFiles(Array.from(e.target.files || []))}
                />
                <button type="submit" className="etax-btn-accent justify-content-center" disabled={busy}>
                  {t('workflow.resubmitCorrections')}
                </button>
              </form>
            </div>
          )}

          {canSubmitPayment && (
            <div className="etax-card">
              <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                <FiCreditCard size={16} />
                <span>{t('workflow.submitEvidence')}</span>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData();
                  fd.append('payment_channel', paymentForm.payment_channel);
                  fd.append('transaction_reference', paymentForm.transaction_reference);
                  fd.append('paid_amount', paymentForm.paid_amount);
                  if (receiptFile) fd.append('receipt', receiptFile);
                  runAction(
                    () =>
                      api.post(`/v2/applications/${id}/payment-evidence`, fd, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                      }),
                    'Payment evidence submitted and queued for Finance Officer verification.'
                  );
                }}
                className="d-flex flex-column gap-3"
              >
                <div>
                  <label className="form-label small fw-semibold">Payment Channel</label>
                  <select
                    className="etax-select"
                    value={paymentForm.payment_channel}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, payment_channel: e.target.value }))}
                  >
                    <option value="Commercial Bank of Ethiopia (CBE)">Commercial Bank of Ethiopia (CBE)</option>
                    <option value="Telebirr">Telebirr</option>
                    <option value="Awash Bank">Awash Bank</option>
                    <option value="Dashen Bank">Dashen Bank</option>
                    <option value="Bank of Abyssinia">Bank of Abyssinia</option>
                  </select>
                </div>
                <div>
                  <label className="form-label small fw-semibold">Transaction / Slip Reference *</label>
                  <input
                    type="text"
                    className="etax-input font-mono"
                    placeholder="e.g. CBE-FT-2026-88120"
                    value={paymentForm.transaction_reference}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, transaction_reference: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="form-label small fw-semibold">Paid Amount (ETB) *</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    className="etax-input font-mono"
                    value={paymentForm.paid_amount}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, paid_amount: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="form-label small fw-semibold">Receipt File (PDF / Image)</label>
                  <input
                    type="file"
                    className="etax-input"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                  />
                </div>
                <button type="submit" className="etax-btn-primary justify-content-center" disabled={busy}>
                  {t('workflow.submitEvidence')}
                </button>
              </form>
            </div>
          )}

          {canAssign && (
            <div className="etax-card">
              <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                <FiUserCheck size={16} />
                <span>Assign Review Staff</span>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(() => api.post(`/v2/applications/${id}/assign`, assignForm), 'Staff assignments updated.');
                }}
                className="d-flex flex-column gap-2"
              >
                <select
                  className="etax-select"
                  value={assignForm.assigned_officer_id}
                  onChange={(e) => setAssignForm((p) => ({ ...p, assigned_officer_id: e.target.value }))}
                >
                  <option value="">-- Select Tax Officer --</option>
                  {assignableStaff
                    .filter((s) => s.role === 'tax_officer')
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.full_name}</option>
                    ))}
                </select>
                <select
                  className="etax-select"
                  value={assignForm.assigned_inspector_id}
                  onChange={(e) => setAssignForm((p) => ({ ...p, assigned_inspector_id: e.target.value }))}
                >
                  <option value="">-- Select Tax Inspector --</option>
                  {assignableStaff
                    .filter((s) => s.role === 'tax_inspector')
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.full_name}</option>
                    ))}
                </select>
                <select
                  className="etax-select"
                  value={assignForm.assigned_finance_id}
                  onChange={(e) => setAssignForm((p) => ({ ...p, assigned_finance_id: e.target.value }))}
                >
                  <option value="">-- Select Finance Officer --</option>
                  {assignableStaff
                    .filter((s) => s.role === 'finance_officer')
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.full_name}</option>
                    ))}
                </select>
                <select
                  className="etax-select"
                  value={assignForm.assigned_approver_id}
                  onChange={(e) => setAssignForm((p) => ({ ...p, assigned_approver_id: e.target.value }))}
                >
                  <option value="">-- Select Approval Officer --</option>
                  {assignableStaff
                    .filter((s) => s.role === 'approval_officer')
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.full_name}</option>
                    ))}
                </select>
                <button type="submit" className="etax-btn-outline justify-content-center mt-1" disabled={busy}>
                  Save Assignments
                </button>
              </form>
            </div>
          )}

          {canInitialReview && (
            <div className="etax-card">
              <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                <FiClipboard size={16} />
                <span>{t('workflow.initialReview')}</span>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () => api.post(`/v2/applications/${id}/initial-review`, reviewForm),
                    'Initial review decision recorded.'
                  );
                }}
                className="d-flex flex-column gap-3"
              >
                <select
                  className="etax-select"
                  value={reviewForm.decision}
                  onChange={(e) => setReviewForm((p) => ({ ...p, decision: e.target.value }))}
                >
                  <option value="UNDER_INITIAL_REVIEW">{t('statuses.UNDER_INITIAL_REVIEW')}</option>
                  <option value="ACCEPTED_FOR_ASSESSMENT">{t('statuses.ACCEPTED_FOR_ASSESSMENT')}</option>
                  <option value="CORRECTION_REQUIRED">{t('statuses.CORRECTION_REQUIRED')}</option>
                </select>
                <textarea
                  className="etax-textarea"
                  rows={2}
                  placeholder="Review notes or correction instructions..."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((p) => ({ ...p, comment: e.target.value }))}
                  required={reviewForm.decision === 'CORRECTION_REQUIRED'}
                />
                <button type="submit" className="etax-btn-primary justify-content-center" disabled={busy}>
                  Record Initial Review
                </button>
              </form>
            </div>
          )}

          {canAssess && (
            <div className="etax-card">
              <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                <FiCheckCircle size={16} />
                <span>{t('workflow.taxAssessment')}</span>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () => api.post(`/v2/applications/${id}/assess`, assessForm),
                    'Tax assessment recorded.'
                  );
                }}
                className="d-flex flex-column gap-3"
              >
                <select
                  className="etax-select"
                  value={assessForm.outcome}
                  onChange={(e) => setAssessForm((p) => ({ ...p, outcome: e.target.value }))}
                >
                  <option value="CLEAR">{t('statuses.CLEAR')}</option>
                  <option value="OUTSTANDING_TAX">{t('statuses.OUTSTANDING_TAX')}</option>
                  <option value="UNDER_INVESTIGATION">{t('statuses.UNDER_INVESTIGATION')}</option>
                  <option value="ADDITIONAL_DOCUMENTS_REQUIRED">{t('statuses.ADDITIONAL_DOCUMENTS_REQUIRED')}</option>
                </select>
                {assessForm.outcome === 'OUTSTANDING_TAX' && (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="etax-input font-mono"
                    placeholder="Outstanding amount (ETB)"
                    value={assessForm.outstanding_amount}
                    onChange={(e) => setAssessForm((p) => ({ ...p, outstanding_amount: e.target.value }))}
                  />
                )}
                <textarea
                  className="etax-textarea"
                  rows={2}
                  placeholder="Tax obligation & compliance findings..."
                  value={assessForm.findings}
                  onChange={(e) => setAssessForm((p) => ({ ...p, findings: e.target.value }))}
                  required
                />
                <button type="submit" className="etax-btn-primary justify-content-center" disabled={busy}>
                  Submit Assessment
                </button>
              </form>
            </div>
          )}

          {canVerifyPayment && (
            <div className="etax-card">
              <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                <FiCreditCard size={16} />
                <span>{t('workflow.paymentVerification')}</span>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () => api.post(`/v2/applications/${id}/verify-payment`, verifyPaymentForm),
                    'Payment verification recorded.'
                  );
                }}
                className="d-flex flex-column gap-3"
              >
                <select
                  className="etax-select"
                  value={verifyPaymentForm.decision}
                  onChange={(e) => setVerifyPaymentForm((p) => ({ ...p, decision: e.target.value }))}
                >
                  <option value="VERIFIED">{t('workflow.verifyPayment')}</option>
                  <option value="REJECTED">{t('workflow.rejectPayment')}</option>
                </select>
                <textarea
                  className="etax-textarea"
                  rows={2}
                  placeholder="Reconciliation reference or rejection reason..."
                  value={verifyPaymentForm.notes}
                  onChange={(e) => setVerifyPaymentForm((p) => ({ ...p, notes: e.target.value }))}
                  required={verifyPaymentForm.decision === 'REJECTED'}
                />
                <button type="submit" className="etax-btn-accent justify-content-center" disabled={busy}>
                  Submit Finance Verification
                </button>
              </form>
            </div>
          )}

          {canApprove && (
            <div className="etax-card">
              <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                <FiAward size={16} />
                <span>{t('workflow.finalApproval')}</span>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () => api.post(`/v2/applications/${id}/decision`, finalDecisionForm),
                    'Final approval decision recorded.'
                  );
                }}
                className="d-flex flex-column gap-3"
              >
                <select
                  className="etax-select"
                  value={finalDecisionForm.decision}
                  onChange={(e) => setFinalDecisionForm((p) => ({ ...p, decision: e.target.value }))}
                >
                  <option value="APPROVED">{t('workflow.approveAndIssue')}</option>
                  <option value="RETURNED_FOR_REVIEW">{t('workflow.returnForReview')}</option>
                  <option value="REJECTED">{t('workflow.rejectApplication')}</option>
                </select>
                <textarea
                  className="etax-textarea"
                  rows={2}
                  placeholder="Approval notes or documented rejection/return reason..."
                  value={finalDecisionForm.reason}
                  onChange={(e) => setFinalDecisionForm((p) => ({ ...p, reason: e.target.value }))}
                  required={finalDecisionForm.decision !== 'APPROVED'}
                />
                <button type="submit" className="etax-btn-accent justify-content-center" disabled={busy}>
                  {t('common.confirm')}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
