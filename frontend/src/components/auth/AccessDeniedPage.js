import React from 'react';
import { Link } from 'react-router-dom';
import { FiShieldOff, FiArrowLeft } from 'react-icons/fi';

export default function AccessDeniedPage() {
  return (
    <div className="container py-5" style={{ maxWidth: '520px' }}>
      <div className="etax-card text-center py-5">
        <FiShieldOff size={36} style={{ color: 'var(--status-danger)' }} className="mb-3" />
        <h1 className="h4 fw-bold mb-2">Access Denied</h1>
        <p className="small mb-4" style={{ color: 'var(--text-muted)' }}>
          Your current role does not have permission to view this resource or perform this action.
        </p>
        <Link to="/dashboard" className="etax-btn-primary">
          <FiArrowLeft size={15} />
          <span>Return to Dashboard</span>
        </Link>
      </div>
    </div>
  );
}
