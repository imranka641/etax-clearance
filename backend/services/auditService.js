const pool = require('../config/database');
const store = require('./store');

async function logAudit({
  user = null,
  userId = null,
  actorEmail = null,
  actorRole = null,
  action,
  resourceType,
  resourceId = null,
  regionId = null,
  details = {},
  ipAddress = '127.0.0.1'
}) {
  const uid = user?.user_id || user?.id || userId || null;
  const email = user?.email || actorEmail || 'system';
  const role = user?.effective_role || user?.role || actorRole || 'system';
  const regId = user?.region_id || regionId || null;

  try {
    if (pool.isFallback) {
      const state = store.getState();
      const entry = {
        id: store.nextId('audit_logs'),
        user_id: uid,
        actor_email: email,
        actor_role: role,
        action,
        resource_type: resourceType,
        resource_id: resourceId !== null && resourceId !== undefined ? String(resourceId) : null,
        region_id: regId,
        details,
        ip_address: ipAddress,
        created_at: new Date().toISOString()
      };
      state.audit_logs.unshift(entry);
      if (state.audit_logs.length > 500) {
        state.audit_logs = state.audit_logs.slice(0, 500);
      }
      store.saveState();
      return entry;
    }

    await pool.query(
      `INSERT INTO system_audit_log
       (user_id, actor_email, actor_role, action, resource_type, resource_id, region_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [uid, email, role, action, resourceType, resourceId ? String(resourceId) : null, regId, JSON.stringify(details), ipAddress]
    );
  } catch (err) {
    console.warn('Audit log write warning:', err.message);
  }
}

module.exports = { logAudit };
