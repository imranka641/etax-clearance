const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');
const bcrypt = require('bcryptjs');
const router = express.Router();

// Middleware to check if user is regional admin
const requireRegionalAdmin = (req, res, next) => {
    if (req.user.role !== 'regional_admin' && !req.user.is_super_admin) {
        return res.status(403).json({ error: 'Access denied. Regional admin role required.' });
    }
    next();
};

// ========== DASHBOARD STATS - MAIN ENDPOINT ==========
router.get('/stats', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        
        console.log('Fetching regional stats for user:', req.user.user_id, 'region_id:', regionId);

        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Get total towns in region
        const totalTownsResult = await pool.query(
            'SELECT COUNT(*) as count FROM towns WHERE region_id = $1',
            [regionId]
        );

        // Get active towns (towns with assigned admin)
        const activeTownsResult = await pool.query(
            `SELECT COUNT(DISTINCT t.id) as count 
             FROM towns t
             JOIN users u ON u.town_id = t.id AND u.role = 'town_admin'
             WHERE t.region_id = $1`,
            [regionId]
        );

        // Get total town admins
        const townAdminsResult = await pool.query(
            'SELECT COUNT(*) as count FROM users WHERE role = $1 AND region_id = $2',
            ['town_admin', regionId]
        );

        // Get total taxpayers
        const taxpayersResult = await pool.query(
            'SELECT COUNT(*) as count FROM users WHERE role = $1 AND region_id = $2',
            ['taxpayer', regionId]
        );

        // Get total collected
        const collectedResult = await pool.query(
            `SELECT COALESCE(SUM(paid_amount), 0) as total 
             FROM tax_payments 
             WHERE region_id = $1 
             AND payment_status = 'completed'`,
            [regionId]
        );

        // Get pending escalations
        const escalationsResult = await pool.query(
            `SELECT COUNT(*) as count 
             FROM tax_payments 
             WHERE region_id = $1 
             AND payment_status = 'under_review'`,
            [regionId]
        );

        const totalTowns = parseInt(totalTownsResult.rows[0]?.count || 0);
        const activeTowns = parseInt(activeTownsResult.rows[0]?.count || 0);
        const totalTownAdmins = parseInt(townAdminsResult.rows[0]?.count || 0);
        const totalTaxpayers = parseInt(taxpayersResult.rows[0]?.count || 0);
        const totalCollected = parseFloat(collectedResult.rows[0]?.total || 0);
        const pendingEscalations = parseInt(escalationsResult.rows[0]?.count || 0);
        
        // Calculate target (example: 5M ETB per town)
        const monthlyTarget = totalTowns * 5000000;
        const complianceRate = totalTaxpayers > 0 ? 85 : 0;

        res.json({
            totalTowns,
            activeTowns,
            totalTownAdmins,
            totalTaxpayers,
            totalCollected,
            monthlyTarget,
            complianceRate,
            pendingEscalations
        });

    } catch (error) {
        console.error('Get regional stats error:', error);
        res.status(500).json({ error: 'Failed to fetch regional statistics: ' + error.message });
    }
});

// ========== REGION INFO ==========
router.get('/region-info', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const region = await pool.query(
            'SELECT id, name, name_am, name_om, name_so, code, capital FROM regions WHERE id = $1',
            [regionId]
        );
        
        res.json({ region: region.rows[0] || null });
    } catch (error) {
        console.error('Get region info error:', error);
        res.status(500).json({ error: 'Failed to fetch region info: ' + error.message });
    }
});

// ========== REGION DETAILS ==========
router.get('/region-details', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const region = await pool.query(
            'SELECT id, name, name_am, name_om, name_so, code, capital FROM regions WHERE id = $1',
            [regionId]
        );

        res.json({ region: region.rows[0] || null });
    } catch (error) {
        console.error('Get region details error:', error);
        res.status(500).json({ error: 'Failed to fetch region details: ' + error.message });
    }
});

// ========== TOWNS LIST - SPECIFIC ROUTE (MUST COME BEFORE /towns/:id) ==========
router.get('/towns/list', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const towns = await pool.query(
            `SELECT 
                t.id,
                t.name,
                t.name_am,
                t.name_om,
                t.name_so,
                t.code,
                t.woreda,
                t.zone,
                t.population,
                t.is_active,
                t.created_at,
                (SELECT full_name FROM users WHERE role = 'town_admin' AND town_id = t.id LIMIT 1) as admin_name,
                (SELECT id FROM users WHERE role = 'town_admin' AND town_id = t.id LIMIT 1) as admin_id,
                COALESCE((
                    SELECT tax_target FROM users WHERE role = 'town_admin' AND town_id = t.id LIMIT 1
                ), 0) as target,
                COALESCE((
                    SELECT SUM(paid_amount) FROM tax_payments 
                    WHERE town_id = t.id AND payment_status = 'completed'
                ), 0) as collected,
                CASE 
                    WHEN EXISTS(SELECT 1 FROM users WHERE role = 'town_admin' AND town_id = t.id) THEN true
                    ELSE false
                END as has_admin
             FROM towns t
             WHERE t.region_id = $1
             ORDER BY t.name`,
            [regionId]
        );
        
        // Calculate percentages
        const townsWithData = towns.rows.map(town => {
            const target = parseFloat(town.target || 0);
            const collected = parseFloat(town.collected || 0);
            const percentage = target > 0 ? (collected / target) * 100 : 0;
            return {
                ...town,
                percentage: Math.round(percentage * 100) / 100
            };
        });
        
        res.json({ towns: townsWithData });

    } catch (error) {
        console.error('Get towns list error:', error);
        res.status(500).json({ error: 'Failed to fetch towns: ' + error.message });
    }
});

// ========== TOWNS MANAGEMENT - MAIN ROUTE ==========
router.get('/towns', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const towns = await pool.query(
            `SELECT 
                t.id,
                t.name,
                t.name_am,
                t.name_om,
                t.name_so,
                t.code,
                t.woreda,
                t.zone,
                t.population,
                t.is_active,
                t.created_at,
                (SELECT full_name FROM users WHERE role = 'town_admin' AND town_id = t.id LIMIT 1) as admin_name,
                (SELECT id FROM users WHERE role = 'town_admin' AND town_id = t.id LIMIT 1) as admin_id,
                COALESCE((
                    SELECT tax_target FROM users WHERE role = 'town_admin' AND town_id = t.id LIMIT 1
                ), 0) as target,
                COALESCE((
                    SELECT SUM(paid_amount) FROM tax_payments 
                    WHERE town_id = t.id AND payment_status = 'completed'
                ), 0) as collected,
                CASE 
                    WHEN EXISTS(SELECT 1 FROM users WHERE role = 'town_admin' AND town_id = t.id) THEN true
                    ELSE false
                END as has_admin
             FROM towns t
             WHERE t.region_id = $1
             ORDER BY t.name`,
            [regionId]
        );
        
        const townsWithData = towns.rows.map(town => {
            const target = parseFloat(town.target || 0);
            const collected = parseFloat(town.collected || 0);
            const percentage = target > 0 ? (collected / target) * 100 : 0;
            return {
                ...town,
                percentage: Math.round(percentage * 100) / 100
            };
        });
        
        res.json({ towns: townsWithData });

    } catch (error) {
        console.error('Get towns error:', error);
        res.status(500).json({ error: 'Failed to fetch towns: ' + error.message });
    }
});

// ========== CREATE NEW TOWN ==========
router.post('/towns', auth, requireRegionalAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { name, name_am, name_om, name_so, code, woreda, zone, population, is_active, target_amount, notes } = req.body;
        const regionId = req.user.region_id;
        
        if (!regionId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Check if town code already exists
        const codeCheck = await client.query(
            'SELECT id FROM towns WHERE code = $1',
            [code]
        );

        if (codeCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Town code already exists' });
        }

        // Create new town
        const newTown = await client.query(
            `INSERT INTO towns 
             (region_id, name, name_am, name_om, name_so, code, woreda, zone, population, is_active, notes) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10, true), $11) 
             RETURNING *`,
            [regionId, name, name_am, name_om, name_so, code, woreda, zone, population, is_active, notes]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true,
            message: 'Town created successfully',
            town: newTown.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Create town error:', error);
        res.status(500).json({ error: 'Failed to create town: ' + error.message });
    } finally {
        client.release();
    }
});

// ========== UPDATE TOWN ==========
router.put('/towns/:id', auth, requireRegionalAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { id } = req.params;
        const { name, name_am, name_om, name_so, code, woreda, zone, population, is_active, notes } = req.body;
        const regionId = req.user.region_id;
        
        const townId = parseInt(id);
        if (isNaN(townId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid town ID format' });
        }
        
        if (!regionId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Verify town belongs to region
        const townCheck = await client.query(
            'SELECT id FROM towns WHERE id = $1 AND region_id = $2',
            [townId, regionId]
        );

        if (townCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Town not found in your region' });
        }

        // Update town
        const updatedTown = await client.query(
            `UPDATE towns 
             SET name = COALESCE($1, name),
                 name_am = COALESCE($2, name_am),
                 name_om = COALESCE($3, name_om),
                 name_so = COALESCE($4, name_so),
                 code = COALESCE($5, code),
                 woreda = COALESCE($6, woreda),
                 zone = COALESCE($7, zone),
                 population = COALESCE($8, population),
                 notes = COALESCE($9, notes),
                 is_active = COALESCE($10, is_active)
             WHERE id = $11
             RETURNING *`,
            [name, name_am, name_om, name_so, code, woreda, zone, population, notes, is_active, townId]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true,
            message: 'Town updated successfully',
            town: updatedTown.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Update town error:', error);
        res.status(500).json({ error: 'Failed to update town: ' + error.message });
    } finally {
        client.release();
    }
});

// ========== DELETE TOWN ==========
router.delete('/towns/:id', auth, requireRegionalAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { id } = req.params;
        const regionId = req.user.region_id;
        
        const townId = parseInt(id);
        if (isNaN(townId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid town ID format' });
        }
        
        if (!regionId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Check if town has admin assigned
        const adminCheck = await client.query(
            'SELECT id FROM users WHERE role = $1 AND town_id = $2',
            ['town_admin', townId]
        );

        if (adminCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Cannot delete town that has an assigned admin. Please reassign or deactivate the admin first.' });
        }

        // Delete town
        const result = await client.query(
            'DELETE FROM towns WHERE id = $1 AND region_id = $2 RETURNING id',
            [townId, regionId]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Town not found in your region' });
        }

        await client.query('COMMIT');

        res.json({ 
            success: true,
            message: 'Town deleted successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Delete town error:', error);
        res.status(500).json({ error: 'Failed to delete town: ' + error.message });
    } finally {
        client.release();
    }
});

// ========== GET SINGLE TOWN ==========
router.get('/towns/:id', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const regionId = req.user.region_id;
        
        const townId = parseInt(id);
        if (isNaN(townId)) {
            return res.status(400).json({ error: 'Invalid town ID format' });
        }
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const town = await pool.query(
            `SELECT 
                t.*,
                (SELECT full_name FROM users WHERE role = 'town_admin' AND town_id = t.id) as admin_name,
                (SELECT email FROM users WHERE role = 'town_admin' AND town_id = t.id) as admin_email,
                (SELECT tax_target FROM users WHERE role = 'town_admin' AND town_id = t.id) as admin_target
             FROM towns t
             WHERE t.id = $1 AND t.region_id = $2`,
            [townId, regionId]
        );

        if (town.rows.length === 0) {
            return res.status(404).json({ error: 'Town not found' });
        }

        res.json({ town: town.rows[0] });

    } catch (error) {
        console.error('Get town details error:', error);
        res.status(500).json({ error: 'Failed to fetch town details: ' + error.message });
    }
});

// ========== TOWN ADMINS MANAGEMENT ==========
router.get('/town-admins', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const admins = await pool.query(
            `SELECT 
                u.id,
                u.full_name,
                u.email,
                u.phone,
                COALESCE(u.tax_target, 0) as tax_target,
                COALESCE(u.is_active, true) as is_active,
                u.created_at,
                t.name as town_name,
                COALESCE((
                    SELECT SUM(paid_amount) FROM tax_payments 
                    WHERE reviewed_by = u.id 
                    AND payment_status = 'completed'
                ), 0) as monthly_collection,
                COALESCE((
                    SELECT COUNT(*) FROM tax_payments 
                    WHERE reviewed_by = u.id AND staff_decision = 'approved'
                ), 0) as approved_count
             FROM users u
             LEFT JOIN towns t ON u.town_id = t.id
             WHERE u.role = 'town_admin' AND u.region_id = $1
             ORDER BY u.created_at DESC`,
            [regionId]
        );
        
        // Calculate performance percentage
        const adminsWithPerformance = admins.rows.map(admin => {
            const target = parseFloat(admin.tax_target || 0);
            const collected = parseFloat(admin.monthly_collection || 0);
            const performance = target > 0 ? (collected / target) * 100 : 0;
            return {
                ...admin,
                performance: Math.min(100, Math.round(performance * 100) / 100)
            };
        });
        
        res.json({ admins: adminsWithPerformance });

    } catch (error) {
        console.error('Get town admins error:', error);
        res.status(500).json({ error: 'Failed to fetch town admins: ' + error.message });
    }
});

// Create town admin
router.post('/town-admins', auth, requireRegionalAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { full_name, email, password, phone, town_id, tax_target } = req.body;
        const regionId = req.user.region_id;
        
        if (!regionId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const townId = parseInt(town_id);
        if (isNaN(townId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid town ID format' });
        }

        // Verify town belongs to admin's region
        const townCheck = await client.query(
            'SELECT id FROM towns WHERE id = $1 AND region_id = $2',
            [townId, regionId]
        );

        if (townCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(403).json({ error: 'Town does not belong to your region' });
        }

        // Check if email already exists
        const emailCheck = await client.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (emailCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Email already exists' });
        }

        // Hash password
        const saltRounds = 10;
        const password_hash = await bcrypt.hash(password, saltRounds);

        // Create town admin
        const newAdmin = await client.query(
            `INSERT INTO users 
             (full_name, email, password_hash, phone, role, region_id, town_id, assigned_by, tax_target, tax_target_period, is_active) 
             VALUES ($1, $2, $3, $4, 'town_admin', $5, $6, $7, $8, 'monthly', true) 
             RETURNING id, full_name, email, role, region_id, town_id`,
            [full_name, email, password_hash, phone, regionId, townId, req.user.user_id, tax_target]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true,
            message: 'Town admin created successfully',
            admin: newAdmin.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Create town admin error:', error);
        res.status(500).json({ error: 'Failed to create town admin: ' + error.message });
    } finally {
        client.release();
    }
});

// Toggle town admin status
router.put('/town-admins/:id/toggle-status', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { is_active } = req.body;
        const regionId = req.user.region_id;
        
        const adminId = parseInt(id);
        if (isNaN(adminId)) {
            return res.status(400).json({ error: 'Invalid admin ID format' });
        }
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Verify admin belongs to this region
        const adminCheck = await pool.query(
            'SELECT id FROM users WHERE id = $1 AND region_id = $2 AND role = $3',
            [adminId, regionId, 'town_admin']
        );
        
        if (adminCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Town admin not found in your region' });
        }
        
        await pool.query(
            'UPDATE users SET is_active = $1 WHERE id = $2',
            [is_active, adminId]
        );
        
        res.json({
            success: true,
            message: `Town admin ${is_active ? 'activated' : 'deactivated'} successfully`
        });

    } catch (error) {
        console.error('Toggle admin status error:', error);
        res.status(500).json({ error: 'Failed to update admin status: ' + error.message });
    }
});

// ========== PERFORMANCE REPORTS ==========
router.get('/performance', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const performance = await pool.query(
            `SELECT 
                to_char(date_trunc('month', payment_date), 'Mon YYYY') as month,
                COALESCE(SUM(paid_amount), 0) as collection
             FROM tax_payments
             WHERE region_id = $1
             AND payment_status = 'completed'
             AND payment_date >= CURRENT_DATE - INTERVAL '6 months'
             GROUP BY date_trunc('month', payment_date)
             ORDER BY date_trunc('month', payment_date)`,
            [regionId]
        );
        
        res.json({ performance: performance.rows });

    } catch (error) {
        console.error('Get performance error:', error);
        res.status(500).json({ error: 'Failed to fetch performance data: ' + error.message });
    }
});

// Get regional performance report
router.get('/performance-report', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        const { month, year } = req.query;
        const targetMonth = month || new Date().getMonth() + 1;
        const targetYear = year || new Date().getFullYear();
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Get monthly collection by town
        const monthlyData = await pool.query(
            `SELECT 
                t.name as town_name,
                COALESCE(SUM(tp.paid_amount), 0) as collected,
                COALESCE((
                    SELECT tax_target FROM users 
                    WHERE role = 'town_admin' AND town_id = t.id LIMIT 1
                ), 0) as target,
                COUNT(DISTINCT tp.id) as transactions,
                COUNT(DISTINCT tp.user_id) as taxpayers
             FROM towns t
             LEFT JOIN tax_payments tp ON tp.town_id = t.id 
                 AND tp.payment_status = 'completed'
                 AND EXTRACT(MONTH FROM tp.payment_date) = $1
                 AND EXTRACT(YEAR FROM tp.payment_date) = $2
             WHERE t.region_id = $3
             GROUP BY t.id, t.name
             ORDER BY collected DESC`,
            [targetMonth, targetYear, regionId]
        );
        
        // Calculate totals
        const totals = {
            total_collected: monthlyData.rows.reduce((sum, row) => sum + parseFloat(row.collected || 0), 0),
            total_target: monthlyData.rows.reduce((sum, row) => sum + parseFloat(row.target || 0), 0),
            total_transactions: monthlyData.rows.reduce((sum, row) => sum + parseInt(row.transactions || 0), 0),
            total_taxpayers: monthlyData.rows.reduce((sum, row) => sum + parseInt(row.taxpayers || 0), 0)
        };
        
        res.json({
            month: targetMonth,
            year: targetYear,
            totals,
            towns: monthlyData.rows
        });

    } catch (error) {
        console.error('Performance report error:', error);
        res.status(500).json({ error: 'Failed to generate performance report: ' + error.message });
    }
});

// ========== ESCALATIONS ==========
router.get('/escalations', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const regionId = req.user.region_id;
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        const escalations = await pool.query(
            `SELECT 
                e.*,
                t.name as town_name,
                u.full_name as reported_by
             FROM escalations e
             JOIN towns t ON e.town_id = t.id
             JOIN users u ON e.reported_by = u.id
             WHERE e.region_id = $1 AND e.status = 'pending'
             ORDER BY e.priority DESC, e.created_at ASC`,
            [regionId]
        );
        
        res.json({ escalations: escalations.rows });

    } catch (error) {
        console.error('Get escalations error:', error);
        res.status(500).json({ error: 'Failed to fetch escalations: ' + error.message });
    }
});
// ========== CREATE NEW TOWN - UPDATED VERSION ==========
router.post('/towns/create', auth, requireRegionalAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        // Log incoming request body for debugging
        console.log('Creating town with data:', req.body);
        
        const { 
            name, 
            name_am, 
            name_om, 
            name_so, 
            code, 
            woreda, 
            zone, 
            population, 
            is_active 
        } = req.body;
        
        const regionId = req.user.region_id;
        
        if (!regionId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Validate required fields
        if (!name || !code) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Town name and code are required fields' });
        }

        // Check if town code already exists
        const codeCheck = await client.query(
            'SELECT id FROM towns WHERE code = $1',
            [code]
        );

        if (codeCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Town code already exists. Please use a unique code.' });
        }

        // Check if town name already exists in this region
        const nameCheck = await client.query(
            'SELECT id FROM towns WHERE name = $1 AND region_id = $2',
            [name, regionId]
        );

        if (nameCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'A town with this name already exists in your region' });
        }

        // Create new town
        const newTown = await client.query(
            `INSERT INTO towns 
             (region_id, name, name_am, name_om, name_so, code, woreda, zone, population, is_active) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) 
             RETURNING *`,
            [regionId, name, name_am || null, name_om || null, name_so || null, code, woreda || null, zone || null, population || null, is_active !== false]
        );

        await client.query('COMMIT');

        console.log('Town created successfully:', newTown.rows[0]);

        res.json({ 
            success: true,
            message: 'Town created successfully',
            town: newTown.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Create town error details:', error);
        res.status(500).json({ error: 'Failed to create town: ' + error.message });
    } finally {
        client.release();
    }
});

// ========== UPDATE TOWN WITH /update ENDPOINT ==========
router.put('/towns/:id/update', auth, requireRegionalAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { id } = req.params;
        const { name, name_am, name_om, name_so, code, woreda, zone, population, is_active } = req.body;
        const regionId = req.user.region_id;
        
        const townId = parseInt(id);
        if (isNaN(townId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid town ID format' });
        }
        
        if (!regionId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Verify town belongs to region
        const townCheck = await client.query(
            'SELECT id FROM towns WHERE id = $1 AND region_id = $2',
            [townId, regionId]
        );

        if (townCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Town not found in your region' });
        }

        // Update town
        const updatedTown = await client.query(
            `UPDATE towns 
             SET name = COALESCE($1, name),
                 name_am = COALESCE($2, name_am),
                 name_om = COALESCE($3, name_om),
                 name_so = COALESCE($4, name_so),
                 code = COALESCE($5, code),
                 woreda = COALESCE($6, woreda),
                 zone = COALESCE($7, zone),
                 population = COALESCE($8, population),
                 is_active = COALESCE($9, is_active)
             WHERE id = $10
             RETURNING *`,
            [name, name_am, name_om, name_so, code, woreda, zone, population, is_active, townId]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true,
            message: 'Town updated successfully',
            town: updatedTown.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Update town error:', error);
        res.status(500).json({ error: 'Failed to update town: ' + error.message });
    } finally {
        client.release();
    }
});

// ========== DELETE TOWN WITH /delete ENDPOINT ==========
router.delete('/towns/:id/delete', auth, requireRegionalAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { id } = req.params;
        const regionId = req.user.region_id;
        
        const townId = parseInt(id);
        if (isNaN(townId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid town ID format' });
        }
        
        if (!regionId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Check if town has admin assigned
        const adminCheck = await client.query(
            'SELECT id FROM users WHERE role = $1 AND town_id = $2',
            ['town_admin', townId]
        );

        if (adminCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Cannot delete town that has an assigned admin. Please reassign or deactivate the admin first.' });
        }

        // Delete town
        const result = await client.query(
            'DELETE FROM towns WHERE id = $1 AND region_id = $2 RETURNING id',
            [townId, regionId]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Town not found in your region' });
        }

        await client.query('COMMIT');

        res.json({ 
            success: true,
            message: 'Town deleted successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Delete town error:', error);
        res.status(500).json({ error: 'Failed to delete town: ' + error.message });
    } finally {
        client.release();
    }
});
// ========== CREATE TOWN ADMIN ==========
router.post('/create-town-admin', auth, requireRegionalAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { full_name, email, password, phone, town_id, tax_target } = req.body;
        const regionId = req.user.region_id;
        
        if (!regionId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Validate town_id is a number
        const townId = parseInt(town_id);
        if (isNaN(townId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid town ID format' });
        }

        // Verify town belongs to admin's region
        const townCheck = await client.query(
            'SELECT id FROM towns WHERE id = $1 AND region_id = $2',
            [townId, regionId]
        );

        if (townCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(403).json({ error: 'Town does not belong to your region' });
        }

        // Check if email already exists
        const emailCheck = await client.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (emailCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Email already exists' });
        }

        // Hash password
        const saltRounds = 10;
        const password_hash = await bcrypt.hash(password, saltRounds);

        // Create town admin
        const newAdmin = await client.query(
            `INSERT INTO users 
             (full_name, email, password_hash, phone, role, region_id, town_id, assigned_by, tax_target, tax_target_period, is_active) 
             VALUES ($1, $2, $3, $4, 'town_admin', $5, $6, $7, $8, 'monthly', true) 
             RETURNING id, full_name, email, role, region_id, town_id`,
            [full_name, email, password_hash, phone, regionId, townId, req.user.user_id, tax_target]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true,
            message: 'Town admin created successfully',
            admin: newAdmin.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Create town admin error:', error);
        res.status(500).json({ error: 'Failed to create town admin: ' + error.message });
    } finally {
        client.release();
    }
});
// ========== TOGGLE TOWN ADMIN STATUS - SUPPORT BOTH ROUTES ==========
// Plural version (the one that exists)
router.put('/town-admins/:id/toggle-status', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { is_active } = req.body;
        const regionId = req.user.region_id;
        
        const adminId = parseInt(id);
        if (isNaN(adminId)) {
            return res.status(400).json({ error: 'Invalid admin ID format' });
        }
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Verify admin belongs to this region
        const adminCheck = await pool.query(
            'SELECT id FROM users WHERE id = $1 AND region_id = $2 AND role = $3',
            [adminId, regionId, 'town_admin']
        );
        
        if (adminCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Town admin not found in your region' });
        }
        
        await pool.query(
            'UPDATE users SET is_active = $1 WHERE id = $2',
            [is_active, adminId]
        );
        
        res.json({
            success: true,
            message: `Town admin ${is_active ? 'activated' : 'deactivated'} successfully`
        });

    } catch (error) {
        console.error('Toggle admin status error:', error);
        res.status(500).json({ error: 'Failed to update admin status: ' + error.message });
    }
});

// Singular version (for frontend compatibility)
router.put('/town-admin/:id/toggle-status', auth, requireRegionalAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { is_active } = req.body;
        const regionId = req.user.region_id;
        
        const adminId = parseInt(id);
        if (isNaN(adminId)) {
            return res.status(400).json({ error: 'Invalid admin ID format' });
        }
        
        if (!regionId) {
            return res.status(400).json({ error: 'Regional admin has no region assigned' });
        }

        // Verify admin belongs to this region
        const adminCheck = await pool.query(
            'SELECT id FROM users WHERE id = $1 AND region_id = $2 AND role = $3',
            [adminId, regionId, 'town_admin']
        );
        
        if (adminCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Town admin not found in your region' });
        }
        
        await pool.query(
            'UPDATE users SET is_active = $1 WHERE id = $2',
            [is_active, adminId]
        );
        
        res.json({
            success: true,
            message: `Town admin ${is_active ? 'activated' : 'deactivated'} successfully`
        });

    } catch (error) {
        console.error('Toggle admin status error:', error);
        res.status(500).json({ error: 'Failed to update admin status: ' + error.message });
    }
});

module.exports = router;