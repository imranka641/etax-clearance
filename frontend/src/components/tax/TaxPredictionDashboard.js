import React, { useEffect, useState } from 'react';
import { FiTrendingUp, FiRefreshCw } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

export default function TaxPredictionDashboard() {
  const { user, effectiveRole } = useAuth();
  const { t } = useLanguage();

  const [profile, setProfile] = useState(null);
  const [currentYearTax, setCurrentYearTax] = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [benchmarks, setBenchmarks] = useState([]);
  const [monthlyIncome, setMonthlyIncome] = useState('45000');
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const benchRes = await api.get('/tax-prediction/sector-benchmarks').catch(() => ({ data: { benchmarks: [] } }));
      setBenchmarks(benchRes.data.benchmarks || []);

      if (effectiveRole === 'taxpayer') {
        const year = new Date().getFullYear();
        const [pRes, tRes, prRes] = await Promise.all([
          api.get('/taxpayer/profile').catch(() => ({ data: null })),
          api.get(`/taxpayer/current-year-tax/${year}`).catch(() => ({ data: null })),
          api.get('/taxpayer/predictions').catch(() => ({ data: { predictions: [] } }))
        ]);
        setProfile(pRes.data);
        setCurrentYearTax(tRes.data);
        setPredictions(prRes.data?.predictions || []);
      }
    } catch (err) {
      setError('Failed to load tax prediction data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveRole]);

  const runForecast = async (e) => {
    e.preventDefault();
    setPredicting(true);
    setError('');
    try {
      const res = await api.post('/tax-prediction/predict', {
        tax_type_id: 1,
        monthly_income: Number(monthlyIncome)
      });
      setForecast(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to run forecast');
    } finally {
      setPredicting(false);
    }
  };

  if (loading) {
    return <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</div>;
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
            <FiTrendingUp size={20} />
            <span>{t('nav.taxPredictions')}</span>
          </h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            {user?.full_name} · Sector benchmarks & Ethiopian revenue liability projections
          </div>
        </div>
        <button type="button" className="etax-btn-outline" onClick={loadData}>
          <FiRefreshCw size={15} />
          <span>{t('common.refresh')}</span>
        </button>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      {profile && currentYearTax && (
        <div className="row g-3">
          <div className="col-md-4">
            <div className="etax-kpi-card">
              <span className="etax-kpi-label">Category</span>
              <span className="etax-kpi-value" style={{ fontSize: '18px' }}>
                {profile.category_code || 'CAT-A'}
              </span>
            </div>
          </div>
          <div className="col-md-4">
            <div className="etax-kpi-card">
              <span className="etax-kpi-label">Prior Year Tax Paid</span>
              <span className="etax-kpi-value">ETB {Number(profile.last_year_tax_paid || 0).toLocaleString()}</span>
            </div>
          </div>
          <div className="col-md-4">
            <div className="etax-kpi-card">
              <span className="etax-kpi-label">Current Year Estimate ({new Date().getFullYear()})</span>
              <span className="etax-kpi-value">ETB {Number(currentYearTax.amount || 0).toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      {predictions.length > 0 && (
        <div className="etax-card">
          <h2 className="h6 fw-bold mb-3">3-Year Tax Liability Projection</h2>
          <div className="row g-3">
            {predictions.map((pred) => (
              <div key={pred.year} className="col-md-4">
                <div className="p-3 rounded border h-100" style={{ borderColor: 'var(--border-color)' }}>
                  <div className="small fw-semibold" style={{ color: 'var(--text-muted)' }}>FY {pred.year}</div>
                  <div className="fs-4 fw-bold tabular-nums my-1">
                    ETB {Math.round(Number(pred.amount || 0)).toLocaleString()}
                  </div>
                  <div className="small" style={{ color: 'var(--text-secondary)' }}>
                    Confidence: <span className="font-mono">{pred.confidence_score}%</span> · {pred.based_on}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Forecast Simulator (available to all roles) */}
      <div className="etax-card">
        <h2 className="h6 fw-bold mb-3">Interactive Monthly Liability Forecast</h2>
        <form onSubmit={runForecast} className="row g-3 align-items-end">
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="pred-income">
              Estimated Monthly Income / Turnover (ETB)
            </label>
            <input
              id="pred-income"
              type="number"
              min="100"
              className="etax-input font-mono"
              value={monthlyIncome}
              onChange={(e) => setMonthlyIncome(e.target.value)}
              required
            />
          </div>
          <div className="col-md-3">
            <button type="submit" className="etax-btn-primary w-100 justify-content-center" disabled={predicting}>
              {predicting ? t('common.loading') : 'Run Forecast'}
            </button>
          </div>
        </form>
        {forecast && (
          <div className="mt-3 p-3 rounded border" style={{ borderColor: 'var(--border-color)' }}>
            <div className="fw-bold font-mono fs-5">
              Projected Monthly Obligation: ETB {Number(forecast.predicted_tax || 0).toLocaleString()}
            </div>
            <div className="small mt-1" style={{ color: 'var(--text-muted)' }}>
              Base Tax: ETB {Number(forecast.base_tax || 0).toLocaleString()} · Model Confidence: {forecast.confidence}%
            </div>
            {(forecast.explanation || []).length > 0 && (
              <ul className="small mt-2 mb-0 ps-3" style={{ color: 'var(--text-secondary)' }}>
                {forecast.explanation.map((line, i) => (
                  <li key={i}>{line.replace(/^•\s*/, '')}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Sector Benchmarks */}
      {benchmarks.length > 0 && (
        <div className="etax-card">
          <h2 className="h6 fw-bold mb-3">Ethiopian Business Sector Benchmarks</h2>
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th>Sector</th>
                  <th>Category</th>
                  <th className="text-end">Tax Rate</th>
                  <th className="text-end">Withholding</th>
                  <th>VAT Applicable</th>
                  <th className="text-end">Turnover Threshold</th>
                </tr>
              </thead>
              <tbody>
                {benchmarks.map((b, i) => (
                  <tr key={i}>
                    <td className="fw-semibold small">{b.sector_name}</td>
                    <td className="font-mono small">{b.category}</td>
                    <td className="text-end tabular-nums">{b.tax_rate}%</td>
                    <td className="text-end tabular-nums">{b.withholding_rate}%</td>
                    <td className="small">{b.vat_applicable ? 'Yes (15%)' : 'No'}</td>
                    <td className="text-end tabular-nums">ETB {Number(b.turnover_threshold || 0).toLocaleString()}</td>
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