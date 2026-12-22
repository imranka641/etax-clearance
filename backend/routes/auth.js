const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const store = require('../services/store');
const auth = require('../middleware/auth');
const { getEffectiveRole, getPermissionsForUser, createRateLimiter, createSafeUpload } = require('../middleware/rbac');
const { logAudit } = require('../services/auditService');

const router = express.Router();
const upload = createSafeUpload('ids', 5 * 1024 * 1024);
const authLimiter = createRateLimiter({ windowMs: 60000, max: 40 });

function buildUserResponse(user, regionName = '', townName = '', officeName = '') {
  const effectiveRole = getEffectiveRole(user);
  return {
    id: user.id,
    full_name: user.full_name,
    tin: user.tin,
    fayda_number: user.fayda_number || null,
    national_id_number: user.national_id_number || null,
    email: user.email,
    phone: user.phone || null,
    business_name: user.business_name || null,
    business_type: user.business_type || 'General Trade',
    taxpayer_category: user.taxpayer_category || 'BUSINESS',
    role: user.role,
    effective_role: effectiveRole,
    permissions: getPermissionsForUser(user),
    region_id: user.region_id || null,
    town_id: user.town_id || null,
    tax_office_id: user.tax_office_id || null,
    region_name: regionName,
    town_name: townName,
    office_name: officeName,
    is_super_admin: Boolean(user.is_super_admin),
    email_verified: Boolean(user.email_verified),
    verification_status: user.verification_status || 'verified',
    preferred_language: user.preferred_language || 'en'
  };
}

function signToken(user) {
  return jwt.sign(
    {
      user_id: user.id,
      email: user.email,
      role: user.role,
      effective_role: getEffectiveRole(user),
      region_id: user.region_id || null,
      town_id: user.town_id || null,
      tax_office_id: user.tax_office_id || null,
      is_super_admin: Boolean(user.is_super_admin)
    },
    auth.getJwtSecret(),
    { expiresIn: '7d' }
  );
}

async function registerTaxpayerHandler(req, res) {
  try {
    const {
      full_name,
      tin,
      fayda_number,
      national_id_number,
      email,
      password,
      phone,
      business_name,
      business_type,
      taxpayer_category,
      region_id,
      town_id,
      tax_office_id
    } = req.body;

    if (!full_name || !tin || !email || !password) {
      return res.status(400).json({ error: 'Full name, TIN, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanTin = String(tin).trim().toUpperCase();
    const category = taxpayer_category === 'INDIVIDUAL' ? 'INDIVIDUAL' : 'BUSINESS';
    const password_hash = await bcrypt.hash(password, 10);

    if (pool.isFallback) {
      const state = store.getState();
      const dup = state.users.find(
        (u) => u.email.toLowerCase() === cleanEmail || String(u.tin).toUpperCase() === cleanTin
      );
      if (dup) {
        return res.status(400).json({ error: 'A taxpayer with this email or TIN already exists' });
      }

      const regId = region_id ? Number(region_id) : 1;
      const office = state.tax_offices.find((o) =>
        tax_office_id ? Number(o.id) === Number(tax_office_id) : Number(o.region_id) === regId
      ) || state.tax_offices[0];
      const tId = town_id ? Number(town_id) : office?.town_id || 1;
      const region = state.regions.find((r) => Number(r.id) === regId);
      const town = state.towns.find((t) => Number(t.id) === tId);

      // Force role to taxpayer — prevents self-escalation
      const newUser = {
        id: store.nextId('users'),
        full_name: String(full_name).trim(),
        tin: cleanTin,
        fayda_number: fayda_number || null,
        national_id_number: national_id_number || null,
        national_id_file_path: req.file ? req.file.path : null,
        email: cleanEmail,
        password_hash,
        phone: phone || null,
        business_name: business_name || (category === 'INDIVIDUAL' ? full_name : null),
        business_type: business_type || 'General Trade',
        taxpayer_category: category,
        role: 'taxpayer',
        is_super_admin: false,
        region_id: regId,
        town_id: tId,
        tax_office_id: office ? office.id : null,
        verification_status: 'verified',
        email_verified: true,
        is_active: true,
        preferred_language: 'en',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      state.users.push(newUser);
      state.taxpayer_records.push({
        id: store.nextId('taxpayer_records'),
        tin: cleanTin,
        has_filed_returns: true,
        has_paid_taxes: true,
        outstanding_balance: 0
      });
      store.saveState();

      await logAudit({
        user: newUser,
        action: 'TAXPAYER_REGISTERED',
        resourceType: 'user',
        resourceId: newUser.id,
        details: { tin: cleanTin, category },
        ipAddress: req.ip
      });

      const token = signToken(newUser);
      return res.status(201).json({
        success: true,
        message: 'Registration successful',
        token,
        user: buildUserResponse(newUser, region?.name || '', town?.name || '', office?.name || '')
      });
    }

    const existingUser = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = $1 OR UPPER(tin) = $2',
      [cleanEmail, cleanTin]
    );
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'User with this email or TIN already exists' });
    }

    const inserted = await pool.query(
      `INSERT INTO users
       (full_name, tin, fayda_number, national_id_number, email, password_hash,
        phone, business_name, business_type, taxpayer_category, role, is_super_admin,
        region_id, town_id, tax_office_id, national_id_file_path, is_active, email_verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'taxpayer', false, $11, $12, $13, $14, true, true)
       RETURNING *`,
      [
        full_name,
        cleanTin,
        fayda_number || null,
        national_id_number || null,
        cleanEmail,
        password_hash,
        phone || null,
        business_name || null,
        business_type || 'General Trade',
        category,
        region_id || null,
        town_id || null,
        tax_office_id || null,
        req.file ? req.file.path : null
      ]
    );

    const user = inserted.rows[0];
    await logAudit({
      user,
      action: 'TAXPAYER_REGISTERED',
      resourceType: 'user',
      resourceId: user.id,
      details: { tin: cleanTin, category },
      ipAddress: req.ip
    });

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: buildUserResponse(user)
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed: ' + error.message });
  }
}

router.post('/register-with-id', authLimiter, upload.single('national_id_file'), registerTaxpayerHandler);
router.post('/register', authLimiter, registerTaxpayerHandler);

router.post(
  '/login',
  authLimiter,
  [body('email').isEmail(), body('password').exists()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Valid email and password are required' });
      }

      const cleanEmail = String(req.body.email).trim().toLowerCase();
      const { password } = req.body;
      let user = null;
      let regionName = '';
      let townName = '';
      let officeName = '';

      if (pool.isFallback) {
        const state = store.getState();
        user = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
        if (user) {
          regionName = state.regions.find((r) => Number(r.id) === Number(user.region_id))?.name || '';
          townName = state.towns.find((t) => Number(t.id) === Number(user.town_id))?.name || '';
          officeName = state.tax_offices.find((o) => Number(o.id) === Number(user.tax_office_id))?.name || '';
        }
      } else {
        const userResult = await pool.query('SELECT * FROM users WHERE LOWER(email) = $1', [cleanEmail]);
        user = userResult.rows[0] || null;
        if (user) {
          const loc = await pool.query(
            `SELECT r.name as region_name, t.name as town_name, o.name as office_name
             FROM users u
             LEFT JOIN regions r ON u.region_id = r.id
             LEFT JOIN towns t ON u.town_id = t.id
             LEFT JOIN tax_offices o ON u.tax_office_id = o.id
             WHERE u.id = $1`,
            [user.id]
          );
          regionName = loc.rows[0]?.region_name || '';
          townName = loc.rows[0]?.town_name || '';
          officeName = loc.rows[0]?.office_name || '';
        }
      }

      if (!user) {
        await logAudit({
          actorEmail: cleanEmail,
          actorRole: 'anonymous',
          action: 'LOGIN_FAILED',
          resourceType: 'auth',
          details: { reason: 'unknown_email' },
          ipAddress: req.ip
        });
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      if (user.is_active === false) {
        return res.status(403).json({ error: 'Account is deactivated. Contact your administrator.' });
      }

      const isMatch = await bcrypt.compare(password, user.password_hash);
      if (!isMatch) {
        await logAudit({
          user,
          action: 'LOGIN_FAILED',
          resourceType: 'auth',
          details: { reason: 'bad_password' },
          ipAddress: req.ip
        });
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      if (pool.isFallback) {
        user.last_login = new Date().toISOString();
        store.saveState();
      } else {
        await pool.query('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);
      }

      await logAudit({
        user,
        action: 'LOGIN_SUCCESS',
        resourceType: 'auth',
        resourceId: user.id,
        details: { role: getEffectiveRole(user) },
        ipAddress: req.ip
      });

      const token = signToken(user);
      res.json({
        message: 'Login successful',
        token,
        user: buildUserResponse(user, regionName, townName, officeName)
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Server error during login' });
    }
  }
);

router.post('/forgot-password', authLimiter, [body('email').isEmail()], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }
    const cleanEmail = String(req.body.email).trim().toLowerCase();
    const resetToken = crypto.randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 3600000).toISOString();

    if (pool.isFallback) {
      const state = store.getState();
      const user = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (user) {
        user.reset_token = resetToken;
        user.reset_token_expires = expires;
        store.saveState();
        await logAudit({
          user,
          action: 'PASSWORD_RESET_REQUESTED',
          resourceType: 'auth',
          resourceId: user.id,
          ipAddress: req.ip
        });
      }
    } else {
      await pool.query(
        'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE LOWER(email) = $3',
        [resetToken, expires, cleanEmail]
      );
    }

    res.json({
      success: true,
      message: 'If an account exists for that email, a password reset token has been generated.',
      // Returned in non-SMTP preview mode so users can test the reset flow end-to-end
      reset_token_preview: process.env.SMTP_HOST ? undefined : resetToken
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to process password reset request' });
  }
});

router.post('/reset-password', authLimiter, async (req, res) => {
  try {
    const { token, new_password } = req.body;
    if (!token || !new_password || String(new_password).length < 6) {
      return res.status(400).json({ error: 'Valid reset token and password (min 6 characters) are required' });
    }

    const password_hash = await bcrypt.hash(new_password, 10);

    if (pool.isFallback) {
      const state = store.getState();
      const user = state.users.find(
        (u) => u.reset_token === token && u.reset_token_expires && new Date(u.reset_token_expires) > new Date()
      );
      if (!user) {
        return res.status(400).json({ error: 'Reset token is invalid or expired' });
      }
      user.password_hash = password_hash;
      user.reset_token = null;
      user.reset_token_expires = null;
      user.updated_at = new Date().toISOString();
      store.saveState();

      await logAudit({
        user,
        action: 'PASSWORD_RESET_COMPLETED',
        resourceType: 'auth',
        resourceId: user.id,
        ipAddress: req.ip
      });
      return res.json({ success: true, message: 'Password updated successfully. You may now log in.' });
    }

    const result = await pool.query(
      `UPDATE users
       SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE reset_token = $2 AND reset_token_expires > CURRENT_TIMESTAMP
       RETURNING id, email, role`,
      [password_hash, token]
    );
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Reset token is invalid or expired' });
    }
    res.json({ success: true, message: 'Password updated successfully. You may now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

router.post('/verify-account', auth, async (req, res) => {
  try {
    if (pool.isFallback) {
      const state = store.getState();
      const user = state.users.find((u) => Number(u.id) === Number(req.user.user_id));
      if (!user) return res.status(404).json({ error: 'User not found' });
      user.email_verified = true;
      user.verification_status = 'verified';
      store.saveState();
      return res.json({ success: true, message: 'Account verified successfully' });
    }
    await pool.query(
      "UPDATE users SET email_verified = true, verification_status = 'verified' WHERE id = $1",
      [req.user.user_id]
    );
    res.json({ success: true, message: 'Account verified successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Verification failed' });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    if (pool.isFallback) {
      const state = store.getState();
      const user = state.users.find((u) => Number(u.id) === Number(req.user.user_id));
      if (!user) return res.status(404).json({ error: 'User not found' });
      const regionName = state.regions.find((r) => Number(r.id) === Number(user.region_id))?.name || '';
      const townName = state.towns.find((t) => Number(t.id) === Number(user.town_id))?.name || '';
      const officeName = state.tax_offices.find((o) => Number(o.id) === Number(user.tax_office_id))?.name || '';
      const unreadNotifications = state.notifications.filter(
        (n) => Number(n.user_id) === Number(user.id) && !n.is_read
      ).length;
      return res.json({
        user: buildUserResponse(user, regionName, townName, officeName),
        unread_notifications: unreadNotifications
      });
    }

    const userRes = await pool.query(
      `SELECT u.*, r.name as region_name, t.name as town_name, o.name as office_name
       FROM users u
       LEFT JOIN regions r ON u.region_id = r.id
       LEFT JOIN towns t ON u.town_id = t.id
       LEFT JOIN tax_offices o ON u.tax_office_id = o.id
       WHERE u.id = $1`,
      [req.user.user_id]
    );
    if (userRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    const row = userRes.rows[0];
    const notifRes = await pool.query(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND is_read = false',
      [req.user.user_id]
    );
    res.json({
      user: buildUserResponse(row, row.region_name || '', row.town_name || '', row.office_name || ''),
      unread_notifications: parseInt(notifRes.rows[0]?.count || 0, 10)
    });
  } catch (error) {
    console.error('Get /me error:', error);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

module.exports = router;