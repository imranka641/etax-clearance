import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiLock, FiMail, FiAlertCircle, FiArrowRight } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

export default function Login() {
  const { loginSession } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', { email, password });
      loginSession(res.data.token, res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5" style={{ maxWidth: '920px' }}>
      <div className="row g-4">
        <div className="col-md-8 col-lg-6 mx-auto">
          <div className="etax-card">
            <h1 className="h4 fw-bold mb-1">{t('auth.login')}</h1>
            <p className="small mb-4" style={{ color: 'var(--text-muted)' }}>
              {t('auth.loginTitle')}
            </p>

            {error && (
              <div className="alert alert-danger d-flex align-items-center gap-2 py-2 small" role="alert">
                <FiAlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-semibold" htmlFor="login-email">
                  {t('auth.email')}
                </label>
                <div className="position-relative">
                  <FiMail
                    size={15}
                    style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                  />
                  <input
                    id="login-email"
                    type="email"
                    className="etax-input"
                    style={{ paddingLeft: '36px' }}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@tax.gov.et"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="d-flex justify-content-between align-items-center">
                  <label className="form-label small fw-semibold" htmlFor="login-password">
                    {t('auth.password')}
                  </label>
                  <Link to="/forgot-password" className="small text-decoration-none">
                    {t('auth.forgotPassword')}
                  </Link>
                </div>
                <div className="position-relative">
                  <FiLock
                    size={15}
                    style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                  />
                  <input
                    id="login-password"
                    type="password"
                    className="etax-input"
                    style={{ paddingLeft: '36px' }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              <button type="submit" className="etax-btn-primary justify-content-center py-2" disabled={loading}>
                <span>{loading ? t('common.loading') : t('auth.login')}</span>
                {!loading && <FiArrowRight size={15} />}
              </button>
            </form>

            <div className="pt-3 mt-4 border-top small text-center" style={{ borderColor: 'var(--border-color)' }}>
              <span style={{ color: 'var(--text-muted)' }}>{t('auth.noAccount')} </span>
              <Link to="/register" className="fw-semibold text-decoration-none">
                {t('auth.register')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}