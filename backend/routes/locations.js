const express = require('express');
const pool = require('../config/database');
const store = require('../services/store');
const router = express.Router();

// Get all active Ethiopian regions
router.get('/regions', async (req, res) => {
  try {
    if (pool.isFallback) {
      const state = store.getState();
      const regions = [...state.regions]
        .filter((r) => r.is_active !== false)
        .sort((a, b) => a.name.localeCompare(b.name));
      return res.status(200).json({ success: true, regions });
    }

    const result = await pool.query(
      'SELECT id, name, name_am, code, capital FROM regions WHERE is_active = true ORDER BY name'
    );
    res.status(200).json({ success: true, regions: result.rows });
  } catch (error) {
    console.error('Get regions error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch regions' });
  }
});

// Get towns by region
router.get('/towns/:regionId', async (req, res) => {
  try {
    const { regionId } = req.params;
    if (pool.isFallback) {
      const state = store.getState();
      const towns = state.towns
        .filter((t) => String(t.region_id) === String(regionId) && t.is_active !== false)
        .sort((a, b) => a.name.localeCompare(b.name));
      return res.status(200).json({ success: true, towns });
    }

    const result = await pool.query(
      'SELECT id, name, name_am, code, zone, woreda FROM towns WHERE region_id = $1 AND is_active = true ORDER BY name',
      [regionId]
    );
    res.status(200).json({ success: true, towns: result.rows });
  } catch (error) {
    console.error('Get towns error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch towns' });
  }
});

// Get tax offices (optionally filtered by region)
router.get('/tax-offices', async (req, res) => {
  try {
    const { region_id } = req.query;
    if (pool.isFallback) {
      const state = store.getState();
      let offices = state.tax_offices.filter((o) => o.is_active !== false);
      if (region_id) {
        offices = offices.filter((o) => String(o.region_id) === String(region_id));
      }
      return res.json({ success: true, offices });
    }

    const result = region_id
      ? await pool.query('SELECT * FROM tax_offices WHERE region_id = $1 AND is_active = true ORDER BY name', [region_id])
      : await pool.query('SELECT * FROM tax_offices WHERE is_active = true ORDER BY name');
    res.json({ success: true, offices: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch tax offices' });
  }
});

router.get('/tax-offices/:regionId', async (req, res) => {
  try {
    const { regionId } = req.params;
    if (pool.isFallback) {
      const state = store.getState();
      const offices = state.tax_offices.filter(
        (o) => String(o.region_id) === String(regionId) && o.is_active !== false
      );
      return res.json({ success: true, offices });
    }

    const result = await pool.query(
      'SELECT * FROM tax_offices WHERE region_id = $1 AND is_active = true ORDER BY name',
      [regionId]
    );
    res.json({ success: true, offices: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch tax offices' });
  }
});

module.exports = router;