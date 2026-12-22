import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiKey, FiCheckCircle } from 'react-icons/fi';
import api from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';

export default function ResetPasswordPage() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', { token, new_password: newPassword });
      setSuccess(res.data.message);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5" style={{ maxWidth: '480px' }}>
      <div className="etax-card">
        <h1 className="h4 fw-bold mb-1">{t('auth.resetPassword')}</h1>
        <p className="small mb-4" style={{ color: 'var(--text-muted)' }}>
          Enter your reset token and choose a new password.
        </p>

        {error && <div className="alert alert-danger small py-2">{error}</div>}
        {success && (
          <div className="alert alert-success small py-2 d-flex flex-column gap-2">
            <div className="d-flex align-items-center gap-2 fw-semibold">
              <FiCheckCircle size={15} />
              <span>{success}</span>
            </div>
            <Link to="/login" className="fw-semibold">{t('auth.login')}</Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <div>
            <label className="form-label small fw-semibold">Reset Token</label>
            <input className="etax-input font-mono" value={token} onChange={(e) => setToken(e.target.value)} required />
          </div>
          <div>
            <label className="form-label small fw-semibold">New Password</label>
            <input type="password" className="etax-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </div>
          <div>
            <label className="form-label small fw-semibold">{t('auth.confirmPassword')}</label>
            <input type="password" className="etax-input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          </div>
          <button type="submit" className="etax-btn-primary justify-content-center" disabled={loading}>
            <FiKey size={15} />
            <span>{loading ? t('common.loading') : t('auth.resetPassword')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
