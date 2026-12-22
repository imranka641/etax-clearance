import React, { useEffect, useState } from 'react';
import { FiSave, FiSettings } from 'react-icons/fi';
import api from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';

export default function SystemSettingsPage() {
  const { t } = useLanguage();
  const [settings, setSettings] = useState({
    certificate_validity_months: '6',
    renewal_window_days: '30',
    standard_clearance_fee_etb: '250',
    allow_self_registration: 'true',
    default_language: 'en'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/v2/settings')
      .then((res) => {
        if (res.data?.settings) setSettings(res.data.settings);
      })
      .catch((err) => setError(err.response?.data?.error || 'Failed to load settings'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMsg('');
    try {
      const res = await api.put('/v2/settings', settings);
      if (res.data?.settings) setSettings(res.data.settings);
      setMsg('System configuration updated successfully.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>
        {t('common.loading')}
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-4" style={{ maxWidth: '760px' }}>
      <div>
        <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
          <FiSettings size={20} />
          <span>{t('nav.settings')}</span>
        </h1>
        <div className="small" style={{ color: 'var(--text-muted)' }}>
          National TCC validity, renewal thresholds, clearance fees & portal configuration
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}
      {msg && <div className="alert alert-success mb-0">{msg}</div>}

      <form onSubmit={handleSave} className="etax-card d-flex flex-column gap-3">
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="set-validity">
              Certificate Validity (Months)
            </label>
            <input
              id="set-validity"
              type="number"
              min="1"
              max="36"
              className="etax-input font-mono"
              value={settings.certificate_validity_months}
              onChange={(e) => setSettings((p) => ({ ...p, certificate_validity_months: e.target.value }))}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="set-renewal">
              Renewal Alert Window (Days Before Expiry)
            </label>
            <input
              id="set-renewal"
              type="number"
              min="1"
              max="180"
              className="etax-input font-mono"
              value={settings.renewal_window_days}
              onChange={(e) => setSettings((p) => ({ ...p, renewal_window_days: e.target.value }))}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="set-fee">
              Standard Clearance Fee (ETB)
            </label>
            <input
              id="set-fee"
              type="number"
              min="0"
              className="etax-input font-mono"
              value={settings.standard_clearance_fee_etb}
              onChange={(e) => setSettings((p) => ({ ...p, standard_clearance_fee_etb: e.target.value }))}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="set-lang">
              Default Portal Language
            </label>
            <select
              id="set-lang"
              className="etax-select"
              value={settings.default_language}
              onChange={(e) => setSettings((p) => ({ ...p, default_language: e.target.value }))}
            >
              <option value="en">English</option>
              <option value="am">አማርኛ (Amharic)</option>
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="set-selfreg">
              Taxpayer Self-Registration
            </label>
            <select
              id="set-selfreg"
              className="etax-select"
              value={settings.allow_self_registration}
              onChange={(e) => setSettings((p) => ({ ...p, allow_self_registration: e.target.value }))}
            >
              <option value="true">Enabled</option>
              <option value="false">Disabled (Admin Onboarding Only)</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-top d-flex justify-content-end" style={{ borderColor: 'var(--border-color)' }}>
          <button type="submit" className="etax-btn-primary" disabled={saving}>
            <FiSave size={15} />
            <span>{saving ? t('common.loading') : t('common.save')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
