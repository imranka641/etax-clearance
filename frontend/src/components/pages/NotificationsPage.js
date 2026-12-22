import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBell, FiCheck, FiCheckCircle } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

export default function NotificationsPage() {
  const { setUnreadNotifications } = useAuth();
  const { language, t } = useLanguage();

  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/v2/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadNotifications(res.data.unread_count || 0);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    try {
      await api.put(`/v2/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadNotifications((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.put('/v2/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadNotifications(0);
    } catch {
      // ignore
    }
  };

  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  return (
    <div className="d-flex flex-column gap-4" style={{ maxWidth: '880px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
            <FiBell size={20} />
            <span>{t('nav.notifications')}</span>
          </h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            Workflow updates, payment verifications, certificate issuance & expiry alerts
          </div>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className={filter === 'all' ? 'etax-btn-primary' : 'etax-btn-outline'}
            onClick={() => setFilter('all')}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            className={filter === 'unread' ? 'etax-btn-primary' : 'etax-btn-outline'}
            onClick={() => setFilter('unread')}
          >
            Unread ({notifications.filter((n) => !n.is_read).length})
          </button>
          <button type="button" className="etax-btn-outline" onClick={markAllRead}>
            <FiCheckCircle size={14} />
            <span>Mark All Read</span>
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      <div className="d-flex flex-column gap-3">
        {loading ? (
          <div className="etax-card text-center py-4 small" style={{ color: 'var(--text-muted)' }}>
            {t('common.loading')}
          </div>
        ) : visible.length === 0 ? (
          <div className="etax-card text-center py-4 small" style={{ color: 'var(--text-muted)' }}>
            {t('common.noData')}
          </div>
        ) : (
          visible.map((n) => (
            <div
              key={n.id}
              className="etax-card d-flex flex-wrap justify-content-between align-items-start gap-3"
              style={{
                backgroundColor: n.is_read ? 'var(--bg-surface)' : 'var(--bg-subtle)'
              }}
            >
              <div className="flex-grow-1">
                <div className="d-flex align-items-center gap-2 mb-1">
                  <span className="fw-bold small">
                    {language === 'am' && n.title_am ? n.title_am : n.title}
                  </span>
                  {!n.is_read && (
                    <span className="small fw-semibold" style={{ color: 'var(--brand-accent)' }}>
                      New
                    </span>
                  )}
                </div>
                <div className="small" style={{ color: 'var(--text-secondary)' }}>
                  {language === 'am' && n.message_am ? n.message_am : n.message}
                </div>
                <div className="font-mono mt-2" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>
              <div className="d-flex gap-2">
                {n.resource_type === 'application' && n.resource_id && (
                  <Link to={`/applications/${n.resource_id}`} className="etax-btn-outline py-1 px-2 small">
                    {t('common.view')}
                  </Link>
                )}
                {n.resource_type === 'certificate' && (
                  <Link to="/certificates" className="etax-btn-outline py-1 px-2 small">
                    {t('nav.certificates')}
                  </Link>
                )}
                {!n.is_read && (
                  <button
                    type="button"
                    className="etax-btn-outline py-1 px-2 small"
                    onClick={() => markRead(n.id)}
                  >
                    <FiCheck size={13} />
                    <span>Read</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
