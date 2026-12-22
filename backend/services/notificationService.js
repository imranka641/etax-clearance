const pool = require('../config/database');
const store = require('./store');

async function notifyUser({
  userId,
  title,
  titleAm = '',
  message,
  messageAm = '',
  type = 'workflow',
  resourceType = null,
  resourceId = null
}) {
  if (!userId) return null;
  try {
    if (pool.isFallback) {
      const state = store.getState();
      const item = {
        id: store.nextId('notifications'),
        user_id: Number(userId),
        title,
        title_am: titleAm || title,
        message,
        message_am: messageAm || message,
        type,
        resource_type: resourceType,
        resource_id: resourceId,
        is_read: false,
        created_at: new Date().toISOString()
      };
      state.notifications.unshift(item);
      store.saveState();
      return item;
    }

    const res = await pool.query(
      `INSERT INTO notifications
       (user_id, title, title_am, message, message_am, type, resource_type, resource_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [userId, title, titleAm || title, message, messageAm || message, type, resourceType, resourceId]
    );
    return res.rows[0];
  } catch (err) {
    console.warn('Notification error:', err.message);
    return null;
  }
}

async function notifyOfficeRoles({
  regionId,
  taxOfficeId = null,
  roles = ['tax_officer'],
  title,
  titleAm = '',
  message,
  messageAm = '',
  type = 'workflow',
  resourceType = null,
  resourceId = null
}) {
  try {
    const state = store.getState();
    let targetUsers = [];
    if (pool.isFallback) {
      targetUsers = state.users.filter((u) => {
        if (u.is_active === false) return false;
        if (!roles.includes(u.role)) return false;
        if (regionId && u.region_id && Number(u.region_id) !== Number(regionId)) return false;
        if (taxOfficeId && u.tax_office_id && Number(u.tax_office_id) !== Number(taxOfficeId)) return false;
        return true;
      });
    } else {
      const res = await pool.query(
        `SELECT id FROM users WHERE is_active = true AND role = ANY($1::text[]) AND ($2::int IS NULL OR region_id = $2)`,
        [roles, regionId || null]
      );
      targetUsers = res.rows;
    }

    for (const u of targetUsers) {
      await notifyUser({
        userId: u.id,
        title,
        titleAm,
        message,
        messageAm,
        type,
        resourceType,
        resourceId
      });
    }
  } catch (err) {
    console.warn('Notify office warning:', err.message);
  }
}

module.exports = {
  notifyUser,
  notifyOfficeRoles
};
