import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiArrowLeft, FiCheckCircle } from 'react-icons/fi';
import api from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [tokenPreview, setTokenPreview] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMessage(res.data.message);
      if (res.data.reset_token_preview) {
        setTokenPreview(res.data.reset_token_preview);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5" style={{ maxWidth: '480px' }}>
      <div className="etax-card">
        <h1 className="h4 fw-bold mb-1">{t('auth.forgotPassword')}</h1>
        <p className="small mb-4" style={{ color: 'var(--text-muted)' }}>
          Enter your registered email address to receive a password reset token.
        </p>

        {error && <div className="alert alert-danger small py-2">{error}</div>}
        {message && (
          <div className="alert alert-success small py-2">
            <div className="d-flex align-items-center gap-2 fw-semibold">
              <FiCheckCircle size={15} />
              <span>{message}</span>
            </div>
            {tokenPreview && (
              <div className="mt-2">
                <div>Reset Token: <span className="font-mono">{tokenPreview}</span></div>
                <Link to={`/reset-password?token=${encodeURIComponent(tokenPreview)}`} className="fw-semibold">
                  Proceed to Reset Password
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <div>
            <label className="form-label small fw-semibold">{t('auth.email')}</label>
            <div className="position-relative">
              <FiMail size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="email"
                className="etax-input"
                style={{ paddingLeft: '36px' }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>
          <button type="submit" className="etax-btn-primary justify-content-center" disabled={loading}>
            {loading ? t('common.loading') : t('common.submit')}
          </button>
        </form>

        <div className="mt-4 pt-3 border-top small" style={{ borderColor: 'var(--border-color)' }}>
          <Link to="/login" className="text-decoration-none d-inline-flex align-items-center gap-1">
            <FiArrowLeft size={14} />
            <span>{t('auth.login')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
