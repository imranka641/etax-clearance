const express = require('express');
const pool = require('../config/database');
const store = require('../services/store');
const { createRateLimiter } = require('../middleware/rbac');

const router = express.Router();
const verifyLimiter = createRateLimiter({ windowMs: 60000, max: 60 });

// Public certificate verification (strictly non-PII)
router.get('/verify-certificate/:certificateNumber', verifyLimiter, async (req, res) => {
  try {
    const certificateNumber = String(req.params.certificateNumber || '').trim();
    if (!certificateNumber) {
      return res.status(400).json({ valid: false, error: 'Certificate number is required' });
    }

    let cert = null;

    if (pool.isFallback) {
      const state = store.getState();
      const found = state.issued_certificates.find(
        (c) => String(c.tcc_number).toUpperCase() === certificateNumber.toUpperCase()
      );
      if (found) {
        const user = state.users.find((u) => Number(u.id) === Number(found.user_id)) || {};
        const region = state.regions.find((r) => Number(r.id) === Number(found.region_id)) || {};
        const office = state.tax_offices.find((o) => Number(o.id) === Number(found.tax_office_id)) || {};
        cert = {
          id: found.id,
          tcc_number: found.tcc_number,
          issue_date: found.issue_date,
          expiry_date: found.expiry_date,
          status: found.status || 'ACTIVE',
          revocation_reason: found.revocation_reason || null,
          verification_hash: found.verification_hash,
          issuing_authority: found.issuing_authority || 'Ethiopian Ministry of Revenue',
          taxpayer_name: user.full_name,
          business_name: user.business_name,
          tin_masked: user.tin ? `${String(user.tin).slice(0, 4)}****${String(user.tin).slice(-2)}` : '****',
          region_name: region.name || 'Federal',
          office_name: office.name || 'Revenue Branch'
        };

        // Log verification attempt
        state.certificate_verification_logs.unshift({
          id: store.nextId('certificate_verification_logs'),
          certificate_id: found.id,
          tcc_number: found.tcc_number,
          verifier_ip: req.ip,
          verification_result: found.status === 'REVOKED' ? 'REVOKED' : new Date(found.expiry_date) < new Date() ? 'EXPIRED' : 'VALID',
          verified_at: new Date().toISOString()
        });
        store.saveState();
      }
    } else {
      const result = await pool.query(
        `SELECT 
            ic.id,
            ic.tcc_number,
            ic.issue_date,
            ic.expiry_date,
            ic.status,
            ic.revocation_reason,
            ic.verification_hash,
            ic.issuing_authority,
            u.full_name as taxpayer_name,
            u.business_name,
            u.tin,
            r.name as region_name,
            COALESCE(o.name, t.name) as office_name
         FROM issued_certificates ic
         JOIN tcc_applications ta ON ic.application_id = ta.id
         JOIN users u ON ta.user_id = u.id
         LEFT JOIN regions r ON ic.region_id = r.id
         LEFT JOIN tax_offices o ON ic.tax_office_id = o.id
         LEFT JOIN towns t ON u.town_id = t.id
         WHERE UPPER(ic.tcc_number) = UPPER($1)`,
        [certificateNumber]
      );
      if (result.rows.length > 0) {
        const row = result.rows[0];
        cert = {
          id: row.id,
          tcc_number: row.tcc_number,
          issue_date: row.issue_date,
          expiry_date: row.expiry_date,
          status: row.status || 'ACTIVE',
          revocation_reason: row.revocation_reason || null,
          verification_hash: row.verification_hash,
          issuing_authority: row.issuing_authority || 'Ethiopian Ministry of Revenue',
          taxpayer_name: row.taxpayer_name,
          business_name: row.business_name,
          tin_masked: row.tin ? `${String(row.tin).slice(0, 4)}****${String(row.tin).slice(-2)}` : '****',
          region_name: row.region_name || 'Federal',
          office_name: row.office_name || 'Revenue Branch'
        };
      }
    }

    if (!cert) {
      return res.status(404).json({
        valid: false,
        status: 'NOT_FOUND',
        error: 'Certificate number not found in official registry'
      });
    }

    const isExpired = new Date(cert.expiry_date) < new Date(new Date().toISOString().slice(0, 10));
    const effectiveStatus =
      cert.status === 'REVOKED'
        ? 'REVOKED'
        : cert.status === 'REPLACED'
        ? 'REPLACED'
        : isExpired
        ? 'EXPIRED'
        : 'ACTIVE';

    res.json({
      valid: effectiveStatus === 'ACTIVE',
      status: effectiveStatus,
      certificate: {
        tcc_number: cert.tcc_number,
        issue_date: cert.issue_date,
        expiry_date: cert.expiry_date,
        status: effectiveStatus,
        taxpayer_name: cert.taxpayer_name,
        business_name: cert.business_name,
        tin_masked: cert.tin_masked,
        region_name: cert.region_name,
        office_name: cert.office_name,
        issuing_authority: cert.issuing_authority,
        verification_hash: cert.verification_hash
      },
      verified_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Certificate verification error:', error);
    res.status(500).json({ valid: false, error: 'Verification failed' });
  }
});

module.exports = router;