import React, { useCallback, useEffect, useState } from 'react';
import { FiMapPin, FiPlusCircle, FiPower } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import StatusText from '../common/StatusText';

export default function RegionsOfficesPage() {
  const { effectiveRole, hasPermission } = useAuth();
  const { language, t } = useLanguage();

  const [regions, setRegions] = useState([]);
  const [offices, setOffices] = useState([]);
  const [selectedRegion, setSelectedRegion] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [regionForm, setRegionForm] = useState({ name: '', name_am: '', code: '', capital: '' });
  const [officeForm, setOfficeForm] = useState({
    region_id: '1',
    name: '',
    name_am: '',
    code: '',
    zone: '',
    woreda: '',
    office_level: 'branch',
    address: '',
    phone: ''
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [regRes, offRes] = await Promise.all([
        api.get('/v2/regions?all=true'),
        api.get(`/v2/tax-offices${selectedRegion ? `?region_id=${selectedRegion}` : ''}`)
      ]);
      setRegions(regRes.data.regions || []);
      setOffices(offRes.data.offices || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load regions and offices');
    } finally {
      setLoading(false);
    }
  }, [selectedRegion]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateRegion = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api.post('/v2/regions', regionForm);
      setRegionForm({ name: '', name_am: '', code: '', capital: '' });
      setMsg('Region added.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add region');
    }
  };

  const handleCreateOffice = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api.post('/v2/tax-offices', officeForm);
      setOfficeForm({
        region_id: officeForm.region_id,
        name: '',
        name_am: '',
        code: '',
        zone: '',
        woreda: '',
        office_level: 'branch',
        address: '',
        phone: ''
      });
      setMsg('Tax office created.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add tax office');
    }
  };

  const handleToggleOffice = async (officeId) => {
    try {
      await api.put(`/v2/tax-offices/${officeId}/toggle`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update tax office');
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h1 className="h4 fw-bold mb-1">{t('nav.regionsOffices')}</h1>
        <div className="small" style={{ color: 'var(--text-muted)' }}>
          Ethiopian Regions, Chartered Cities, Zones, Woredas & Ministry of Revenue Offices
        </div>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}
      {msg && <div className="alert alert-success mb-0">{msg}</div>}

      {/* Ethiopian Regions Grid */}
      <div className="etax-card">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h6 fw-bold mb-0 d-flex align-items-center gap-2">
            <FiMapPin size={16} />
            <span>Regions & Chartered Cities ({regions.length})</span>
          </h2>
          {selectedRegion && (
            <button type="button" className="etax-btn-outline py-1 px-2 small" onClick={() => setSelectedRegion('')}>
              Show All Offices
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-4 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</div>
        ) : (
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Region Name (EN / አማ)</th>
                  <th>Capital</th>
                  <th className="text-end">Offices</th>
                  <th className="text-end">Applications</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {regions.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono small fw-semibold">{r.code}</td>
                    <td>
                      <div className="fw-semibold small">{r.name}</div>
                      <div className="small" style={{ color: 'var(--text-muted)' }}>{r.name_am}</div>
                    </td>
                    <td className="small">{r.capital}</td>
                    <td className="text-end tabular-nums">{r.office_count ?? 0}</td>
                    <td className="text-end tabular-nums">{r.application_count ?? 0}</td>
                    <td>
                      <button
                        type="button"
                        className="etax-btn-outline py-1 px-2 small"
                        onClick={() => setSelectedRegion(String(r.id))}
                      >
                        Filter Offices
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Region (Super Admin only) */}
      {effectiveRole === 'super_admin' && (
        <div className="etax-card">
          <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
            <FiPlusCircle size={16} />
            <span>Add Region / Administrative Territory</span>
          </h2>
          <form onSubmit={handleCreateRegion} className="row g-3">
            <div className="col-md-3">
              <input
                type="text"
                className="etax-input"
                placeholder="Name (English) *"
                value={regionForm.name}
                onChange={(e) => setRegionForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-3">
              <input
                type="text"
                className="etax-input"
                placeholder="Name (Amharic)"
                value={regionForm.name_am}
                onChange={(e) => setRegionForm((p) => ({ ...p, name_am: e.target.value }))}
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                className="etax-input font-mono"
                placeholder="Code (e.g. AA) *"
                value={regionForm.code}
                onChange={(e) => setRegionForm((p) => ({ ...p, code: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                className="etax-input"
                placeholder="Capital"
                value={regionForm.capital}
                onChange={(e) => setRegionForm((p) => ({ ...p, capital: e.target.value }))}
              />
            </div>
            <div className="col-md-2">
              <button type="submit" className="etax-btn-primary w-100 justify-content-center">
                Add Region
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tax Offices */}
      <div className="etax-card">
        <h2 className="h6 fw-bold mb-3">Revenue Offices & Branches ({offices.length})</h2>
        <div className="table-responsive">
          <table className="etax-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Office Name</th>
                <th>{t('auth.region')}</th>
                <th>Zone / Woreda</th>
                <th>Level</th>
                <th>{t('common.status')}</th>
                {hasPermission('offices:manage') && <th>{t('common.actions')}</th>}
              </tr>
            </thead>
            <tbody>
              {offices.map((o) => (
                <tr key={o.id}>
                  <td className="font-mono small">{o.code}</td>
                  <td>
                    <div className="fw-semibold small">{language === 'am' && o.name_am ? o.name_am : o.name}</div>
                    <div className="small" style={{ color: 'var(--text-muted)' }}>{o.address}</div>
                  </td>
                  <td className="small">{o.region_name}</td>
                  <td className="small">{[o.zone, o.woreda].filter(Boolean).join(' / ') || '—'}</td>
                  <td className="small text-capitalize">{o.office_level}</td>
                  <td>
                    <StatusText status={o.is_active !== false ? 'ACTIVE' : 'REVOKED'} />
                  </td>
                  {hasPermission('offices:manage') && (
                    <td>
                      <button
                        type="button"
                        className="etax-btn-outline py-1 px-2 small"
                        onClick={() => handleToggleOffice(o.id)}
                      >
                        <FiPower size={13} />
                        <span>{o.is_active !== false ? 'Deactivate' : 'Activate'}</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Tax Office */}
      {hasPermission('offices:manage') && (
        <div className="etax-card">
          <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
            <FiPlusCircle size={16} />
            <span>Register Revenue Tax Office / Branch</span>
          </h2>
          <form onSubmit={handleCreateOffice} className="row g-3">
            <div className="col-md-3">
              <select
                className="etax-select"
                value={officeForm.region_id}
                onChange={(e) => setOfficeForm((p) => ({ ...p, region_id: e.target.value }))}
                required
              >
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <input
                type="text"
                className="etax-input"
                placeholder="Office Name (English) *"
                value={officeForm.name}
                onChange={(e) => setOfficeForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-3">
              <input
                type="text"
                className="etax-input"
                placeholder="Office Name (Amharic)"
                value={officeForm.name_am}
                onChange={(e) => setOfficeForm((p) => ({ ...p, name_am: e.target.value }))}
              />
            </div>
            <div className="col-md-3">
              <input
                type="text"
                className="etax-input font-mono"
                placeholder="Code (e.g. MOR-OR-JMM) *"
                value={officeForm.code}
                onChange={(e) => setOfficeForm((p) => ({ ...p, code: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-3">
              <input
                type="text"
                className="etax-input"
                placeholder="Zone"
                value={officeForm.zone}
                onChange={(e) => setOfficeForm((p) => ({ ...p, zone: e.target.value }))}
              />
            </div>
            <div className="col-md-3">
              <input
                type="text"
                className="etax-input"
                placeholder="Woreda"
                value={officeForm.woreda}
                onChange={(e) => setOfficeForm((p) => ({ ...p, woreda: e.target.value }))}
              />
            </div>
            <div className="col-md-3">
              <select
                className="etax-select"
                value={officeForm.office_level}
                onChange={(e) => setOfficeForm((p) => ({ ...p, office_level: e.target.value }))}
              >
                <option value="branch">Branch Office</option>
                <option value="regional">Regional Bureau</option>
                <option value="woreda">Woreda Office</option>
              </select>
            </div>
            <div className="col-md-3">
              <button type="submit" className="etax-btn-accent w-100 justify-content-center">
                Add Tax Office
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
