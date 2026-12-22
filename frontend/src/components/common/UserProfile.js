import React, { useState } from 'react';
import { FiSave, FiKey, FiCheckCircle } from 'react-icons/fi';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

export default function UserProfile() {
  const { user, effectiveRole, refreshSession } = useAuth();
  const { t } = useLanguage();

  const [phone, setPhone] = useState(user?.phone || '');
  const [businessName, setBusinessName] = useState(user?.business_name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      await api.put('/users/update-profile', { phone, business_name: businessName });
      await refreshSession();
      setStatusMsg('Profile updated successfully.');
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to update profile');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      await api.put('/users/change-password', {
        current_password: currentPassword,
        new_password: newPassword
      });
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password updated successfully.');
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to change password');
    }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="h4 fw-bold mb-1">{t('nav.profile')}</h1>
          <p className="small mb-0" style={{ color: 'var(--text-muted)' }}>
            {t(`roles.${effectiveRole}`) || effectiveRole} · <span className="font-mono">{user?.tin}</span>
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="alert alert-success small py-2 d-flex align-items-center gap-2">
          <FiCheckCircle size={15} />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && <div className="alert alert-danger small py-2">{errorMsg}</div>}

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="etax-card h-100">
            <h2 className="h6 fw-bold mb-3">Account & Jurisdiction Details</h2>
            <form onSubmit={handleUpdateProfile} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-semibold">{t('auth.fullName')}</label>
                <input className="etax-input" value={user?.full_name || ''} disabled />
              </div>
              <div>
                <label className="form-label small fw-semibold">{t('auth.email')}</label>
                <input className="etax-input" value={user?.email || ''} disabled />
              </div>
              <div>
                <label className="form-label small fw-semibold">{t('auth.phone')}</label>
                <input className="etax-input font-mono" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <label className="form-label small fw-semibold">{t('auth.businessName')}</label>
                <input className="etax-input" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
              </div>
              <div className="row g-2 small pt-2">
                <div className="col-6">
                  <div style={{ color: 'var(--text-muted)' }}>{t('auth.region')}</div>
                  <div className="fw-semibold">{user?.region_name || 'Federal'}</div>
                </div>
                <div className="col-6">
                  <div style={{ color: 'var(--text-muted)' }}>{t('auth.office')}</div>
                  <div className="fw-semibold">{user?.office_name || user?.town_name || 'Headquarters'}</div>
                </div>
              </div>
              <button type="submit" className="etax-btn-primary align-self-start mt-2">
                <FiSave size={15} />
                <span>{t('common.save')}</span>
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="etax-card h-100">
            <h2 className="h6 fw-bold mb-3">Security & Password</h2>
            <form onSubmit={handleChangePassword} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-semibold">Current Password</label>
                <input
                  type="password"
                  className="etax-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">New Password</label>
                <input
                  type="password"
                  className="etax-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>
              <button type="submit" className="etax-btn-outline align-self-start mt-2">
                <FiKey size={15} />
                <span>Update Password</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}