import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiDownload, FiRefreshCw, FiSearch, FiCheckSquare, FiSlash, FiRotateCw } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import StatusText from '../common/StatusText';

export default function CertificatesPage() {
  const { effectiveRole, hasPermission } = useAuth();
  const { t } = useLanguage();

  const [certificates, setCertificates] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  const loadCertificates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (status) params.append('status', status);
      const res = await api.get(`/v2/certificates?${params.toString()}`);
      setCertificates(res.data.certificates || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load certificates');
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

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

  const handleRevoke = async (e) => {
    e.preventDefault();
    if (!revokeTarget) return;
    setRevoking(true);
    setError('');
    try {
      await api.post(`/v2/certificates/${revokeTarget.id}/revoke`, { reason: revokeReason });
      setRevokeTarget(null);
      setRevokeReason('');
      await loadCertificates();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to revoke certificate');
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">{t('nav.certificates')}</h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            {certificates.length} issued Tax Clearance Certificates
          </div>
        </div>
        <button type="button" className="etax-btn-outline" onClick={loadCertificates}>
          <FiRefreshCw size={15} />
          <span>{t('common.refresh')}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="etax-card">
        <div className="row g-3">
          <div className="col-md-7">
            <div className="position-relative">
              <FiSearch
                size={15}
                style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                className="etax-input"
                style={{ paddingLeft: '34px' }}
                placeholder="Search by TCC number, taxpayer name, or TIN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="col-md-5">
            <select
              className="etax-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">{t('common.allStatuses')}</option>
              <option value="ACTIVE">{t('statuses.ACTIVE')}</option>
              <option value="EXPIRING_SOON">{t('statuses.EXPIRING_SOON')}</option>
              <option value="EXPIRED">{t('statuses.EXPIRED')}</option>
              <option value="REVOKED">{t('statuses.REVOKED')}</option>
              <option value="REPLACED">{t('statuses.REPLACED')}</option>
            </select>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      {/* Certificates List */}
      <div className="etax-card p-0 overflow-hidden">
        {loading ? (
          <div className="py-5 text-center" style={{ color: 'var(--text-muted)' }}>
            <div className="spinner-border spinner-border-sm me-2" role="status" />
            <span>{t('common.loading')}</span>
          </div>
        ) : certificates.length === 0 ? (
          <div className="py-5 text-center" style={{ color: 'var(--text-muted)' }}>
            {t('common.noData')}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th>TCC Number</th>
                  <th>{t('auth.fullName')}</th>
                  <th>{t('auth.region')}</th>
                  <th>Issued</th>
                  <th>Expires</th>
                  <th>{t('common.status')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {certificates.map((cert) => (
                  <tr key={cert.id}>
                    <td className="font-mono small fw-semibold">{cert.tcc_number}</td>
                    <td>
                      <div className="fw-semibold small">{cert.taxpayer_name}</div>
                      <div className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        {cert.tin}
                      </div>
                    </td>
                    <td className="small">
                      <div>{cert.region_name}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{cert.office_name}</div>
                    </td>
                    <td className="font-mono small">{cert.issue_date}</td>
                    <td className="font-mono small">{cert.expiry_date}</td>
                    <td>
                      <StatusText status={cert.effective_status || cert.status} />
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <button
                          type="button"
                          className="etax-btn-outline py-1 px-2 small"
                          onClick={() => handleDownloadPdf(cert.id, cert.tcc_number, 'en')}
                          title="Download English PDF"
                        >
                          <FiDownload size={13} />
                          <span>EN</span>
                        </button>
                        <button
                          type="button"
                          className="etax-btn-outline py-1 px-2 small"
                          onClick={() => handleDownloadPdf(cert.id, cert.tcc_number, 'am')}
                          title="Download Amharic PDF"
                        >
                          <FiDownload size={13} />
                          <span>AM</span>
                        </button>
                        <Link
                          to={`/verify-certificate/${cert.tcc_number}`}
                          className="etax-btn-outline py-1 px-2 small"
                          title="Verify Publicly"
                        >
                          <FiCheckSquare size={13} />
                        </Link>
                        {effectiveRole === 'taxpayer' &&
                          ['ACTIVE', 'EXPIRING_SOON', 'EXPIRED'].includes(cert.effective_status || cert.status) && (
                            <Link
                              to={`/tcc/apply?renew=${cert.id}`}
                              className="etax-btn-accent py-1 px-2 small"
                            >
                              <FiRotateCw size={13} />
                              <span>Renew</span>
                            </Link>
                          )}
                        {hasPermission('certificates:revoke') && cert.status !== 'REVOKED' && (
                          <button
                            type="button"
                            className="etax-btn-outline py-1 px-2 small"
                            style={{ color: 'var(--status-danger)' }}
                            onClick={() => {
                              setRevokeTarget(cert);
                              setRevokeReason('');
                            }}
                          >
                            <FiSlash size={13} />
                            <span>Revoke</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Revoke Certificate Inline Panel */}
      {revokeTarget && (
        <div className="etax-card">
          <h2 className="h6 fw-bold mb-2" style={{ color: 'var(--status-danger)' }}>
            Revoke Certificate <span className="font-mono">{revokeTarget.tcc_number}</span>
          </h2>
          <form onSubmit={handleRevoke} className="d-flex flex-column gap-3">
            <textarea
              className="etax-textarea"
              rows={2}
              placeholder="Documented reason for revocation..."
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              required
            />
            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-danger btn-sm" disabled={revoking}>
                {revoking ? t('common.loading') : 'Confirm Revocation'}
              </button>
              <button
                type="button"
                className="etax-btn-outline py-1 px-3 small"
                onClick={() => setRevokeTarget(null)}
              >
                {t('common.cancel')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
