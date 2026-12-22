import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiUserPlus, FiAlertCircle } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

export default function RegisterWithLocation() {
  const { loginSession } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [regions, setRegions] = useState([]);
  const [offices, setOffices] = useState([]);
  const [idFile, setIdFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    taxpayer_category: 'BUSINESS',
    full_name: '',
    tin: '',
    fayda_number: '',
    national_id_number: '',
    email: '',
    phone: '',
    business_name: '',
    business_type: 'General Trade',
    region_id: '',
    tax_office_id: '',
    password: '',
    confirm_password: ''
  });

  useEffect(() => {
    api.get('/locations/regions')
      .then((res) => setRegions(res.data.regions || []))
      .catch(() => setRegions([]));
  }, []);

  useEffect(() => {
    if (!form.region_id) {
      setOffices([]);
      return;
    }
    api.get(`/locations/tax-offices/${form.region_id}`)
      .then((res) => setOffices(res.data.offices || []))
      .catch(() => setOffices([]));
  }, [form.region_id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'region_id' ? { tax_office_id: '' } : {})
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k !== 'confirm_password' && v !== '') {
          payload.append(k, v);
        }
      });
      if (idFile) {
        payload.append('national_id_file', idFile);
      }

      const res = await api.post('/auth/register-with-id', payload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      loginSession(res.data.token, res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-4" style={{ maxWidth: '820px' }}>
      <div className="etax-card">
        <div className="mb-4">
          <h1 className="h4 fw-bold mb-1">{t('auth.createAccount')}</h1>
          <p className="small mb-0" style={{ color: 'var(--text-muted)' }}>
            Register as an Individual or Business taxpayer under your Ethiopian regional tax office.
          </p>
        </div>

        {error && (
          <div className="alert alert-danger d-flex align-items-center gap-2 small py-2" role="alert">
            <FiAlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.category')}</label>
              <select className="etax-select" name="taxpayer_category" value={form.taxpayer_category} onChange={handleChange}>
                <option value="BUSINESS">{t('auth.business')}</option>
                <option value="INDIVIDUAL">{t('auth.individual')}</option>
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.tin')} *</label>
              <input className="etax-input font-mono" name="tin" value={form.tin} onChange={handleChange} placeholder="ET0012345678" required />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.fullName')} *</label>
              <input className="etax-input" name="full_name" value={form.full_name} onChange={handleChange} required />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.email')} *</label>
              <input type="email" className="etax-input" name="email" value={form.email} onChange={handleChange} required />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.phone')}</label>
              <input className="etax-input font-mono" name="phone" value={form.phone} onChange={handleChange} placeholder="+2519..." />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.businessName')}</label>
              <input className="etax-input" name="business_name" value={form.business_name} onChange={handleChange} />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.fayda')}</label>
              <input className="etax-input font-mono" name="fayda_number" value={form.fayda_number} onChange={handleChange} />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.nationalId')}</label>
              <input className="etax-input font-mono" name="national_id_number" value={form.national_id_number} onChange={handleChange} />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.region')} *</label>
              <select className="etax-select" name="region_id" value={form.region_id} onChange={handleChange} required>
                <option value="">Select Region...</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.name_am ? `(${r.name_am})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.office')}</label>
              <select className="etax-select" name="tax_office_id" value={form.tax_office_id} onChange={handleChange} disabled={!form.region_id}>
                <option value="">Select Tax Office...</option>
                {offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-12">
              <label className="form-label small fw-semibold">National ID / Trade License Scan (PDF, JPG, PNG max 5MB)</label>
              <input
                type="file"
                className="form-control"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setIdFile(e.target.files?.[0] || null)}
              />
            </div>

            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.password')} *</label>
              <input type="password" className="etax-input" name="password" value={form.password} onChange={handleChange} required />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">{t('auth.confirmPassword')} *</label>
              <input type="password" className="etax-input" name="confirm_password" value={form.confirm_password} onChange={handleChange} required />
            </div>
          </div>

          <div className="d-flex justify-content-between align-items-center mt-4 pt-3 border-top" style={{ borderColor: 'var(--border-color)' }}>
            <div className="small">
              <span style={{ color: 'var(--text-muted)' }}>{t('auth.haveAccount')} </span>
              <Link to="/login" className="fw-semibold text-decoration-none">{t('auth.login')}</Link>
            </div>
            <button type="submit" className="etax-btn-primary" disabled={loading}>
              <FiUserPlus size={16} />
              <span>{loading ? t('common.loading') : t('auth.createAccount')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}