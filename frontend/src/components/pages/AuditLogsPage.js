import React, { useCallback, useEffect, useState } from 'react';
import { FiSearch, FiShield, FiRefreshCw } from 'react-icons/fi';
import api from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';

export default function AuditLogsPage() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (actionFilter) params.append('action', actionFilter);
      const res = await api.get(`/v2/audit-logs?${params.toString()}`);
      setLogs(res.data.logs || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [search, actionFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const distinctActions = Array.from(new Set(logs.map((l) => l.action).filter(Boolean)));

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
            <FiShield size={20} />
            <span>{t('nav.auditLogs')}</span>
          </h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            Immutable security, authentication, RBAC, workflow & certificate verification audit trail
          </div>
        </div>
        <button type="button" className="etax-btn-outline" onClick={loadLogs}>
          <FiRefreshCw size={15} />
          <span>{t('common.refresh')}</span>
        </button>
      </div>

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
                placeholder="Search actor email, action, or resource type..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="col-md-5">
            <select
              className="etax-select"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
            >
              <option value="">All Action Types</option>
              {distinctActions.map((act) => (
                <option key={act} value={act}>{act}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      <div className="etax-card p-0 overflow-hidden">
        {loading ? (
          <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</div>
        ) : logs.length === 0 ? (
          <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.noData')}</div>
        ) : (
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Resource</th>
                  <th>Details</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono small" style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td>
                      <div className="fw-semibold small">{log.actor_email || 'anonymous'}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{log.actor_role}</div>
                    </td>
                    <td className="font-mono small fw-semibold">{log.action}</td>
                    <td className="font-mono small">
                      {log.resource_type} {log.resource_id ? `#${log.resource_id}` : ''}
                    </td>
                    <td className="font-mono small" style={{ maxWidth: '280px', wordBreak: 'break-word', color: 'var(--text-secondary)' }}>
                      {typeof log.details === 'string' ? log.details : JSON.stringify(log.details || {})}
                    </td>
                    <td className="font-mono small" style={{ color: 'var(--text-muted)' }}>{log.ip_address || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
