const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const store = require('../services/store');
const auth = require('../middleware/auth');
const { logAudit } = require('../services/auditService');
const router = express.Router();

// Update user profile
router.put('/update-profile', auth, async (req, res) => {
  try {
    const { phone, business_name } = req.body;
    const userId = req.user.user_id;

    if (pool.isFallback) {
      const state = store.getState();
      const user = state.users.find((u) => Number(u.id) === Number(userId));
      if (!user) return res.status(404).json({ error: 'User not found' });
      if (phone !== undefined) user.phone = String(phone).trim();
      if (business_name !== undefined) user.business_name = String(business_name).trim();
      user.updated_at = new Date().toISOString();
      store.saveState();

      await logAudit({
        user: req.user,
        action: 'UPDATE_PROFILE',
        resourceType: 'user',
        resourceId: user.id,
        regionId: user.region_id,
        ipAddress: req.ip
      });

      const region = state.regions.find((r) => Number(r.id) === Number(user.region_id));
      const town = state.towns.find((t) => Number(t.id) === Number(user.town_id));
      return res.json({
        message: 'Profile updated successfully',
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          phone: user.phone,
          business_name: user.business_name,
          tin: user.tin,
          role: user.role,
          region_id: user.region_id,
          town_id: user.town_id,
          region_name: region?.name || null,
          town_name: town?.name || null
        }
      });
    }

    const updatedUser = await pool.query(
      `UPDATE users 
       SET phone = COALESCE($1, phone),
           business_name = COALESCE($2, business_name),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING id, full_name, email, phone, business_name, tin, role, region_id, town_id`,
      [phone, business_name, userId]
    );

    if (updatedUser.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = updatedUser.rows[0];
    let regionName = null;
    let townName = null;

    if (user.region_id) {
      const region = await pool.query('SELECT name FROM regions WHERE id = $1', [user.region_id]);
      regionName = region.rows[0]?.name;
    }

    if (user.town_id) {
      const town = await pool.query('SELECT name FROM towns WHERE id = $1', [user.town_id]);
      townName = town.rows[0]?.name;
    }

    res.json({
      message: 'Profile updated successfully',
      user: {
        ...user,
        region_name: regionName,
        town_name: townName
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Get user profile
router.get('/profile', auth, async (req, res) => {
  try {
    const userId = req.user.user_id;

    if (pool.isFallback) {
      const state = store.getState();
      const user = state.users.find((u) => Number(u.id) === Number(userId));
      if (!user) return res.status(404).json({ error: 'User not found' });
      const payments = state.tax_payments.filter((p) => Number(p.user_id) === Number(userId));
      return res.json({
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          phone: user.phone,
          business_name: user.business_name,
          tin: user.tin,
          role: user.role,
          region_id: user.region_id,
          town_id: user.town_id,
          last_year_tax_amount: user.last_year_tax_amount,
          created_at: user.created_at
        },
        payment_stats: {
          total_payments: payments.length,
          total_paid: payments.reduce((s, p) => s + (Number(p.paid_amount) || 0), 0),
          completed_payments: payments.filter((p) => ['VERIFIED', 'completed'].includes(p.payment_status)).length,
          pending_reviews: payments.filter((p) => ['SUBMITTED', 'under_review'].includes(p.payment_status)).length
        }
      });
    }

    const user = await pool.query(
      `SELECT 
          u.id, u.full_name, u.email, u.phone, u.business_name, u.tin, u.role,
          u.region_id, u.town_id, u.last_year_tax_amount, u.created_at, u.last_login,
          r.name as region_name, t.name as town_name
       FROM users u
       LEFT JOIN regions r ON u.region_id = r.id
       LEFT JOIN towns t ON u.town_id = t.id
       WHERE u.id = $1`,
      [userId]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const paymentStats = await pool.query(
      `SELECT 
          COUNT(*) as total_payments,
          COALESCE(SUM(paid_amount), 0) as total_paid,
          COUNT(*) FILTER (WHERE payment_status = 'completed') as completed_payments,
          COUNT(*) FILTER (WHERE payment_status = 'under_review') as pending_reviews
       FROM tax_payments 
       WHERE user_id = $1`,
      [userId]
    );

    res.json({
      user: user.rows[0],
      payment_stats: paymentStats.rows[0]
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Change password
router.put('/change-password', auth, async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    const userId = req.user.user_id;

    if (!current_password || !new_password || String(new_password).length < 6) {
      return res.status(400).json({ error: 'Current password and new password (min 6 chars) are required' });
    }

    if (pool.isFallback) {
      const state = store.getState();
      const user = state.users.find((u) => Number(u.id) === Number(userId));
      if (!user) return res.status(404).json({ error: 'User not found' });

      const isValid = await bcrypt.compare(current_password, user.password_hash);
      if (!isValid) return res.status(400).json({ error: 'Current password is incorrect' });

      user.password_hash = await bcrypt.hash(new_password, 10);
      user.updated_at = new Date().toISOString();
      store.saveState();

      await logAudit({
        user: req.user,
        action: 'CHANGE_PASSWORD',
        resourceType: 'user',
        resourceId: user.id,
        regionId: user.region_id,
        ipAddress: req.ip
      });

      return res.json({ message: 'Password changed successfully' });
    }

    const user = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (user.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isValid = await bcrypt.compare(current_password, user.rows[0].password_hash);
    if (!isValid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    const newPasswordHash = await bcrypt.hash(new_password, 10);
    await pool.query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [newPasswordHash, userId]
    );

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

module.exports = router;