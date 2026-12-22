import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  FiHome,
  FiFileText,
  FiPlusCircle,
  FiAward,
  FiCheckSquare,
  FiMapPin,
  FiUsers,
  FiBarChart2,
  FiShield,
  FiBell,
  FiSettings,
  FiSearch,
  FiSun,
  FiMoon,
  FiGlobe,
  FiMenu,
  FiX,
  FiUser,
  FiLogOut,
  FiChevronRight,
  FiCreditCard,
  FiCalendar,
  FiTrendingUp,
  FiPercent
} from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';

const ROUTE_BREADCRUMBS = {
  '/dashboard': 'nav.dashboard',
  '/applications': 'nav.applications',
  '/tcc/apply': 'nav.newApplication',
  '/certificates': 'nav.certificates',
  '/verify-certificate': 'nav.verifyCertificate',
  '/regions-offices': 'nav.regionsOffices',
  '/users-roles': 'nav.usersRoles',
  '/reports': 'nav.reports',
  '/audit-logs': 'nav.auditLogs',
  '/notifications': 'nav.notifications',
  '/settings': 'nav.settings',
  '/profile': 'nav.profile',
  '/tax/calculator': 'nav.taxCalculator',
  '/tax/predict': 'nav.taxPredictions',
  '/tax/history': 'nav.paymentHistory',
  '/tax/deadlines': 'nav.deadlines',
  '/stamp-management': 'nav.stamps'
};

export default function AppShell({ children }) {
  const { user, effectiveRole, hasPermission, hasAnyPermission, unreadNotifications, setUnreadNotifications, logoutSession } = useAuth();
  const { language, changeLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState([]);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!searchQuery.trim() || !user) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/v2/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res.data);
      } catch {
        setSearchResults(null);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, user]);

  const toggleNotifs = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setProfileMenuOpen(false);
    if (next && user) {
      try {
        const res = await api.get('/v2/notifications');
        setRecentNotifs((res.data.notifications || []).slice(0, 6));
        setUnreadNotifications(res.data.unread_count || 0);
      } catch {
        setRecentNotifs([]);
      }
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.put(`/v2/notifications/${id}/read`);
      setRecentNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadNotifications((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logoutSession();
    navigate('/login');
  };

  // Public pages without shell sidebar when unauthenticated
  if (!user) {
    return (
      <div className="min-vh-100 d-flex flex-column" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
        <header className="etax-topbar">
          <Link to="/" className="text-decoration-none fw-bold etax-display d-flex align-items-center gap-2" style={{ color: 'var(--text-primary)', fontSize: '16px' }}>
            <FiShield size={20} style={{ color: 'var(--brand-accent)' }} />
            <span className="text-truncate">{t('appName')}</span>
          </Link>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Link to="/verify-certificate" className="etax-btn-outline">{t('nav.verifyCertificate')}</Link>
            <button
              type="button"
              className="etax-btn-outline"
              onClick={() => changeLanguage(language === 'en' ? 'am' : 'en')}
              aria-label="Switch language"
            >
              <FiGlobe size={15} />
              <span>{language === 'en' ? 'አማርኛ' : 'English'}</span>
            </button>
            <button type="button" className="etax-btn-outline" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <FiSun size={15} /> : <FiMoon size={15} />}
            </button>
            <Link to="/login" className="etax-btn-primary">{t('nav.login')}</Link>
          </div>
        </header>
        <main className="flex-grow-1">{children}</main>
      </div>
    );
  }

  const crumbKey = ROUTE_BREADCRUMBS[location.pathname];
  const currentCrumb = crumbKey
    ? t(crumbKey)
    : location.pathname.startsWith('/applications/')
    ? t('workflow.historyTimeline')
    : t('nav.dashboard');

  return (
    <div className="etax-shell">
      {/* Mobile Backdrop */}
      <div
        className={`etax-sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar strictly filtered by RBAC permissions */}
      <aside className={`etax-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Primary Navigation">
        <div className="etax-sidebar-brand">
          <Link to="/dashboard" className="text-decoration-none text-white d-flex align-items-center gap-2 overflow-hidden">
            <FiShield size={20} style={{ color: '#10b981', flexShrink: 0 }} />
            <span className="fw-bold text-truncate" style={{ fontSize: '14.5px' }}>
              eTax Ethiopia
            </span>
          </Link>
          <button
            type="button"
            className="btn btn-sm text-white d-lg-none p-1"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <FiX size={18} />
          </button>
        </div>

        <nav className="etax-sidebar-nav">
          <div className="etax-nav-section">{t('sections.overview')}</div>
          <NavLink to="/dashboard" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
            <FiHome size={16} />
            <span>{t('nav.dashboard')}</span>
          </NavLink>
          <NavLink to="/notifications" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
            <FiBell size={16} />
            <span>{t('nav.notifications')}</span>
            {unreadNotifications > 0 && (
              <span className="ms-auto tabular-nums fw-bold" style={{ fontSize: '11.5px', color: '#34d399' }}>
                {unreadNotifications}
              </span>
            )}
          </NavLink>

          <div className="etax-nav-section">{t('sections.workflow')}</div>
          <NavLink to="/applications" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
            <FiFileText size={16} />
            <span>{t('nav.applications')}</span>
          </NavLink>
          {hasPermission('applications:create') && (
            <NavLink to="/tcc/apply" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
              <FiPlusCircle size={16} />
              <span>{t('nav.newApplication')}</span>
            </NavLink>
          )}
          {hasPermission('certificates:view') && (
            <NavLink to="/certificates" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
              <FiAward size={16} />
              <span>{t('nav.certificates')}</span>
            </NavLink>
          )}
          <NavLink to="/verify-certificate" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
            <FiCheckSquare size={16} />
            <span>{t('nav.verifyCertificate')}</span>
          </NavLink>

          <div className="etax-nav-section">{t('sections.taxTools')}</div>
          <NavLink to="/tax/calculator" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
            <FiPercent size={16} />
            <span>{t('nav.taxCalculator')}</span>
          </NavLink>
          <NavLink to="/tax/predict" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
            <FiTrendingUp size={16} />
            <span>{t('nav.taxPredictions')}</span>
          </NavLink>
          {effectiveRole === 'taxpayer' && (
            <>
              <NavLink to="/tax/history" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
                <FiCreditCard size={16} />
                <span>{t('nav.paymentHistory')}</span>
              </NavLink>
              <NavLink to="/tax/deadlines" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
                <FiCalendar size={16} />
                <span>{t('nav.deadlines')}</span>
              </NavLink>
            </>
          )}

          {hasAnyPermission('regions:manage', 'offices:manage', 'users:manage', 'users:view', 'reports:view') && (
            <>
              <div className="etax-nav-section">{t('sections.administration')}</div>
              {hasAnyPermission('regions:manage', 'offices:manage', 'regions:view') && (
                <NavLink to="/regions-offices" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
                  <FiMapPin size={16} />
                  <span>{t('nav.regionsOffices')}</span>
                </NavLink>
              )}
              {hasAnyPermission('users:manage', 'users:view') && (
                <NavLink to="/users-roles" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
                  <FiUsers size={16} />
                  <span>{t('nav.usersRoles')}</span>
                </NavLink>
              )}
              {hasPermission('reports:view') && (
                <NavLink to="/reports" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
                  <FiBarChart2 size={16} />
                  <span>{t('nav.reports')}</span>
                </NavLink>
              )}
            </>
          )}

          {hasAnyPermission('audit_logs:view', 'settings:manage') && (
            <>
              <div className="etax-nav-section">{t('sections.governance')}</div>
              {hasPermission('audit_logs:view') && (
                <NavLink to="/audit-logs" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
                  <FiShield size={16} />
                  <span>{t('nav.auditLogs')}</span>
                </NavLink>
              )}
              {hasPermission('settings:manage') && (
                <NavLink to="/settings" className={({ isActive }) => `etax-nav-link ${isActive ? 'active' : ''}`}>
                  <FiSettings size={16} />
                  <span>{t('nav.settings')}</span>
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="p-3 border-top" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
          <div className="small text-truncate fw-semibold text-white">{user.full_name}</div>
          <div className="small text-truncate" style={{ color: 'var(--text-sidebar-muted)', fontSize: '12px' }}>
            {t(`roles.${effectiveRole}`) || effectiveRole}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="etax-main-wrap">
        <header className="etax-topbar">
          <div className="d-flex align-items-center gap-3 min-w-0">
            <button
              type="button"
              className="etax-btn-outline d-lg-none p-2"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <FiMenu size={18} />
            </button>
            <nav aria-label="Breadcrumb" className="d-none sm-d-flex d-sm-flex align-items-center gap-2 text-truncate" style={{ fontSize: '13.5px' }}>
              <Link to="/dashboard" className="text-decoration-none" style={{ color: 'var(--text-muted)' }}>
                {t('appName')}
              </Link>
              <FiChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
              <span className="fw-semibold text-truncate" style={{ color: 'var(--text-primary)' }}>
                {currentCrumb}
              </span>
            </nav>
          </div>

          {/* Global Search */}
          <div className="position-relative flex-grow-1 d-none d-md-block" style={{ maxWidth: '380px' }}>
            <div className="position-relative">
              <FiSearch
                size={15}
                style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                type="search"
                className="etax-input"
                style={{ paddingLeft: '34px' }}
                placeholder={t('common.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={t('common.search')}
              />
            </div>
            {searchResults && (
              <div
                className="position-absolute w-100 mt-1 p-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-md)',
                  zIndex: 1050
                }}
              >
                {searchResults.applications?.length === 0 && searchResults.certificates?.length === 0 ? (
                  <div className="p-2 small" style={{ color: 'var(--text-muted)' }}>{t('common.noData')}</div>
                ) : (
                  <>
                    {searchResults.applications?.map((app) => (
                      <button
                        key={`app-${app.id}`}
                        type="button"
                        className="w-100 text-start btn btn-sm d-flex justify-content-between align-items-center py-2 px-2"
                        style={{ color: 'var(--text-primary)' }}
                        onClick={() => {
                          setSearchQuery('');
                          setSearchResults(null);
                          navigate(`/applications/${app.id}`);
                        }}
                      >
                        <span className="font-mono small">{app.application_number}</span>
                        <span className="small text-truncate ms-2" style={{ color: 'var(--text-muted)' }}>{app.purpose}</span>
                      </button>
                    ))}
                    {searchResults.certificates?.map((cert) => (
                      <button
                        key={`cert-${cert.id}`}
                        type="button"
                        className="w-100 text-start btn btn-sm d-flex justify-content-between align-items-center py-2 px-2"
                        style={{ color: 'var(--text-primary)' }}
                        onClick={() => {
                          setSearchQuery('');
                          setSearchResults(null);
                          navigate(`/verify-certificate/${cert.tcc_number}`);
                        }}
                      >
                        <span className="font-mono small">{cert.tcc_number}</span>
                        <span className="small" style={{ color: 'var(--status-success)' }}>{cert.status}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Controls: Language, Theme, Notifications, User Profile */}
          <div className="d-flex align-items-center gap-2 shrink-0">
            <button
              type="button"
              className="etax-btn-outline"
              onClick={() => changeLanguage(language === 'en' ? 'am' : 'en')}
              title="Switch Language (English / አማርኛ)"
            >
              <FiGlobe size={15} />
              <span>{language === 'en' ? 'አማ' : 'EN'}</span>
            </button>

            <button
              type="button"
              className="etax-btn-outline"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
              title={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
            >
              {theme === 'dark' ? <FiSun size={15} /> : <FiMoon size={15} />}
            </button>

            {/* Notifications Dropdown */}
            <div className="position-relative">
              <button
                type="button"
                className="etax-btn-outline position-relative"
                onClick={toggleNotifs}
                aria-label={t('nav.notifications')}
              >
                <FiBell size={15} />
                {unreadNotifications > 0 && (
                  <span className="tabular-nums fw-bold" style={{ fontSize: '12px', color: 'var(--brand-accent)' }}>
                    {unreadNotifications}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div
                  className="position-absolute end-0 mt-2 p-3"
                  style={{
                    width: '320px',
                    maxWidth: '90vw',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-md)',
                    zIndex: 1050
                  }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="fw-semibold small">{t('nav.notifications')}</span>
                    <Link to="/notifications" className="small text-decoration-none" onClick={() => setNotifOpen(false)}>
                      {t('common.view')}
                    </Link>
                  </div>
                  {recentNotifs.length === 0 ? (
                    <div className="small py-3 text-center" style={{ color: 'var(--text-muted)' }}>
                      {t('common.noData')}
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      {recentNotifs.map((n) => (
                        <div
                          key={n.id}
                          className="p-2 rounded"
                          style={{
                            backgroundColor: n.is_read ? 'transparent' : 'var(--bg-subtle)',
                            border: '1px solid var(--border-color)',
                            cursor: 'pointer'
                          }}
                          onClick={() => handleMarkRead(n.id)}
                        >
                          <div className="fw-semibold" style={{ fontSize: '12.5px' }}>
                            {language === 'am' && n.title_am ? n.title_am : n.title}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {language === 'am' && n.message_am ? n.message_am : n.message}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="position-relative">
              <button
                type="button"
                className="etax-btn-outline"
                onClick={() => {
                  setProfileMenuOpen((p) => !p);
                  setNotifOpen(false);
                }}
              >
                <FiUser size={15} />
                <span className="d-none d-sm-inline text-truncate" style={{ maxWidth: '120px' }}>
                  {user.full_name?.split(' ')[0]}
                </span>
              </button>
              {profileMenuOpen && (
                <div
                  className="position-absolute end-0 mt-2 p-2"
                  style={{
                    width: '220px',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-md)',
                    zIndex: 1050
                  }}
                >
                  <div className="px-2 py-2 border-bottom" style={{ borderColor: 'var(--border-color)' }}>
                    <div className="fw-semibold small text-truncate">{user.full_name}</div>
                    <div className="small text-truncate" style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>
                      {user.email}
                    </div>
                  </div>
                  <Link
                    to="/profile"
                    className="d-flex align-items-center gap-2 px-2 py-2 text-decoration-none rounded mt-1"
                    style={{ color: 'var(--text-primary)', fontSize: '13px' }}
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <FiUser size={14} />
                    <span>{t('nav.profile')}</span>
                  </Link>
                  <button
                    type="button"
                    className="w-100 text-start btn btn-sm d-flex align-items-center gap-2 px-2 py-2"
                    style={{ color: 'var(--status-danger)', fontSize: '13px' }}
                    onClick={handleLogout}
                  >
                    <FiLogOut size={14} />
                    <span>{t('nav.logout')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="etax-content">{children}</main>
      </div>
    </div>
  );
}
