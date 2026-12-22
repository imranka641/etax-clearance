const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');
const router = express.Router();

// Middleware to check if user is town admin
const requireTownAdmin = (req, res, next) => {
    if (req.user.role !== 'town_admin' && !req.user.is_super_admin) {
        return res.status(403).json({ error: 'Town admin access required' });
    }
    next();
};

// Middleware to check staff permissions
const checkPermission = (resource, action) => {
    return async (req, res, next) => {
        try {
            const userRole = await pool.query(
                `SELECT tsr.permissions 
                 FROM users u
                 JOIN town_staff_roles tsr ON u.town_role_id = tsr.id
                 WHERE u.id = $1`,
                [req.user.user_id]
            );

            if (userRole.rows.length === 0) {
                return res.status(403).json({ error: 'No role assigned' });
            }

            const permissions = userRole.rows[0].permissions;
            
            if (permissions[resource] && permissions[resource][action]) {
                next();
            } else {
                return res.status(403).json({ 
                    error: `You don't have permission to ${action} ${resource}` 
                });
            }
        } catch (error) {
            console.error('Permission check error:', error);
            res.status(500).json({ error: 'Permission check failed' });
        }
    };
};

// ============ STAFF MANAGEMENT (Town Admin only) ============

// Get all staff roles
router.get('/roles', auth, requireTownAdmin, async (req, res) => {
    try {
        const roles = await pool.query(
            'SELECT * FROM town_staff_roles WHERE is_active = true ORDER BY role_name'
        );
        res.json({ roles: roles.rows });
    } catch (error) {
        console.error('Get roles error:', error);
        res.status(500).json({ error: 'Failed to fetch roles' });
    }
});

// Get all staff members in town
router.get('/staff-members', auth, requireTownAdmin, async (req, res) => {
    try {
        const staff = await pool.query(
            `SELECT 
                u.id,
                u.full_name,
                u.email,
                u.phone,
                tsr.role_name,
                tsr.role_code,
                tsa.assigned_at,
                tsa.is_active,
                assigner.full_name as assigned_by_name
             FROM users u
             JOIN town_staff_assignments tsa ON u.id = tsa.user_id
             JOIN town_staff_roles tsr ON tsa.role_id = tsr.id
             LEFT JOIN users assigner ON tsa.assigned_by = assigner.id
             WHERE tsa.town_id = $1 AND tsa.is_active = true
             ORDER BY tsa.assigned_at DESC`,
            [req.user.town_id]
        );
        
        res.json({ staff: staff.rows });
    } catch (error) {
        console.error('Get staff members error:', error);
        res.status(500).json({ error: 'Failed to fetch staff members' });
    }
});

// Assign role to staff member
router.post('/assign-role', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { user_id, role_id, notes } = req.body;
        
        // Check if user exists and is not already assigned
        const existing = await client.query(
            `SELECT id FROM town_staff_assignments 
             WHERE user_id = $1 AND town_id = $2 AND is_active = true`,
            [user_id, req.user.town_id]
        );
        
        if (existing.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'User already has an active role' });
        }
        
        // Assign role
        await client.query(
            `INSERT INTO town_staff_assignments 
             (user_id, town_id, role_id, assigned_by, notes)
             VALUES ($1, $2, $3, $4, $5)`,
            [user_id, req.user.town_id, role_id, req.user.user_id, notes]
        );
        
        // Update users table
        await client.query(
            `UPDATE users 
             SET town_role_id = $1, role_assigned_at = CURRENT_TIMESTAMP, role_assigned_by = $2
             WHERE id = $3`,
            [role_id, req.user.user_id, user_id]
        );
        
        // Log activity
        await client.query(
            `INSERT INTO staff_activity_log 
             (user_id, action, resource_type, resource_id, details)
             VALUES ($1, $2, $3, $4, $5)`,
            [req.user.user_id, 'ASSIGNED_ROLE', 'staff', user_id, 
             JSON.stringify({ role_id, assigned_by: req.user.user_id })]
        );
        
        await client.query('COMMIT');
        
        res.json({ success: true, message: 'Role assigned successfully' });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Assign role error:', error);
        res.status(500).json({ error: 'Failed to assign role' });
    } finally {
        client.release();
    }
});

// Remove staff role
router.delete('/remove-role/:userId', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { userId } = req.params;
        
        await client.query(
            `UPDATE town_staff_assignments 
             SET is_active = false 
             WHERE user_id = $1 AND town_id = $2`,
            [userId, req.user.town_id]
        );
        
        await client.query(
            `UPDATE users SET town_role_id = NULL WHERE id = $1`,
            [userId]
        );
        
        await client.query('COMMIT');
        
        res.json({ success: true, message: 'Role removed successfully' });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Remove role error:', error);
        res.status(500).json({ error: 'Failed to remove role' });
    } finally {
        client.release();
    }
});

// ============ PERMISSION-BASED ACCESS FOR STAFF ============

// Get pending registrations (only for Registration Officer)
router.get('/pending-registrations', auth, checkPermission('taxpayers', 'verify'), async (req, res) => {
    try {
        const registrations = await pool.query(
            `SELECT 
                tp.*,
                u.full_name,
                u.email,
                u.phone,
                u.business_name,
                u.tin
             FROM taxpayer_profiles tp
             JOIN users u ON tp.user_id = u.id
             WHERE tp.verification_status = 'pending' 
             AND u.town_id = $1
             ORDER BY tp.created_at ASC`,
            [req.user.town_id]
        );
        
        res.json({ registrations: registrations.rows });
    } catch (error) {
        console.error('Get pending registrations error:', error);
        res.status(500).json({ error: 'Failed to fetch registrations' });
    }
});

// Get pending receipts (only for Tax Collector)
router.get('/pending-receipts-staff', auth, checkPermission('receipts', 'view'), async (req, res) => {
    try {
        const receipts = await pool.query(
            `SELECT 
                tp.id,
                tp.declared_amount as amount,
                tp.payment_status,
                tp.created_at,
                tp.receipt_file_path,
                u.full_name as taxpayer_name,
                u.tin,
                tt.name as tax_type_name
             FROM tax_payments tp
             JOIN users u ON tp.user_id = u.id
             LEFT JOIN tax_types tt ON tp.tax_type_id = tt.id
             WHERE tp.town_id = $1 
             AND tp.payment_status = 'under_review'
             ORDER BY tp.created_at ASC`,
            [req.user.town_id]
        );
        
        res.json({ receipts: receipts.rows });
    } catch (error) {
        console.error('Get pending receipts error:', error);
        res.status(500).json({ error: 'Failed to fetch receipts' });
    }
});

// Approve receipt (only for Tax Collector)
router.post('/approve-receipt/:id', auth, checkPermission('receipts', 'approve'), async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { id } = req.params;
        const { staff_notes } = req.body;
        
        // Update payment
        await client.query(
            `UPDATE tax_payments 
             SET payment_status = 'completed',
                 reviewed_by = $1,
                 reviewed_at = CURRENT_TIMESTAMP,
                 staff_decision = 'approved',
                 staff_notes = $2
             WHERE id = $3`,
            [req.user.user_id, staff_notes, id]
        );
        
        // Log activity
        await client.query(
            `INSERT INTO staff_activity_log 
             (user_id, action, resource_type, resource_id, details)
             VALUES ($1, $2, $3, $4, $5)`,
            [req.user.user_id, 'APPROVED_RECEIPT', 'tax_payment', id, 
             JSON.stringify({ notes: staff_notes })]
        );
        
        await client.query('COMMIT');
        
        res.json({ success: true, message: 'Receipt approved successfully' });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Approve receipt error:', error);
        res.status(500).json({ error: 'Failed to approve receipt' });
    } finally {
        client.release();
    }
});

// Get pending TCC applications (only for TCC Officer)
router.get('/pending-tcc-staff', auth, checkPermission('tcc', 'view'), async (req, res) => {
    try {
        const applications = await pool.query(
            `SELECT 
                ta.id,
                ta.application_number,
                ta.purpose,
                ta.submitted_at,
                u.full_name as taxpayer_name,
                u.business_name,
                u.tin,
                tp.last_year_tax_paid,
                tr.outstanding_balance
             FROM tcc_applications ta
             JOIN users u ON ta.user_id = u.id
             LEFT JOIN taxpayer_profiles tp ON u.id = tp.user_id
             LEFT JOIN taxpayer_records tr ON u.tin = tr.tin
             WHERE ta.town_id = $1 
             AND ta.status = 'pending'
             ORDER BY ta.submitted_at ASC`,
            [req.user.town_id]
        );
        
        res.json({ applications: applications.rows });
    } catch (error) {
        console.error('Get pending TCC error:', error);
        res.status(500).json({ error: 'Failed to fetch TCC applications' });
    }
});

// Approve TCC (only for TCC Officer)
router.post('/approve-tcc/:id', auth, checkPermission('tcc', 'approve'), async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { id } = req.params;
        const { notes } = req.body;
        
        // Update TCC application
        await client.query(
            `UPDATE tcc_applications 
             SET status = 'approved',
                 reviewed_by = $1,
                 reviewed_at = CURRENT_TIMESTAMP
             WHERE id = $2`,
            [req.user.user_id, id]
        );
        
        // Generate certificate
        const certNumber = `TCC-${new Date().getFullYear()}-${String(id).padStart(6, '0')}`;
        
        await client.query(
            `INSERT INTO issued_certificates 
             (application_id, tcc_number, issue_date, expiry_date, issued_by)
             VALUES ($1, $2, CURRENT_DATE, CURRENT_DATE + INTERVAL '1 year', $3)`,
            [id, certNumber, req.user.user_id]
        );
        
        // Log activity
        await client.query(
            `INSERT INTO staff_activity_log 
             (user_id, action, resource_type, resource_id, details)
             VALUES ($1, $2, $3, $4, $5)`,
            [req.user.user_id, 'APPROVED_TCC', 'tcc_application', id, 
             JSON.stringify({ certificate: certNumber, notes })]
        );
        
        await client.query('COMMIT');
        
        res.json({ success: true, message: 'TCC approved successfully', certificate: certNumber });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Approve TCC error:', error);
        res.status(500).json({ error: 'Failed to approve TCC' });
    } finally {
        client.release();
    }
});

// Generate reports (only for Reporting Officer)
router.get('/generate-report', auth, checkPermission('reports', 'generate'), async (req, res) => {
    try {
        const { type, start_date, end_date } = req.query;
        
        let reportData = {};
        
        if (type === 'collection') {
            const collection = await pool.query(
                `SELECT 
                    DATE(payment_date) as date,
                    SUM(paid_amount) as total,
                    COUNT(*) as transaction_count
                 FROM tax_payments
                 WHERE payment_status = 'completed'
                 AND payment_date BETWEEN $1 AND $2
                 GROUP BY DATE(payment_date)
                 ORDER BY date DESC`,
                [start_date, end_date]
            );
            reportData = { collection: collection.rows };
        }
        
        // Log report generation
        await pool.query(
            `INSERT INTO staff_activity_log 
             (user_id, action, resource_type, details)
             VALUES ($1, $2, $3, $4)`,
            [req.user.user_id, 'GENERATED_REPORT', 'reports', 
             JSON.stringify({ type, start_date, end_date })]
        );
        
        res.json({ success: true, report: reportData });
        
    } catch (error) {
        console.error('Generate report error:', error);
        res.status(500).json({ error: 'Failed to generate report' });
    }
});

// Get my permissions (for staff to see what they can do)
router.get('/my-permissions', auth, async (req, res) => {
    try {
        const permissions = await pool.query(
            `SELECT tsr.role_name, tsr.role_code, tsr.permissions
             FROM users u
             JOIN town_staff_roles tsr ON u.town_role_id = tsr.id
             WHERE u.id = $1`,
            [req.user.user_id]
        );
        
        res.json({ permissions: permissions.rows[0] || null });
    } catch (error) {
        console.error('Get permissions error:', error);
        res.status(500).json({ error: 'Failed to fetch permissions' });
    }
});

module.exports = router;