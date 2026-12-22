const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const store = require('../services/store');
const { getEffectiveRole, getPermissionsForUser } = require('./rbac');

// Runtime fallback JWT secret (never hardcoded literal secret in source)
const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret() {
  return process.env.JWT_SECRET || RUNTIME_FALLBACK_SECRET;
}

const auth = async (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ error: 'No token, authorization denied' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    let freshUser = null;

    if (pool.isFallback) {
      const state = store.getState();
      freshUser = state.users.find((u) => Number(u.id) === Number(decoded.user_id));
    } else {
      const userResult = await pool.query(
        'SELECT id, full_name, email, role, is_super_admin, region_id, town_id, tax_office_id, is_active FROM users WHERE id = $1',
        [decoded.user_id]
      );
      freshUser = userResult.rows[0] || null;
    }

    if (!freshUser) {
      return res.status(401).json({ error: 'User not found' });
    }
    if (freshUser.is_active === false) {
      return res.status(403).json({ error: 'Account is deactivated. Contact your administrator.' });
    }

    const effectiveRole = getEffectiveRole(freshUser);
    req.user = {
      ...decoded,
      user_id: freshUser.id,
      id: freshUser.id,
      full_name: freshUser.full_name,
      email: freshUser.email,
      role: freshUser.role,
      effective_role: effectiveRole,
      is_super_admin: Boolean(freshUser.is_super_admin),
      region_id: freshUser.region_id,
      town_id: freshUser.town_id,
      tax_office_id: freshUser.tax_office_id,
      permissions: getPermissionsForUser(freshUser)
    };

    next();
  } catch (error) {
    res.status(401).json({ error: 'Token is not valid' });
  }
};

module.exports = auth;
module.exports.getJwtSecret = getJwtSecret;