import React, { useEffect, useState } from 'react';
import { FiCalendar, FiRefreshCw } from 'react-icons/fi';
import api from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';

export default function TaxDeadlines() {
  const { t } = useLanguage();
  const [deadlines, setDeadlines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDeadlines = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/tax/deadlines');
      setDeadlines(response.data.tax_periods || []);
    } catch (err) {
      setError('Failed to load tax deadlines');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeadlines();
  }, []);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
            <FiCalendar size={20} />
            <span>{t('nav.deadlines')}</span>
          </h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            Statutory Ethiopian tax filing and payment calendar
          </div>
        </div>
        <button type="button" className="etax-btn-outline" onClick={fetchDeadlines}>
          <FiRefreshCw size={15} />
          <span>{t('common.refresh')}</span>
        </button>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      <div className="row g-3">
        <div className="col-md-4">
          <div className="etax-kpi-card">
            <span className="etax-kpi-label">Overdue</span>
            <span className="etax-kpi-value" style={{ color: 'var(--status-danger)' }}>
              {deadlines.filter((d) => d.deadline_status === 'overdue').length}
            </span>
          </div>
        </div>
        <div className="col-md-4">
          <div className="etax-kpi-card">
            <span className="etax-kpi-label">Due Soon</span>
            <span className="etax-kpi-value" style={{ color: 'var(--status-warning)' }}>
              {deadlines.filter((d) => d.deadline_status === 'urgent').length}
            </span>
          </div>
        </div>
        <div className="col-md-4">
          <div className="etax-kpi-card">
            <span className="etax-kpi-label">Upcoming</span>
            <span className="etax-kpi-value" style={{ color: 'var(--status-success)' }}>
              {deadlines.filter((d) => d.deadline_status === 'upcoming').length}
            </span>
          </div>
        </div>
      </div>

      <div className="etax-card p-0 overflow-hidden">
        {loading ? (
          <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</div>
        ) : deadlines.length === 0 ? (
          <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.noData')}</div>
        ) : (
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th>Tax Type</th>
                  <th>Period</th>
                  <th>Due Date</th>
                  <th>{t('common.status')}</th>
                  <th className="text-end">Grace Period</th>
                </tr>
              </thead>
              <tbody>
                {deadlines.map((d) => {
                  const tone =
                    d.deadline_status === 'overdue'
                      ? 'var(--status-danger)'
                      : d.deadline_status === 'urgent'
                      ? 'var(--status-warning)'
                      : 'var(--status-success)';
                  return (
                    <tr key={d.id}>
                      <td className="fw-semibold small">{d.tax_type_name}</td>
                      <td className="small">{d.period_name}</td>
                      <td className="font-mono small fw-semibold">{new Date(d.due_date).toLocaleDateString()}</td>
                      <td className="small fw-semibold text-capitalize" style={{ color: tone }}>
                        {d.deadline_status === 'urgent' ? 'Due Soon' : d.deadline_status}
                      </td>
                      <td className="text-end tabular-nums small">{d.grace_period_days} days</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}