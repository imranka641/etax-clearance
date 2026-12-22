import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiUpload, FiSend, FiArrowLeft } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

const PURPOSES = [
  'Government Tender Participation',
  'Business License Renewal',
  'Bank Loan Application',
  'Customs & Import Clearance',
  'Property / Asset Transfer',
  'Foreign Currency / Investment Permit',
  'Other Official Purpose'
];

export default function NewApplicationPage() {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const renewCertId = searchParams.get('renew') || '';

  const [regions, setRegions] = useState([]);
  const [offices, setOffices] = useState([]);
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    purpose: PURPOSES[0],
    custom_purpose: '',
    taxpayer_category: user?.taxpayer_category || 'BUSINESS',
    region_id: user?.region_id ? String(user.region_id) : '1',
    tax_office_id: user?.tax_office_id ? String(user.tax_office_id) : '',
    document_type: 'Business License & Tax Return',
    requires_payment: 'true',
    notes: ''
  });

  useEffect(() => {
    api.get('/locations/regions')
      .then((res) => setRegions(res.data.regions || res.data || []))
      .catch(() => setRegions([]));
  }, []);

  useEffect(() => {
    if (!form.region_id) {
      setOffices([]);
      return;
    }
    api.get(`/locations/tax-offices/${form.region_id}`)
      .then((res) => {
        const list = res.data.tax_offices || [];
        setOffices(list);
        if (list.length > 0 && !list.some((o) => String(o.id) === String(form.tax_office_id))) {
          setForm((prev) => ({ ...prev, tax_office_id: String(list[0].id) }));
        }
      })
      .catch(() => setOffices([]));
  }, [form.region_id, form.tax_office_id]);

  useEffect(() => {
    if (renewCertId) {
      api.get('/v2/certificates')
        .then((res) => {
          const cert = (res.data.certificates || []).find((c) => String(c.id) === String(renewCertId));
          if (cert) {
            setForm((prev) => ({
              ...prev,
              purpose: PURPOSES.includes(cert.purpose) ? cert.purpose : 'Other Official Purpose',
              custom_purpose: PURPOSES.includes(cert.purpose) ? '' : cert.purpose || '',
              region_id: cert.region_id ? String(cert.region_id) : prev.region_id,
              tax_office_id: cert.tax_office_id ? String(cert.tax_office_id) : prev.tax_office_id,
              notes: `Renewal request replacing certificate ${cert.tcc_number}`
            }));
          }
        })
        .catch(() => {});
    }
  }, [renewCertId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const finalPurpose =
      form.purpose === 'Other Official Purpose' ? form.custom_purpose.trim() : form.purpose;
    if (!finalPurpose) {
      setError('Please specify the purpose of your clearance certificate.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('purpose', finalPurpose);
      payload.append('taxpayer_category', form.taxpayer_category);
      payload.append('region_id', form.region_id);
      if (form.tax_office_id) payload.append('tax_office_id', form.tax_office_id);
      payload.append('document_type', form.document_type);
      payload.append('requires_payment', form.requires_payment);
      payload.append('notes', form.notes);
      if (renewCertId) payload.append('renewal_of_certificate_id', renewCertId);

      for (const file of files) {
        payload.append('documents', file);
      }

      const res = await api.post('/v2/applications', payload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data?.application?.id) {
        navigate(`/applications/${res.data.application.id}`);
      } else {
        navigate('/applications');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4" style={{ maxWidth: '860px' }}>
      <div className="d-flex align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-bold mb-1">
            {renewCertId ? 'Renew Tax Clearance Certificate' : t('workflow.applyNew')}
          </h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            {user?.full_name} · TIN <span className="font-mono">{user?.tin}</span>
          </div>
        </div>
        <button type="button" className="etax-btn-outline" onClick={() => navigate(-1)}>
          <FiArrowLeft size={15} />
          <span>{t('common.back')}</span>
        </button>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      <form onSubmit={handleSubmit} className="etax-card d-flex flex-column gap-4">
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="tcc-purpose">
              {t('workflow.purpose')} *
            </label>
            <select
              id="tcc-purpose"
              className="etax-select"
              value={form.purpose}
              onChange={(e) => setForm((p) => ({ ...p, purpose: e.target.value }))}
            >
              {PURPOSES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="tcc-category">
              {t('auth.category')}
            </label>
            <select
              id="tcc-category"
              className="etax-select"
              value={form.taxpayer_category}
              onChange={(e) => setForm((p) => ({ ...p, taxpayer_category: e.target.value }))}
            >
              <option value="BUSINESS">{t('auth.business')}</option>
              <option value="INDIVIDUAL">{t('auth.individual')}</option>
            </select>
          </div>

          {form.purpose === 'Other Official Purpose' && (
            <div className="col-12">
              <label className="form-label small fw-semibold" htmlFor="tcc-custom-purpose">
                Specify Purpose *
              </label>
              <input
                id="tcc-custom-purpose"
                type="text"
                className="etax-input"
                value={form.custom_purpose}
                onChange={(e) => setForm((p) => ({ ...p, custom_purpose: e.target.value }))}
                required
              />
            </div>
          )}

          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="tcc-region">
              {t('auth.region')} *
            </label>
            <select
              id="tcc-region"
              className="etax-select"
              value={form.region_id}
              onChange={(e) => setForm((p) => ({ ...p, region_id: e.target.value, tax_office_id: '' }))}
              required
            >
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {language === 'am' && r.name_am ? r.name_am : r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="tcc-office">
              {t('auth.office')}
            </label>
            <select
              id="tcc-office"
              className="etax-select"
              value={form.tax_office_id}
              onChange={(e) => setForm((p) => ({ ...p, tax_office_id: e.target.value }))}
            >
              {offices.length === 0 ? (
                <option value="">Regional Headquarters Office</option>
              ) : (
                offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {language === 'am' && o.name_am ? o.name_am : o.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="tcc-doctype">
              Document Type
            </label>
            <input
              id="tcc-doctype"
              type="text"
              className="etax-input"
              value={form.document_type}
              onChange={(e) => setForm((p) => ({ ...p, document_type: e.target.value }))}
            />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="tcc-fee-type">
              Clearance Fee Requirement
            </label>
            <select
              id="tcc-fee-type"
              className="etax-select"
              value={form.requires_payment}
              onChange={(e) => setForm((p) => ({ ...p, requires_payment: e.target.value }))}
            >
              <option value="true">Standard Fee / Tax Payment Required (ETB 250)</option>
              <option value="false">Exempt / Pre-Settled Annual Obligations</option>
            </select>
          </div>

          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="tcc-docs">
              <FiUpload size={14} className="me-1" />
              {t('workflow.documents')} (PDF, JPG, PNG · max 5 files, 5MB each)
            </label>
            <input
              id="tcc-docs"
              type="file"
              className="etax-input"
              multiple
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
            {files.length > 0 && (
              <div className="small mt-2" style={{ color: 'var(--text-muted)' }}>
                Selected: {files.map((f) => f.name).join(', ')}
              </div>
            )}
          </div>

          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="tcc-notes">
              Applicant Declaration & Notes
            </label>
            <textarea
              id="tcc-notes"
              rows={3}
              className="etax-textarea"
              placeholder="Provide supporting details, tax return periods, or reference numbers..."
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
        </div>

        <div className="d-flex justify-content-end gap-2 pt-2 border-top" style={{ borderColor: 'var(--border-color)' }}>
          <button type="button" className="etax-btn-outline" onClick={() => navigate('/applications')}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="etax-btn-accent" disabled={submitting}>
            <FiSend size={15} />
            <span>{submitting ? t('common.loading') : t('common.submit')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
