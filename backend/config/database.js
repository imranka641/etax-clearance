const { Pool } = require('pg');
const store = require('../services/store');
require('dotenv').config();

function createFallbackAdapter() {
  console.warn('[Database] PostgreSQL not connected — using stateful persistent store (backend/data/etax-store.json)');

  const query = async (text = '', params = []) => {
    const sql = String(text).toLowerCase().trim();
    const state = store.getState();

    if (sql.startsWith('begin') || sql.startsWith('commit') || sql.startsWith('rollback')) {
      return { rows: [] };
    }

    if (sql.includes('information_schema.tables') && sql.includes('business_sectors')) {
      return { rows: [{ exists: true }] };
    }

    if (sql.includes('information_schema.tables') && sql.includes('regions')) {
      return { rows: [{ exists: true }] };
    }

    if (sql.includes('from business_sectors')) {
      return { rows: state.business_sectors || [] };
    }

    if (sql.includes('from payment_methods')) {
      return { rows: (state.payment_methods || []).filter((m) => m.is_active !== false) };
    }

    if (sql.includes('select count(*)') && sql.includes('from tax_periods')) {
      return { rows: [{ count: String((state.tax_periods || []).length) }] };
    }

    if (sql.includes('from tax_periods')) {
      const periods = (state.tax_periods || []).map((p) => ({
        ...p,
        tax_type_name:
          p.tax_type_name ||
          (state.tax_types || []).find((t) => Number(t.id) === Number(p.tax_type_id))?.name ||
          'Income Tax'
      }));
      return { rows: periods };
    }

    if (sql.includes('from tax_payments')) {
      const userId = params.length > 0 ? params[0] : null;
      const rows = (state.tax_payments || [])
        .filter((p) => !userId || String(p.user_id) === String(userId))
        .map((p) => ({
          ...p,
          tax_type_name: (state.tax_types || []).find((t) => Number(t.id) === Number(p.tax_type_id))?.name || 'TCC Clearance Fee',
          payment_method_name: p.payment_channel || 'Bank Transfer',
          receipt_verified: p.payment_status === 'VERIFIED' || p.payment_status === 'completed'
        }));
      return { rows };
    }

    if (sql.includes('from taxpayer_profiles')) {
      const userId = params.length > 0 ? params[0] : null;
      const profile = (state.taxpayer_profiles || []).find((tp) => !userId || String(tp.user_id) === String(userId));
      if (!profile) return { rows: [] };
      const u = (state.users || []).find((x) => Number(x.id) === Number(profile.user_id)) || {};
      const cat = (state.tax_categories || []).find((c) => Number(c.id) === Number(profile.category_id)) || {};
      const reg = (state.regions || []).find((r) => Number(r.id) === Number(u.region_id)) || {};
      const town = (state.towns || []).find((t) => Number(t.id) === Number(u.town_id)) || {};
      return {
        rows: [
          {
            ...profile,
            ...cat,
            business_name: u.business_name,
            tin: u.tin,
            email: u.email,
            phone: u.phone,
            full_name: u.full_name,
            region_name: reg.name || '',
            town_name: town.name || ''
          }
        ]
      };
    }

    if (sql.includes('from annual_tax_calculations')) {
      const userId = params.length > 0 ? params[0] : null;
      const rows = (state.annual_tax_calculations || []).filter(
        (c) => !userId || String(c.user_id) === String(userId)
      );
      return {
        rows: rows.map((r) => ({
          ...r,
          paid: r.payment_status === 'paid',
          paid_date: r.paid_at
        }))
      };
    }

    if (sql.includes('from tax_categories')) {
      if (params.length > 0) {
        const cat = (state.tax_categories || []).find((c) => String(c.id) === String(params[0]) || String(c.town_id) === String(params[0]));
        return { rows: cat ? [cat] : state.tax_categories || [] };
      }
      return { rows: state.tax_categories || [] };
    }

    if (sql.includes('from regions')) {
      return { rows: state.regions.filter((r) => r.is_active !== false) };
    }

    if (sql.includes('from towns') && sql.includes('join regions') && params.length > 0) {
      const town = state.towns.find((t) => String(t.id) === String(params[0]));
      if (!town) return { rows: [] };
      const region = state.regions.find((r) => Number(r.id) === Number(town.region_id));
      return { rows: [{ town_name: town.name, region_name: region ? region.name : '' }] };
    }

    if (sql.includes('from towns') && params.length > 0) {
      return { rows: state.towns.filter((t) => String(t.region_id) === String(params[0]) && t.is_active !== false) };
    }

    if (sql.includes('from towns')) {
      return { rows: state.towns.filter((t) => t.is_active !== false) };
    }

    if (sql.includes('from tax_offices')) {
      if (params.length > 0) {
        return { rows: state.tax_offices.filter((o) => String(o.region_id) === String(params[0]) && o.is_active !== false) };
      }
      return { rows: state.tax_offices.filter((o) => o.is_active !== false) };
    }

    if (sql.includes('from tax_brackets')) {
      return { rows: state.tax_brackets };
    }

    if (sql.includes('from tax_types')) {
      return { rows: state.tax_types };
    }

    if (sql.includes('from users') && sql.includes('where email = $1') && params.length > 0) {
      return { rows: state.users.filter((u) => u.email.toLowerCase() === String(params[0]).toLowerCase()) };
    }

    if (sql.includes('from users') && sql.includes('where id = $1') && params.length > 0) {
      return { rows: state.users.filter((u) => String(u.id) === String(params[0])) };
    }

    if (sql.includes('from issued_certificates') && params.length > 0) {
      const cert = state.issued_certificates.find(
        (c) => String(c.tcc_number) === String(params[0]) || String(c.id) === String(params[0])
      );
      if (!cert) return { rows: [] };
      const user = state.users.find((u) => Number(u.id) === Number(cert.user_id)) || {};
      const region = state.regions.find((r) => Number(r.id) === Number(cert.region_id)) || {};
      const office = state.tax_offices.find((o) => Number(o.id) === Number(cert.tax_office_id)) || {};
      return {
        rows: [
          {
            ...cert,
            taxpayer_name: user.full_name,
            business_name: user.business_name,
            tin: user.tin,
            region_name: region.name,
            town_name: office.name
          }
        ]
      };
    }

    return { rows: [] };
  };

  return {
    isFallback: true,
    query,
    connect: async (cb) => {
      const client = { query, release: () => {} };
      if (typeof cb === 'function') {
        cb(null, client, () => {});
        return;
      }
      return client;
    }
  };
}

let db;
const hasDbConfig = Boolean(process.env.DATABASE_URL || process.env.DB_HOST);

if (hasDbConfig) {
  try {
    const realPool = process.env.DATABASE_URL
      ? new Pool({
          connectionString: process.env.DATABASE_URL,
          ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false }
        })
      : new Pool({
          host: process.env.DB_HOST,
          port: process.env.DB_PORT || 5432,
          database: process.env.DB_NAME || 'taxclearance',
          user: process.env.DB_USER || 'postgres',
          password: process.env.DB_PASSWORD
        });

    const fallback = createFallbackAdapter();
    db = {
      isFallback: false,
      query: async (...args) => {
        try {
          return await realPool.query(...args);
        } catch (err) {
          if (err && (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND' || err.code === 'ETIMEDOUT')) {
            return fallback.query(...args);
          }
          throw err;
        }
      },
      connect: async (...args) => {
        try {
          return await realPool.connect(...args);
        } catch (err) {
          return fallback.connect(...args);
        }
      }
    };
  } catch (err) {
    db = createFallbackAdapter();
  }
} else {
  db = createFallbackAdapter();
}

module.exports = db;