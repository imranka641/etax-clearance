const express = require('express');
const pool = require('../config/database');
const store = require('../services/store');
const router = express.Router();

// Public verification endpoint (strictly non-PII)
router.get('/certificate/:tccNumber', async (req, res) => {
  try {
    const tccNumber = String(req.params.tccNumber || '').trim();
    if (!tccNumber) {
      return res.status(400).json({ valid: false, message: 'Certificate number is required' });
    }

    if (pool.isFallback) {
      const state = store.getState();
      const cert = state.issued_certificates.find(
        (c) => String(c.tcc_number).toUpperCase() === tccNumber.toUpperCase()
      );
      if (!cert) {
        return res.status(404).json({ valid: false, message: 'Certificate not found' });
      }
      const user = state.users.find((u) => Number(u.id) === Number(cert.user_id)) || {};
      const office = state.tax_offices.find((o) => Number(o.id) === Number(cert.tax_office_id)) || {};
      const isExpired = new Date(cert.expiry_date) < new Date(new Date().toISOString().slice(0, 10));
      const status = cert.status === 'REVOKED' ? 'REVOKED' : isExpired ? 'EXPIRED' : 'ACTIVE';

      return res.json({
        valid: status === 'ACTIVE',
        certificate: {
          number: cert.tcc_number,
          taxpayer: user.full_name,
          business: user.business_name,
          tin_masked: user.tin ? `${String(user.tin).slice(0, 4)}****${String(user.tin).slice(-2)}` : '****',
          issueDate: cert.issue_date,
          expiryDate: cert.expiry_date,
          town: office.name || 'Revenue Branch',
          status
        }
      });
    }

    const certificate = await pool.query(
      `SELECT 
          ic.tcc_number,
          ic.issue_date,
          ic.expiry_date,
          ic.status,
          u.full_name as taxpayer_name,
          u.business_name,
          u.tin,
          t.name as town_name
       FROM issued_certificates ic
       JOIN tcc_applications ta ON ic.application_id = ta.id
       JOIN users u ON ta.user_id = u.id
       LEFT JOIN towns t ON u.town_id = t.id
       WHERE UPPER(ic.tcc_number) = UPPER($1)`,
      [tccNumber]
    );

    if (certificate.rows.length === 0) {
      return res.status(404).json({ valid: false, message: 'Certificate not found' });
    }

    const cert = certificate.rows[0];
    const isExpired = new Date(cert.expiry_date) < new Date(new Date().toISOString().slice(0, 10));
    const status = cert.status === 'REVOKED' ? 'REVOKED' : isExpired ? 'EXPIRED' : 'ACTIVE';

    res.json({
      valid: status === 'ACTIVE',
      certificate: {
        number: cert.tcc_number,
        taxpayer: cert.taxpayer_name,
        business: cert.business_name,
        tin_masked: cert.tin ? `${String(cert.tin).slice(0, 4)}****${String(cert.tin).slice(-2)}` : '****',
        issueDate: cert.issue_date,
        expiryDate: cert.expiry_date,
        town: cert.town_name,
        status
      }
    });
  } catch (error) {
    console.error('Verification error:', error);
    res.status(500).json({ valid: false, error: 'Verification failed' });
  }
});

module.exports = router;