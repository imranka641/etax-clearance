import React, { useCallback, useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { FiDownload, FiRefreshCw } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';

export default function ReportsAnalyticsPage() {
  const { effectiveRole } = useAuth();
  const { t } = useLanguage();
  const { theme } = useTheme();

  const [report, setReport] = useState(null);
  const [regions, setRegions] = useState([]);
  const [filters, setFilters] = useState({ region_id: '', from_date: '', to_date: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.region_id) params.append('region_id', filters.region_id);
      if (filters.from_date) params.append('from_date', filters.from_date);
      if (filters.to_date) params.append('to_date', filters.to_date);

      const [repRes, regRes] = await Promise.all([
        api.get(`/v2/reports?${params.toString()}`),
        api.get('/v2/regions?all=true')
      ]);
      setReport(repRes.data);
      setRegions(regRes.data.regions || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/v2/reports/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'ethiopia-tcc-report.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to export CSV report');
    }
  };

  const s = report?.summary || {};
  const officers = report?.officer_workload || [];
  const textColor = theme === 'dark' ? '#cbd5e1' : '#475569';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';

  const workloadChart = {
    labels: officers.map((o) => o.full_name),
    datasets: [
      {
        label: 'Assigned Applications',
        data: officers.map((o) => o.assigned_count),
        backgroundColor: '#1d4ed8',
        borderRadius: 4
      },
      {
        label: 'Completed Actions',
        data: officers.map((o) => o.completed_count),
        backgroundColor: '#059669',
        borderRadius: 4
      }
    ]
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">{t('nav.reports')}</h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            Live tax clearance throughput, assessment clearance, payment verification & officer workload
          </div>
        </div>
        <div className="d-flex gap-2">
          <button type="button" className="etax-btn-outline" onClick={loadReports}>
            <FiRefreshCw size={15} />
            <span>{t('common.refresh')}</span>
          </button>
          <button type="button" className="etax-btn-accent" onClick={handleExportCsv}>
            <FiDownload size={15} />
            <span>{t('common.exportCsv')}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="etax-card">
        <div className="row g-3 align-items-end">
          {['super_admin', 'federal_admin'].includes(effectiveRole) && (
            <div className="col-md-4">
              <label className="form-label small fw-semibold">{t('auth.region')}</label>
              <select
                className="etax-select"
                value={filters.region_id}
                onChange={(e) => setFilters((p) => ({ ...p, region_id: e.target.value }))}
              >
                <option value="">{t('common.allRegions')}</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
          )}
          <div className="col-md-3">
            <label className="form-label small fw-semibold">From Date</label>
            <input
              type="date"
              className="etax-input"
              value={filters.from_date}
              onChange={(e) => setFilters((p) => ({ ...p, from_date: e.target.value }))}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">To Date</label>
            <input
              type="date"
              className="etax-input"
              value={filters.to_date}
              onChange={(e) => setFilters((p) => ({ ...p, to_date: e.target.value }))}
            />
          </div>
          <div className="col-md-2">
            <button
              type="button"
              className="etax-btn-outline w-100 justify-content-center"
              onClick={() => setFilters({ region_id: '', from_date: '', to_date: '' })}
            >
              {t('common.reset')}
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      {loading ? (
        <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</div>
      ) : (
        <>
          <div className="row g-3">
            <div className="col-6 col-md-3">
              <div className="etax-kpi-card">
                <span className="etax-kpi-label">{t('dashboard.totalApplications')}</span>
                <span className="etax-kpi-value">{s.total_applications ?? 0}</span>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="etax-kpi-card">
                <span className="etax-kpi-label">{t('dashboard.approvedApplications')}</span>
                <span className="etax-kpi-value">{s.approved ?? 0}</span>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="etax-kpi-card">
                <span className="etax-kpi-label">Clear Assessments</span>
                <span className="etax-kpi-value">{s.assessments_clear ?? 0}</span>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="etax-kpi-card">
                <span className="etax-kpi-label">Payments Verified</span>
                <span className="etax-kpi-value">{s.payments_verified ?? 0}</span>
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-lg-6">
              <div className="etax-card h-100">
                <h2 className="h6 fw-bold mb-3">Officer Workload & Activity</h2>
                <div style={{ height: '270px' }}>
                  <Bar
                    data={workloadChart}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      scales: {
                        x: { ticks: { color: textColor }, grid: { display: false } },
                        y: { beginAtZero: true, ticks: { color: textColor, stepSize: 1 }, grid: { color: gridColor } }
                      },
                      plugins: { legend: { labels: { color: textColor } } }
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="etax-card h-100">
                <h2 className="h6 fw-bold mb-3">Staff Processing Breakdown</h2>
                <div className="table-responsive">
                  <table className="etax-table">
                    <thead>
                      <tr>
                        <th>Officer</th>
                        <th>Role</th>
                        <th className="text-end">Assigned</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {officers.map((o) => (
                        <tr key={o.id}>
                          <td className="fw-semibold small">{o.full_name}</td>
                          <td className="small">{t(`roles.${o.role}`)}</td>
                          <td className="text-end tabular-nums">{o.assigned_count}</td>
                          <td className="text-end tabular-nums">{o.completed_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
