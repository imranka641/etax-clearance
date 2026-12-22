import React from 'react';
import { FiCheckCircle, FiClock, FiAlertTriangle, FiXCircle, FiInfo } from 'react-icons/fi';
import { useLanguage } from '../../contexts/LanguageContext';

export default function StatusText({ status }) {
  const { t } = useLanguage();
  const s = String(status || 'PENDING').toUpperCase();
  const label = t(`statuses.${s}`) !== `statuses.${s}` ? t(`statuses.${s}`) : s.replace(/_/g, ' ');

  let toneClass = 'etax-status-muted';
  let Icon = FiInfo;

  if (['APPROVED', 'CLEAR', 'VERIFIED', 'ACTIVE'].includes(s)) {
    toneClass = 'etax-status-success';
    Icon = FiCheckCircle;
  } else if (['CORRECTION_REQUIRED', 'OUTSTANDING_TAX', 'RETURNED_FOR_REVIEW', 'EXPIRING_SOON', 'ADDITIONAL_DOCUMENTS_REQUIRED'].includes(s)) {
    toneClass = 'etax-status-warning';
    Icon = FiAlertTriangle;
  } else if (['REJECTED', 'REVOKED', 'EXPIRED'].includes(s)) {
    toneClass = 'etax-status-danger';
    Icon = FiXCircle;
  } else if (['SUBMITTED', 'RESUBMITTED', 'UNDER_INITIAL_REVIEW', 'ACCEPTED_FOR_ASSESSMENT', 'PENDING_APPROVAL', 'UNDER_INVESTIGATION', 'PENDING'].includes(s)) {
    toneClass = 'etax-status-info';
    Icon = FiClock;
  }

  return (
    <span className={`etax-status ${toneClass}`}>
      <Icon size={14} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
