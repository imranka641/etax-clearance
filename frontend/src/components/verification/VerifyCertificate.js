import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FiSearch, FiCheckCircle, FiXCircle, FiShield, FiPrinter } from 'react-icons/fi';
import api from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import StatusText from '../common/StatusText';

export default function VerifyCertificate() {
  const { certificateNumber } = useParams();
  const { t } = useLanguage();

  const [certInput, setCertInput] = useState(certificateNumber || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const verifyNumber = async (num) => {
    const clean = String(num || '').trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await api.get(`/public/verify-certificate/${encodeURIComponent(clean)}`);
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.error || t('verify.invalidMessage'));
      if (err.response?.data) setResult(err.response.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (certificateNumber) {
      setCertInput(certificateNumber);
      verifyNumber(certificateNumber);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificateNumber]);

  const handleSubmit = (e) => {
    e.preventDefault();
    verifyNumber(certInput);
  };

  const cert = result?.certificate;

  return (
    <div className="container py-4" style={{ maxWidth: '820px' }}>
      <div className="etax-card mb-4">
        <div className="d-flex align-items-center gap-2 mb-2">
          <FiShield size={20} style={{ color: 'var(--brand-accent)' }} />
          <h1 className="h4 fw-bold mb-0">{t('verify.title')}</h1>
        </div>
        <p className="small mb-4" style={{ color: 'var(--text-muted)' }}>
          {t('verify.subtitle')}
        </p>

        <form onSubmit={handleSubmit} className="d-flex flex-column flex-sm-row gap-2">
          <input
            type="text"
            className="etax-input font-mono flex-grow-1"
            placeholder={t('verify.placeholder')}
            value={certInput}
            onChange={(e) => setCertInput(e.target.value)}
            required
          />
          <button type="submit" className="etax-btn-primary" disabled={loading}>
            <FiSearch size={15} />
            <span>{loading ? t('common.loading') : t('verify.verifyBtn')}</span>
          </button>
        </form>
      </div>

      {error && !cert && (
        <div className="etax-card d-flex align-items-center gap-3" style={{ borderColor: 'var(--status-danger)' }}>
          <FiXCircle size={24} style={{ color: 'var(--status-danger)', flexShrink: 0 }} />
          <div>
            <div className="fw-bold" style={{ color: 'var(--status-danger)' }}>{t('verify.invalidMessage')}</div>
            <div className="small" style={{ color: 'var(--text-muted)' }}>{error}</div>
          </div>
        </div>
      )}

      {cert && (
        <div className="etax-card">
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 pb-3 mb-3 border-bottom" style={{ borderColor: 'var(--border-color)' }}>
            <div className="d-flex align-items-center gap-2">
              {result.valid ? (
                <FiCheckCircle size={22} style={{ color: 'var(--status-success)' }} />
              ) : (
                <FiXCircle size={22} style={{ color: 'var(--status-danger)' }} />
              )}
              <div>
                <div className="fw-bold">
                  {cert.status === 'ACTIVE'
                    ? t('verify.validMessage')
                    : cert.status === 'REVOKED'
                    ? t('verify.revokedMessage')
                    : t('verify.expiredMessage')}
                </div>
                <div className="small font-mono" style={{ color: 'var(--text-muted)' }}>
                  {cert.tcc_number}
                </div>
              </div>
            </div>
            <div className="d-flex align-items-center gap-3">
              <StatusText status={cert.status} />
              <button type="button" className="etax-btn-outline" onClick={() => window.print()}>
                <FiPrinter size={14} />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="row g-3 small">
            <div className="col-sm-6">
              <div style={{ color: 'var(--text-muted)' }}>Taxpayer / Entity</div>
              <div className="fw-semibold">{cert.business_name || cert.taxpayer_name}</div>
            </div>
            <div className="col-sm-6">
              <div style={{ color: 'var(--text-muted)' }}>Masked TIN</div>
              <div className="fw-semibold font-mono">{cert.tin_masked}</div>
            </div>
            <div className="col-sm-6">
              <div style={{ color: 'var(--text-muted)' }}>Issue Date</div>
              <div className="fw-semibold tabular-nums">{cert.issue_date}</div>
            </div>
            <div className="col-sm-6">
              <div style={{ color: 'var(--text-muted)' }}>Expiry Date</div>
              <div className="fw-semibold tabular-nums">{cert.expiry_date}</div>
            </div>
            <div className="col-sm-6">
              <div style={{ color: 'var(--text-muted)' }}>Issuing Authority</div>
              <div className="fw-semibold">{cert.issuing_authority}</div>
            </div>
            <div className="col-sm-6">
              <div style={{ color: 'var(--text-muted)' }}>Verification Hash</div>
              <div className="fw-semibold font-mono">{cert.verification_hash}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}