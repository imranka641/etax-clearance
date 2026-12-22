import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiRefreshCw, FiCreditCard } from 'react-icons/fi';
import api from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import StatusText from '../common/StatusText';

export default function PaymentHistory() {
  const { t } = useLanguage();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchPaymentHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/tax/payment-history');
      setPayments(response.data.payments || []);
    } catch (err) {
      setError('Failed to load payment history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentHistory();
  }, []);

  const verifiedSum = payments
    .filter((p) => ['VERIFIED', 'completed'].includes(p.payment_status))
    .reduce((sum, p) => sum + parseFloat(p.paid_amount || p.declared_amount || 0), 0);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
            <FiCreditCard size={20} />
            <span>{t('nav.paymentHistory')}</span>
          </h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            Submitted tax payments, bank references & Finance Officer verification status
          </div>
        </div>
        <button type="button" className="etax-btn-outline" onClick={fetchPaymentHistory}>
          <FiRefreshCw size={15} />
          <span>{t('common.refresh')}</span>
        </button>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      <div className="row g-3">
        <div className="col-md-4">
          <div className="etax-kpi-card">
            <span className="etax-kpi-label">Verified Total</span>
            <span className="etax-kpi-value">ETB {verifiedSum.toLocaleString()}</span>
          </div>
        </div>
        <div className="col-md-4">
          <div className="etax-kpi-card">
            <span className="etax-kpi-label">Verified Payments</span>
            <span className="etax-kpi-value">
              {payments.filter((p) => ['VERIFIED', 'completed'].includes(p.payment_status)).length}
            </span>
          </div>
        </div>
        <div className="col-md-4">
          <div className="etax-kpi-card">
            <span className="etax-kpi-label">Awaiting Verification</span>
            <span className="etax-kpi-value">
              {payments.filter((p) => ['SUBMITTED', 'under_review', 'PENDING'].includes(p.payment_status)).length}
            </span>
          </div>
        </div>
      </div>

      <div className="etax-card p-0 overflow-hidden">
        {loading ? (
          <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>{t('common.loading')}</div>
        ) : payments.length === 0 ? (
          <div className="py-5 text-center small" style={{ color: 'var(--text-muted)' }}>
            <p className="mb-3">No payment records found.</p>
            <Link to="/applications" className="etax-btn-primary">View Applications</Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="etax-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Tax / Fee Type</th>
                  <th className="text-end">Amount (ETB)</th>
                  <th>Channel & Reference</th>
                  <th>{t('common.status')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="font-mono small">
                      {new Date(payment.payment_date || payment.created_at).toLocaleDateString()}
                    </td>
                    <td className="fw-semibold small">{payment.tax_type_name || 'Tax / Clearance Payment'}</td>
                    <td className="text-end tabular-nums fw-semibold">
                      {Number(payment.paid_amount || payment.declared_amount || 0).toLocaleString()}
                    </td>
                    <td className="small">
                      <div>{payment.payment_method_name || payment.payment_channel}</div>
                      {payment.transaction_reference && (
                        <div className="font-mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          {payment.transaction_reference}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusText status={payment.payment_status} />
                    </td>
                    <td>
                      {payment.application_id ? (
                        <Link to={`/applications/${payment.application_id}`} className="etax-btn-outline py-1 px-2 small">
                          {t('common.view')}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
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