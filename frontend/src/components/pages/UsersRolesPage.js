import React, { useCallback, useEffect, useState } from 'react';
import { FiUsers, FiShield, FiUserPlus, FiSearch } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import StatusText from '../common/StatusText';

export default function UsersRolesPage() {
  const { user: currentUser, effectiveRole, hasPermission } = useAuth();
  const { t } = useLanguage();

  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [regions, setRegions] = useState([]);
  const [offices, setOffices] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [newUser, setNewUser] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    role: 'tax_officer',
    region_id: currentUser?.region_id ? String(currentUser.region_id) : '1',
    tax_office_id: ''
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (roleFilter) params.append('role_filter', roleFilter);

      const [uRes, rRes, regRes, offRes] = await Promise.all([
        api.get(`/v2/users?${params.toString()}`),
        api.get('/v2/roles').catch(() => ({ data: { roles: [] } })),
        api.get('/v2/regions?all=true'),
        api.get('/v2/tax-offices')
      ]);
      setUsers(uRes.data.users || []);
      setRoles(rRes.data.roles || []);
      setRegions(regRes.data.regions || []);
      setOffices(offRes.data.offices || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load user directory');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api.post('/v2/users', newUser);
      setNewUser({
        full_name: '',
        email: '',
        password: '',
        phone: '',
        role: 'tax_officer',
        region_id: currentUser?.region_id ? String(currentUser.region_id) : '1',
        tax_office_id: ''
      });
      setMsg('User account created.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create user');
    }
  };

  const handleUpdateUser = async (u, updates) => {
    setError('');
    setMsg('');
    try {
      await api.put(`/v2/users/${u.id}/role`, updates);
      setMsg(`Updated ${u.full_name}.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update user');
    }
  };

  const assignableRoles =
    effectiveRole === 'regional_admin'
      ? ['tax_officer', 'tax_inspector', 'finance_officer', 'approval_officer', 'taxpayer']
      : ['super_admin', 'federal_admin', 'regional_admin', 'tax_officer', 'tax_inspector', 'finance_officer', 'approval_officer', 'taxpayer'];

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">{t('nav.usersRoles')}</h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            Manage staff accounts, jurisdictional assignments, and RBAC permission policies
          </div>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className={tab === 'users' ? 'etax-btn-primary' : 'etax-btn-outline'}
            onClick={() => setTab('users')}
          >
            <FiUsers size={15} />
            <span>Users ({users.length})</span>
          </button>
          <button
            type="button"
            className={tab === 'roles' ? 'etax-btn-primary' : 'etax-btn-outline'}
            onClick={() => setTab('roles')}
          >
            <FiShield size={15} />
            <span>RBAC Matrix</span>
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}
      {msg && <div className="alert alert-success mb-0">{msg}</div>}

      {tab === 'users' ? (
        <>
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
                    placeholder="Search name, email, or TIN..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="col-md-5">
                <select className="etax-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                  <option value="">All Roles</option>
                  {Object.keys(t('roles')).map((code) => (
                    <option key={code} value={code}>
                      {t(`roles.${code}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="etax-card p-0 overflow-hidden">
            {loading ? (
              <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</div>
            ) : (
              <div className="table-responsive">
                <table className="etax-table">
                  <thead>
                    <tr>
                      <th>{t('auth.fullName')}</th>
                      <th>{t('auth.tin')}</th>
                      <th>Role</th>
                      <th>{t('auth.region')}</th>
                      <th>{t('common.status')}</th>
                      {hasPermission('users:manage') && <th>{t('common.actions')}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div className="fw-semibold small">{u.full_name}</div>
                          <div className="small" style={{ color: 'var(--text-muted)' }}>{u.email}</div>
                        </td>
                        <td className="font-mono small">{u.tin || '—'}</td>
                        <td className="small">
                          {hasPermission('users:manage') && Number(u.id) !== Number(currentUser?.user_id) ? (
                            <select
                              className="etax-select py-1 px-2 small"
                              value={u.effective_role || u.role}
                              onChange={(e) => handleUpdateUser(u, { role: e.target.value })}
                            >
                              {assignableRoles.map((code) => (
                                <option key={code} value={code}>
                                  {t(`roles.${code}`)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span>{t(`roles.${u.effective_role || u.role}`)}</span>
                          )}
                        </td>
                        <td className="small">
                          <div>{u.region_name || 'National'}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{u.office_name}</div>
                        </td>
                        <td>
                          <StatusText status={u.is_active ? 'ACTIVE' : 'REVOKED'} />
                        </td>
                        {hasPermission('users:manage') && (
                          <td>
                            {Number(u.id) !== Number(currentUser?.user_id) && (
                              <button
                                type="button"
                                className="etax-btn-outline py-1 px-2 small"
                                onClick={() => handleUpdateUser(u, { is_active: !u.is_active })}
                              >
                                {u.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {hasPermission('users:manage') && (
            <div className="etax-card">
              <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                <FiUserPlus size={16} />
                <span>Create Staff or Officer Account</span>
              </h2>
              <form onSubmit={handleCreateUser} className="row g-3">
                <div className="col-md-4">
                  <input
                    type="text"
                    className="etax-input"
                    placeholder="Full Name *"
                    value={newUser.full_name}
                    onChange={(e) => setNewUser((p) => ({ ...p, full_name: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <input
                    type="email"
                    className="etax-input"
                    placeholder="Official Email (@tax.gov.et) *"
                    value={newUser.email}
                    onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <input
                    type="password"
                    className="etax-input"
                    placeholder="Initial Password *"
                    value={newUser.password}
                    onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-3">
                  <select
                    className="etax-select"
                    value={newUser.role}
                    onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
                  >
                    {assignableRoles.map((code) => (
                      <option key={code} value={code}>
                        {t(`roles.${code}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <select
                    className="etax-select"
                    value={newUser.region_id}
                    onChange={(e) => setNewUser((p) => ({ ...p, region_id: e.target.value, tax_office_id: '' }))}
                  >
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <select
                    className="etax-select"
                    value={newUser.tax_office_id}
                    onChange={(e) => setNewUser((p) => ({ ...p, tax_office_id: e.target.value }))}
                  >
                    <option value="">Regional HQ</option>
                    {offices
                      .filter((o) => String(o.region_id) === String(newUser.region_id))
                      .map((o) => (
                        <option key={o.id} value={o.id}>{o.name}</option>
                      ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <button type="submit" className="etax-btn-accent w-100 justify-content-center">
                    Create Account
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      ) : (
        <div className="etax-card">
          <h2 className="h6 fw-bold mb-3">Role-Based Access Control Matrix</h2>
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Scope</th>
                  <th>Description</th>
                  <th>Assigned Permissions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.code}>
                    <td>
                      <div className="fw-semibold small">{r.name}</div>
                      <div className="font-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{r.code}</div>
                    </td>
                    <td className="small text-capitalize">{r.scope_level}</td>
                    <td className="small">{r.description}</td>
                    <td className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                      {(r.permissions || []).join(', ')}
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
