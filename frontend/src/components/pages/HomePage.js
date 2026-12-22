import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiShield, FiCheckCircle, FiFileText, FiAward, FiSearch, FiArrowRight } from 'react-icons/fi';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';

export default function HomePage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [certQuery, setCertQuery] = useState('');
  const navigate = useNavigate();

  const handleQuickVerify = (e) => {
    e.preventDefault();
    if (!certQuery.trim()) return;
    navigate(`/verify-certificate/${encodeURIComponent(certQuery.trim())}`);
  };

  return (
    <div className="container py-5" style={{ maxWidth: '1160px' }}>
      <div className="row align-items-stretch g-4 mb-5">
        <div className="col-lg-7 d-flex flex-column justify-content-center">
          <p className="small fw-semibold mb-2" style={{ color: 'var(--brand-accent)' }}>
            {t('ministryName')}
          </p>
          <h1 className="fw-bold mb-3" style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}>
            {t('appName')}
          </h1>
          <p className="mb-4" style={{ color: 'var(--text-secondary)', fontSize: '15.5px', maxWidth: '60ch' }}>
            Streamlined digital Tax Clearance Certificate (TCC) applications, multi-stage tax assessment,
            verified payment reconciliation, bilingual PDF issuance, and instant QR verification across all 14 Ethiopian regions.
          </p>
          <div className="d-flex flex-wrap gap-3">
            {user ? (
              <Link to="/dashboard" className="etax-btn-primary">
                <span>{t('nav.dashboard')}</span>
                <FiArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="etax-btn-primary">
                  <span>{t('auth.login')}</span>
                  <FiArrowRight size={16} />
                </Link>
                <Link to="/register" className="etax-btn-outline">
                  <span>{t('auth.createAccount')}</span>
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="col-lg-5">
          <div className="etax-card h-100 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex align-items-center gap-2 mb-2">
                <FiShield size={18} style={{ color: 'var(--brand-accent)' }} />
                <h2 className="h5 mb-0 fw-bold">{t('verify.title')}</h2>
              </div>
              <p className="small mb-3" style={{ color: 'var(--text-muted)' }}>
                {t('verify.subtitle')}
              </p>
              <form onSubmit={handleQuickVerify} className="d-flex flex-column gap-3">
                <div>
                  <label className="form-label small fw-semibold" htmlFor="quick-cert-input">
                    {t('nav.certificates')}
                  </label>
                  <div className="position-relative">
                    <FiSearch
                      size={15}
                      style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                    />
                    <input
                      id="quick-cert-input"
                      type="text"
                      className="etax-input font-mono"
                      style={{ paddingLeft: '36px' }}
                      placeholder="TCC-ETH-2026-000101"
                      value={certQuery}
                      onChange={(e) => setCertQuery(e.target.value)}
                    />
                  </div>
                </div>
                <button type="submit" className="etax-btn-accent justify-content-center">
                  <FiCheckCircle size={16} />
                  <span>{t('verify.verifyBtn')}</span>
                </button>
              </form>
            </div>
            <div className="pt-3 mt-3 border-top small" style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}>
              Sample active certificate for testing: <span className="font-mono fw-semibold">TCC-ETH-2026-000101</span>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-md-4">
          <div className="etax-card h-100">
            <FiFileText size={20} style={{ color: 'var(--brand-secondary)' }} className="mb-2" />
            <h3 className="h6 fw-bold mb-2">01. Online TCC Application</h3>
            <p className="small mb-0" style={{ color: 'var(--text-secondary)' }}>
              Submit applications with supporting tax documents for government tenders, bank loans, trade license renewal, or customs clearance.
            </p>
          </div>
        </div>
        <div className="col-md-4">
          <div className="etax-card h-100">
            <FiCheckCircle size={20} style={{ color: 'var(--brand-accent)' }} className="mb-2" />
            <h3 className="h6 fw-bold mb-2">02. Verified Review & Finance</h3>
            <p className="small mb-0" style={{ color: 'var(--text-secondary)' }}>
              Transparent multi-actor review by Tax Officers, Inspectors, Finance Officers, and Approval Officers with full audit trails.
            </p>
          </div>
        </div>
        <div className="col-md-4">
          <div className="etax-card h-100">
            <FiAward size={20} style={{ color: 'var(--brand-primary)' }} className="mb-2" />
            <h3 className="h6 fw-bold mb-2">03. QR Digital Certificates</h3>
            <p className="small mb-0" style={{ color: 'var(--text-secondary)' }}>
              Download bilingual English & Amharic PDF certificates with cryptographic verification hashes and instant public QR checks.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
