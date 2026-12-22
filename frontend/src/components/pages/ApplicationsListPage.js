import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiSearch, FiPlusCircle, FiFilter, FiArrowUp, FiArrowDown } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import StatusText from '../common/StatusText';

const STATUS_OPTIONS = [
  'SUBMITTED',
  'UNDER_INITIAL_REVIEW',
  'CORRECTION_REQUIRED',
  'RESUBMITTED',
  'ACCEPTED_FOR_ASSESSMENT',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'RETURNED_FOR_REVIEW'
];

export default function ApplicationsListPage() {
  const { effectiveRole, hasPermission } = useAuth();
  const { language, t } = useLanguage();

  const [applications, setApplications] = useState([]);
  const [regions, setRegions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    region_id: '',
    sort_by: 'submitted_at',
    sort_dir: 'desc',
    page: 1
  });

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.search.trim()) params.append('search', filters.search.trim());
      if (filters.status) params.append('status', filters.status);
      if (filters.region_id) params.append('region_id', filters.region_id);
      params.append('sort_by', filters.sort_by);
      params.append('sort_dir', filters.sort_dir);
      params.append('page', String(filters.page));
      params.append('limit', '12');

      const res = await api.get(`/v2/applications?${params.toString()}`);
      setApplications(res.data.applications || []);
      setPagination(res.data.pagination || { total: 0, page: 1, limit: 12, total_pages: 1 });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load applications');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    api.get('/locations/regions')
      .then((res) => setRegions(res.data.regions || res.data || []))
      .catch(() => setRegions([]));
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const toggleSort = (field) => {
    setFilters((prev) => ({
      ...prev,
      sort_by: field,
      sort_dir: prev.sort_by === field && prev.sort_dir === 'desc' ? 'asc' : 'desc',
      page: 1
    }));
  };

  const SortIcon = ({ field }) => {
    if (filters.sort_by !== field) return null;
    return filters.sort_dir === 'asc' ? <FiArrowUp size={12} className="ms-1" /> : <FiArrowDown size={12} className="ms-1" />;
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">{t('nav.applications')}</h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            {pagination.total} {t('nav.applications').toLowerCase()}
          </div>
        </div>
        {hasPermission('applications:create') && (
          <Link to="/tcc/apply" className="etax-btn-accent">
            <FiPlusCircle size={15} />
            <span>{t('nav.newApplication')}</span>
          </Link>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="etax-card">
        <div className="row g-3 align-items-end">
          <div className="col-md-4">
            <label className="form-label small fw-semibold" htmlFor="app-search">{t('common.search')}</label>
            <div className="position-relative">
              <FiSearch
                size={15}
                style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                id="app-search"
                type="text"
                className="etax-input"
                style={{ paddingLeft: '34px' }}
                placeholder={t('common.searchPlaceholder')}
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
              />
            </div>
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold" htmlFor="app-status">{t('common.status')}</label>
            <select
              id="app-status"
              className="etax-select"
              value={filters.status}
              onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
            >
              <option value="">{t('common.allStatuses')}</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {t(`statuses.${st}`)}
                </option>
              ))}
            </select>
          </div>
          {['super_admin', 'federal_admin'].includes(effectiveRole) && (
            <div className="col-md-3">
              <label className="form-label small fw-semibold" htmlFor="app-region">{t('auth.region')}</label>
              <select
                id="app-region"
                className="etax-select"
                value={filters.region_id}
                onChange={(e) => setFilters((p) => ({ ...p, region_id: e.target.value, page: 1 }))}
              >
                <option value="">{t('common.allRegions')}</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {language === 'am' && r.name_am ? r.name_am : r.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="col-md-2 d-flex gap-2">
            <button
              type="button"
              className="etax-btn-outline w-100 justify-content-center"
              onClick={() =>
                setFilters({ search: '', status: '', region_id: '', sort_by: 'submitted_at', sort_dir: 'desc', page: 1 })
              }
            >
              <FiFilter size={14} />
              <span>{t('common.reset')}</span>
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      {/* Applications Table */}
      <div className="etax-card p-0 overflow-hidden">
        {loading ? (
          <div className="py-5 text-center" style={{ color: 'var(--text-muted)' }}>
            <div className="spinner-border spinner-border-sm me-2" role="status" />
            <span>{t('common.loading')}</span>
          </div>
        ) : applications.length === 0 ? (
          <div className="py-5 text-center" style={{ color: 'var(--text-muted)' }}>
            <p className="mb-3">{t('common.noData')}</p>
            {hasPermission('applications:create') && (
              <Link to="/tcc/apply" className="etax-btn-primary">
                <FiPlusCircle size={15} />
                <span>{t('nav.newApplication')}</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('application_number')}>
                    Ref # <SortIcon field="application_number" />
                  </th>
                  <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('taxpayer_name')}>
                    {t('auth.fullName')} <SortIcon field="taxpayer_name" />
                  </th>
                  <th>{t('workflow.purpose')}</th>
                  <th>{t('auth.region')}</th>
                  <th>{t('workflow.taxAssessment')}</th>
                  <th>{t('workflow.paymentVerification')}</th>
                  <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('status')}>
                    {t('common.status')} <SortIcon field="status" />
                  </th>
                  <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('submitted_at')}>
                    {t('common.date')} <SortIcon field="submitted_at" />
                  </th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td className="font-mono small fw-semibold">{app.application_number}</td>
                    <td>
                      <div className="fw-semibold small">{app.taxpayer_name}</div>
                      <div className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        {app.taxpayer_tin}
                      </div>
                    </td>
                    <td className="small">{app.purpose}</td>
                    <td className="small">
                      <div>{language === 'am' && app.region_name_am ? app.region_name_am : app.region_name}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{app.office_name}</div>
                    </td>
                    <td>
                      {app.assessment_outcome ? (
                        <StatusText status={app.assessment_outcome} />
                      ) : (
                        <span className="small" style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                    <td>
                      <StatusText status={app.payment_status} />
                    </td>
                    <td>
                      <StatusText status={app.status} />
                    </td>
                    <td className="font-mono small" style={{ color: 'var(--text-muted)' }}>
                      {new Date(app.submitted_at).toLocaleDateString()}
                    </td>
                    <td>
                      <Link to={`/applications/${app.id}`} className="etax-btn-outline py-1 px-2 small">
                        {t('common.view')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.total_pages > 1 && (
          <div
            className="d-flex justify-content-between align-items-center px-3 py-2 border-top"
            style={{ borderColor: 'var(--border-color)' }}
          >
            <span className="small tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Page {pagination.page} / {pagination.total_pages} ({pagination.total})
            </span>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="etax-btn-outline py-1 px-2 small"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
              >
                Prev
              </button>
              <button
                type="button"
                className="etax-btn-outline py-1 px-2 small"
                disabled={pagination.page >= pagination.total_pages}
                onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
