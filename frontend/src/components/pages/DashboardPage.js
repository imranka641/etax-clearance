import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  FiPlusCircle,
  FiFileText,
  FiAward,
  FiRefreshCw,
  FiArrowRight,
  FiClock,
  FiBarChart2,
  FiCheckCircle
} from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';
import StatusText from '../common/StatusText';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

export default function DashboardPage() {
  const { user, effectiveRole, hasPermission, setUnreadNotifications } = useAuth();
  const { language, t } = useLanguage();
  const { theme } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/v2/dashboard');
      setData(res.data);
      if (typeof res.data.unread_notifications === 'number') {
        setUnreadNotifications(res.data.unread_notifications);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="py-5 text-center" style={{ color: 'var(--text-muted)' }}>
        <div className="spinner-border spinner-border-sm me-2" role="status" />
        <span>{t('common.loading')}</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="etax-card">
        <div className="alert alert-danger mb-3">{error || 'Unable to load metrics.'}</div>
        <button type="button" className="etax-btn-primary" onClick={loadDashboard}>
          <FiRefreshCw size={15} />
          <span>{t('common.refresh')}</span>
        </button>
      </div>
    );
  }

  const m = data.metrics || {};
  const isTaxpayer = effectiveRole === 'taxpayer';
  const textColor = theme === 'dark' ? '#cbd5e1' : '#475569';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';

  const kpis = isTaxpayer
    ? [
        { label: t('dashboard.totalApplications'), value: m.total_applications ?? 0 },
        { label: t('dashboard.underReview'), value: (m.pending_applications ?? 0) + (m.under_review ?? 0) },
        { label: t('dashboard.issuedCertificates'), value: m.issued_certificates ?? 0 },
        { label: t('dashboard.expiringCertificates'), value: m.expiring_certificates ?? 0 }
      ]
    : [
        { label: t('dashboard.totalTaxpayers'), value: m.total_taxpayers ?? 0 },
        { label: t('dashboard.totalApplications'), value: m.total_applications ?? 0 },
        { label: t('dashboard.pendingApplications'), value: m.pending_applications ?? 0 },
        { label: t('dashboard.underReview'), value: m.under_review ?? 0 },
        { label: t('dashboard.approvedApplications'), value: m.approved_applications ?? 0 },
        { label: t('dashboard.issuedCertificates'), value: m.issued_certificates ?? 0 },
        { label: t('dashboard.pendingPayments'), value: m.pending_payments ?? 0 },
        {
          label: t('dashboard.verifiedRevenue'),
          value: `ETB ${Number(m.verified_revenue_etb || 0).toLocaleString()}`
        }
      ];

  const breakdownEntries = Object.entries(data.status_breakdown || {});
  const statusLabels = breakdownEntries.map(([k]) => (t(`statuses.${k}`) !== `statuses.${k}` ? t(`statuses.${k}`) : k));
  const statusValues = breakdownEntries.map(([, v]) => v);
  const statusColors = breakdownEntries.map(([k]) => {
    if (k === 'APPROVED') return '#059669';
    if (k === 'REJECTED') return '#dc2626';
    if (k === 'CORRECTION_REQUIRED' || k === 'RETURNED_FOR_REVIEW') return '#d97706';
    if (k === 'PENDING_APPROVAL') return '#1d4ed8';
    return '#64748b';
  });

  const doughnutData = {
    labels: statusLabels.length > 0 ? statusLabels : [t('common.noData')],
    datasets: [
      {
        data: statusValues.length > 0 ? statusValues : [1],
        backgroundColor: statusValues.length > 0 ? statusColors : ['#cbd5e1'],
        borderWidth: 0
      }
    ]
  };

  const trends = data.monthly_trends || [];
  const barData = {
    labels: trends.map((x) => x.month),
    datasets: [
      {
        label: t('statuses.SUBMITTED'),
        data: trends.map((x) => x.submitted),
        backgroundColor: '#1d4ed8',
        borderRadius: 4
      },
      {
        label: t('statuses.APPROVED'),
        data: trends.map((x) => x.approved),
        backgroundColor: '#059669',
        borderRadius: 4
      },
      {
        label: t('statuses.REJECTED'),
        data: trends.map((x) => x.rejected),
        backgroundColor: '#dc2626',
        borderRadius: 4
      }
    ]
  };

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header & Quick Actions */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">
            {t('welcome')}, {user?.full_name}
          </h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            {t(`roles.${effectiveRole}`) || effectiveRole}
            {user?.tin ? ` · TIN ${user.tin}` : ''}
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="etax-btn-outline" onClick={loadDashboard}>
            <FiRefreshCw size={15} />
            <span>{t('common.refresh')}</span>
          </button>
          {hasPermission('applications:create') && (
            <Link to="/tcc/apply" className="etax-btn-accent">
              <FiPlusCircle size={15} />
              <span>{t('nav.newApplication')}</span>
            </Link>
          )}
          <Link to="/applications" className="etax-btn-primary">
            <FiFileText size={15} />
            <span>{t('nav.applications')}</span>
          </Link>
          {hasPermission('reports:view') && (
            <Link to="/reports" className="etax-btn-outline">
              <FiBarChart2 size={15} />
              <span>{t('nav.reports')}</span>
            </Link>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="row g-3">
        {kpis.map((kpi, idx) => (
          <div key={idx} className={isTaxpayer ? 'col-6 col-lg-3' : 'col-6 col-md-4 col-xl-3'}>
            <div className="etax-kpi-card h-100">
              <span className="etax-kpi-label">{kpi.label}</span>
              <span className="etax-kpi-value">{kpi.value}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="row g-4">
        <div className="col-lg-5">
          <div className="etax-card h-100 d-flex flex-column">
            <h2 className="h6 fw-bold mb-3">{t('dashboard.statusChartTitle')}</h2>
            <div className="flex-grow-1 d-flex align-items-center justify-content-center" style={{ minHeight: '250px', maxHeight: '280px' }}>
              <Doughnut
                data={doughnutData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { color: textColor, boxWidth: 12, padding: 14 }
                    }
                  }
                }}
              />
            </div>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="etax-card h-100 d-flex flex-column">
            <h2 className="h6 fw-bold mb-3">{t('dashboard.trendsChartTitle')}</h2>
            <div className="flex-grow-1" style={{ minHeight: '250px', maxHeight: '280px' }}>
              <Bar
                data={barData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    x: { ticks: { color: textColor }, grid: { display: false } },
                    y: { beginAtZero: true, ticks: { color: textColor, stepSize: 1 }, grid: { color: gridColor } }
                  },
                  plugins: {
                    legend: {
                      position: 'top',
                      labels: { color: textColor, boxWidth: 12 }
                    }
                  }
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Pending Action Queue & Recent Activity */}
      <div className="row g-4">
        <div className="col-lg-7">
          <div className="etax-card h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0 d-flex align-items-center gap-2">
                <FiClock size={16} style={{ color: 'var(--brand-secondary)' }} />
                <span>{t('dashboard.pendingTasksTitle')}</span>
              </h2>
              <Link to="/applications" className="small text-decoration-none d-flex align-items-center gap-1">
                <span>{t('common.view')}</span>
                <FiArrowRight size={13} />
              </Link>
            </div>
            {(data.pending_tasks || []).length === 0 ? (
              <div className="py-4 text-center small" style={{ color: 'var(--text-muted)' }}>
                <FiCheckCircle size={20} className="mb-2 d-block mx-auto" style={{ color: 'var(--status-success)' }} />
                <span>{t('common.noData')}</span>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="etax-table">
                  <thead>
                    <tr>
                      <th>Ref #</th>
                      <th>{t('auth.fullName')}</th>
                      <th>{t('workflow.purpose')}</th>
                      <th>{t('common.status')}</th>
                      <th>{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pending_tasks.map((task) => (
                      <tr key={task.id}>
                        <td className="font-mono small">{task.application_number}</td>
                        <td>
                          <div className="fw-semibold small">{task.taxpayer_name}</div>
                          <div className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                            {task.taxpayer_tin}
                          </div>
                        </td>
                        <td className="small">{task.purpose}</td>
                        <td>
                          <StatusText status={task.status} />
                        </td>
                        <td>
                          <Link to={`/applications/${task.id}`} className="etax-btn-outline py-1 px-2 small">
                            {t('common.view')}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-5">
          <div className="etax-card h-100">
            <h2 className="h6 fw-bold mb-3">{t('dashboard.recentActivityTitle')}</h2>
            {(data.recent_activities || []).length === 0 ? (
              <div className="py-4 text-center small" style={{ color: 'var(--text-muted)' }}>
                {t('common.noData')}
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {data.recent_activities.map((act) => (
                  <div
                    key={act.id}
                    className="pb-3 border-bottom"
                    style={{ borderColor: 'var(--border-color)' }}
                  >
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <span className="fw-semibold small">{act.action}</span>
                      <span className="font-mono" style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(act.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="small mt-1" style={{ color: 'var(--text-secondary)' }}>
                      {act.actor_name} · {act.comment}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Regional Performance Table */}
      {!isTaxpayer && (data.regional_performance || []).length > 0 && (
        <div className="etax-card">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h6 fw-bold mb-0">{t('dashboard.regionalTableTitle')}</h2>
            {hasPermission('certificates:view') && (
              <Link to="/certificates" className="small text-decoration-none d-flex align-items-center gap-1">
                <FiAward size={14} />
                <span>{t('nav.certificates')}</span>
              </Link>
            )}
          </div>
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th>{t('auth.region')}</th>
                  <th className="text-end">{t('dashboard.totalApplications')}</th>
                  <th className="text-end">{t('dashboard.approvedApplications')}</th>
                  <th className="text-end">{t('dashboard.pendingApplications')}</th>
                  <th className="text-end">{t('dashboard.issuedCertificates')}</th>
                  <th className="text-end">{t('dashboard.verifiedRevenue')}</th>
                </tr>
              </thead>
              <tbody>
                {data.regional_performance.map((reg) => (
                  <tr key={reg.region_id}>
                    <td className="fw-semibold">
                      {language === 'am' && reg.region_name_am ? reg.region_name_am : reg.region_name}
                      <span className="ms-2 font-mono small" style={{ color: 'var(--text-muted)' }}>
                        {reg.code}
                      </span>
                    </td>
                    <td className="text-end tabular-nums">{reg.total_applications}</td>
                    <td className="text-end tabular-nums">{reg.approved}</td>
                    <td className="text-end tabular-nums">{reg.pending}</td>
                    <td className="text-end tabular-nums">{reg.issued_certificates}</td>
                    <td className="text-end tabular-nums fw-semibold">
                      ETB {Number(reg.revenue_etb || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
