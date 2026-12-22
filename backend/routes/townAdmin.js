const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');
const router = express.Router();

// Middleware to check if user is town admin
const requireTownAdmin = (req, res, next) => {
    if (req.user.role !== 'town_admin' && !req.user.is_super_admin) {
        return res.status(403).json({ error: 'Access denied. Town admin role required.' });
    }
    next();
};

// ============ TCC REVIEW ENDPOINTS ============

// Get all TCC applications for town admin
router.get('/tcc-applications', auth, requireTownAdmin, async (req, res) => {
    try {
        const applications = await pool.query(
            `SELECT 
                ta.id,
                ta.application_number,
                ta.purpose,
                ta.notes,
                ta.status,
                ta.submitted_at,
                ta.reviewed_at,
                ta.rejection_reason,
                u.full_name as taxpayer_name,
                u.business_name,
                u.tin,
                u.email,
                u.phone,
                tc.category_code,
                COALESCE((
                    SELECT SUM(paid_amount) FROM tax_payments 
                    WHERE user_id = u.id 
                    AND payment_status = 'completed'
                    AND payment_date >= CURRENT_DATE - INTERVAL '1 year'
                ), 0) as total_paid,
                COALESCE((
                    SELECT COUNT(*) FROM tax_payments 
                    WHERE user_id = u.id 
                    AND payment_status = 'completed'
                ), 0) as payment_count
             FROM tcc_applications ta
             JOIN users u ON ta.user_id = u.id
             LEFT JOIN taxpayer_profiles tp ON u.id = tp.user_id
             LEFT JOIN tax_categories tc ON tp.category_id = tc.id
             WHERE ta.town_id = $1
             ORDER BY 
                CASE ta.status 
                    WHEN 'pending' THEN 1 
                    WHEN 'approved' THEN 2 
                    ELSE 3 
                END,
                ta.submitted_at DESC`,
            [req.user.town_id]
        );

        res.json({ applications: applications.rows });

    } catch (error) {
        console.error('Get TCC applications error:', error);
        res.status(500).json({ error: 'Failed to fetch TCC applications' });
    }
});

// Get single TCC application for review
// Get single TCC application for review - FIXED (removed business_type)
router.get('/tcc-applications/:id', auth, requireTownAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        
        // Validate ID is a number
        const appId = parseInt(id);
        if (isNaN(appId)) {
            return res.status(400).json({ error: 'Invalid application ID format' });
        }

        const application = await pool.query(
            `SELECT 
                ta.*,
                u.full_name as taxpayer_name,
                u.business_name,
                u.tin,
                u.email,
                u.phone,
                u.town_id,
                t.name as town_name,
                tc.category_code,
                tc.category_name,
                (
                    SELECT json_agg(
                        json_build_object(
                            'id', tp.id,
                            'date', tp.payment_date,
                            'amount', tp.paid_amount,
                            'status', tp.payment_status
                        )
                    ) FROM tax_payments tp
                    WHERE tp.user_id = u.id 
                    AND tp.payment_status = 'completed'
                    ORDER BY tp.payment_date DESC
                    LIMIT 10
                ) as payment_history
             FROM tcc_applications ta
             JOIN users u ON ta.user_id = u.id
             JOIN towns t ON u.town_id = t.id
             LEFT JOIN taxpayer_profiles tp ON u.id = tp.user_id
             LEFT JOIN tax_categories tc ON tp.category_id = tc.id
             WHERE ta.id = $1 AND ta.town_id = $2`,
            [appId, req.user.town_id]
        );

        if (application.rows.length === 0) {
            return res.status(404).json({ error: 'Application not found' });
        }

        res.json({ application: application.rows[0] });

    } catch (error) {
        console.error('Get TCC application details error:', error);
        res.status(500).json({ error: 'Failed to fetch application details' });
    }
});

// Approve TCC application
// Approve TCC application - UPDATED to include all registration data
// Approve TCC application - FIXED (removed business_type)
// Approve TCC application - FIXED (removed certificate_data column)
router.post('/tcc-applications/:id/approve', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        const { id } = req.params;
        const { notes } = req.body;

        console.log(`✅ Approving TCC application ${id} for town ${req.user.town_id}`);

        // Validate ID
        const appId = parseInt(id);
        if (isNaN(appId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid application ID format' });
        }

        // Get application with COMPLETE taxpayer information
        const appCheck = await client.query(
            `SELECT 
                ta.*,
                u.id as user_id,
                u.full_name as taxpayer_name,
                u.business_name,
                u.tin,
                u.email,
                u.phone,
                u.last_year_tax_amount,
                u.fayda_number,
                u.national_id_number,
                r.id as region_id,
                r.name as region_name,
                t.id as town_id,
                t.name as town_name
             FROM tcc_applications ta
             JOIN users u ON ta.user_id = u.id
             LEFT JOIN towns t ON u.town_id = t.id
             LEFT JOIN regions r ON t.region_id = r.id
             WHERE ta.id = $1 AND ta.town_id = $2`,
            [appId, req.user.town_id]
        );

        if (appCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Application not found or not assigned to your town' });
        }

        const application = appCheck.rows[0];
        
        console.log('Taxpayer data:', {
            name: application.taxpayer_name,
            tin: application.tin,
            fayda_number: application.fayda_number,
            national_id_number: application.national_id_number,
            email: application.email,
            phone: application.phone,
            business_name: application.business_name,
            region: application.region_name,
            town: application.town_name
        });

        // Check if already approved
        if (application.status === 'approved') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Application already approved' });
        }

        // Update application status
        await client.query(
            `UPDATE tcc_applications 
             SET status = 'approved',
                 reviewed_by = $1,
                 reviewed_at = CURRENT_TIMESTAMP,
                 rejection_reason = NULL
             WHERE id = $2`,
            [req.user.user_id, appId]
        );

        // Check if certificate already exists
        const existingCert = await client.query(
            'SELECT id FROM issued_certificates WHERE application_id = $1',
            [appId]
        );

        let certificate = null;

        if (existingCert.rows.length === 0) {
            // Generate certificate number
            const certNumber = `TCC-${new Date().getFullYear()}-${String(appId).padStart(6, '0')}`;
            const issueDate = new Date();
            const expiryDate = new Date();
            expiryDate.setFullYear(expiryDate.getFullYear() + 1);
            
            // Create certificate record WITHOUT certificate_data column
            const certResult = await client.query(
                `INSERT INTO issued_certificates 
                 (application_id, tcc_number, issue_date, expiry_date, issued_by)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING *`,
                [appId, certNumber, issueDate, expiryDate, req.user.user_id]
            );

            certificate = certResult.rows[0];
            console.log(`✅ Certificate created: ${certNumber}`);
        } else {
            certificate = existingCert.rows[0];
            console.log(`✅ Certificate already exists`);
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'TCC application approved successfully',
            certificate: {
                id: certificate.id,
                tcc_number: certificate.tcc_number,
                issue_date: certificate.issue_date,
                expiry_date: certificate.expiry_date
            }
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Approve TCC error:', error);
        res.status(500).json({ error: 'Failed to approve TCC application: ' + error.message });
    } finally {
        client.release();
    }
});

// Reject TCC application
router.post('/tcc-applications/:id/reject', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        const { id } = req.params;
        const { reason } = req.body;

        console.log(`❌ Rejecting TCC application ${id} for town ${req.user.town_id}`);

        if (!reason || reason.trim() === '') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Rejection reason is required' });
        }

        // Check if application exists and belongs to admin's town
        const appCheck = await client.query(
            `SELECT ta.*, u.business_name 
             FROM tcc_applications ta
             JOIN users u ON ta.user_id = u.id
             WHERE ta.id = $1 AND ta.town_id = $2`,
            [id, req.user.town_id]
        );

        if (appCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Application not found' });
        }

        // Update application status
        await client.query(
            `UPDATE tcc_applications 
             SET status = 'rejected',
                 reviewed_by = $1,
                 reviewed_at = CURRENT_TIMESTAMP,
                 rejection_reason = $2
             WHERE id = $3`,
            [req.user.user_id, reason, id]
        );

        // Log the action
        await client.query(
            'INSERT INTO system_audit_log (user_id, action, resource_type, resource_id) VALUES ($1, $2, $3, $4)',
            [req.user.user_id, `Rejected TCC application for ${appCheck.rows[0].business_name}`, 'tcc_application', id]
        );

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'TCC application rejected successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Reject TCC error:', error);
        res.status(500).json({ error: 'Failed to reject TCC application: ' + error.message });
    } finally {
        client.release();
    }
});

// Get TCC statistics for town admin dashboard
router.get('/tcc-statistics', auth, requireTownAdmin, async (req, res) => {
    try {
        const stats = await pool.query(
            `SELECT 
                COUNT(*) as total_applications,
                COUNT(*) FILTER (WHERE status = 'pending') as pending_applications,
                COUNT(*) FILTER (WHERE status = 'approved') as approved_applications,
                COUNT(*) FILTER (WHERE status = 'rejected') as rejected_applications,
                COUNT(*) FILTER (WHERE submitted_at >= CURRENT_DATE - INTERVAL '7 days') as last_7_days
             FROM tcc_applications
             WHERE town_id = $1`,
            [req.user.town_id]
        );

        res.json({ stats: stats.rows[0] });

    } catch (error) {
        console.error('Get TCC statistics error:', error);
        res.status(500).json({ error: 'Failed to fetch TCC statistics' });
    }
});

// ============ GET PENDING TCC APPLICATIONS (For Review Page) ============

// Get pending TCC applications for review
router.get('/pending-tcc', auth, requireTownAdmin, async (req, res) => {
    try {
        const applications = await pool.query(
            `SELECT 
                ta.id,
                ta.application_number,
                ta.purpose,
                ta.notes,
                ta.status,
                ta.submitted_at,
                u.full_name as taxpayer_name,
                u.business_name,
                u.tin,
                u.email
             FROM tcc_applications ta
             JOIN users u ON ta.user_id = u.id
             WHERE ta.town_id = $1 AND ta.status = 'pending'
             ORDER BY ta.submitted_at ASC`,
            [req.user.town_id]
        );
        
        res.json({ applications: applications.rows });
    } catch (error) {
        console.error('Get pending TCC error:', error);
        res.status(500).json({ error: 'Failed to fetch pending TCC applications' });
    }
});

// ============ DASHBOARD STATS ENDPOINTS ============

// Get town admin dashboard stats
router.get('/stats', auth, requireTownAdmin, async (req, res) => {
    try {
        const townId = req.user.town_id;
        
        console.log('Fetching stats for town admin:', req.user.user_id, 'town_id:', townId);

        if (!townId) {
            return res.status(400).json({ error: 'Town admin has no town assigned' });
        }

        // Get monthly target from user's tax_target
        const targetResult = await pool.query(
            'SELECT tax_target FROM users WHERE id = $1',
            [req.user.user_id]
        );
        
        // Get monthly collection
        const collectionResult = await pool.query(
            `SELECT COALESCE(SUM(paid_amount), 0) as total 
             FROM tax_payments 
             WHERE town_id = $1 
             AND payment_status = 'completed'
             AND EXTRACT(MONTH FROM payment_date) = EXTRACT(MONTH FROM CURRENT_DATE)
             AND EXTRACT(YEAR FROM payment_date) = EXTRACT(YEAR FROM CURRENT_DATE)`,
            [townId]
        );
        
        // Get pending receipts count
        const pendingReceiptsResult = await pool.query(
            `SELECT COUNT(*) as count 
             FROM tax_payments 
             WHERE town_id = $1 
             AND payment_status = 'under_review'`,
            [townId]
        );
        
        // Get pending TCC count
        const pendingTCCResult = await pool.query(
            `SELECT COUNT(*) as count 
             FROM tcc_applications 
             WHERE town_id = $1 
             AND status = 'pending'`,
            [townId]
        );
        
        // Get taxpayer count
        const taxpayerResult = await pool.query(
            `SELECT 
                COUNT(*) as total,
                COUNT(*) FILTER (WHERE last_login > CURRENT_DATE - INTERVAL '30 days') as active
             FROM users 
             WHERE role = 'taxpayer' AND town_id = $1`,
            [townId]
        );
        
        const monthlyTarget = parseFloat(targetResult.rows[0]?.tax_target || 0);
        const monthlyCollected = parseFloat(collectionResult.rows[0]?.total || 0);
        const targetPercentage = monthlyTarget > 0 ? (monthlyCollected / monthlyTarget) * 100 : 0;
        
        // Get last month's collection for growth calculation
        const lastMonthResult = await pool.query(
            `SELECT COALESCE(SUM(paid_amount), 0) as total 
             FROM tax_payments 
             WHERE town_id = $1 
             AND payment_status = 'completed'
             AND EXTRACT(MONTH FROM payment_date) = EXTRACT(MONTH FROM CURRENT_DATE - INTERVAL '1 month')
             AND EXTRACT(YEAR FROM payment_date) = EXTRACT(YEAR FROM CURRENT_DATE)`,
            [townId]
        );
        
        const lastMonthCollected = parseFloat(lastMonthResult.rows[0]?.total || 0);
        const monthlyGrowth = lastMonthCollected > 0 
            ? ((monthlyCollected - lastMonthCollected) / lastMonthCollected) * 100 
            : 0;
        
        const stats = {
            monthly_target: monthlyTarget,
            monthly_collected: monthlyCollected,
            target_percentage: Math.round(targetPercentage * 100) / 100,
            monthly_growth: Math.round(monthlyGrowth * 100) / 100,
            pending_reviews: (parseInt(pendingReceiptsResult.rows[0]?.count || 0) + parseInt(pendingTCCResult.rows[0]?.count || 0)),
            pending_receipts: parseInt(pendingReceiptsResult.rows[0]?.count || 0),
            pending_tcc: parseInt(pendingTCCResult.rows[0]?.count || 0),
            total_taxpayers: parseInt(taxpayerResult.rows[0]?.total || 0),
            active_taxpayers: parseInt(taxpayerResult.rows[0]?.active || 0)
        };
        
        console.log('Stats fetched successfully:', stats);
        res.json(stats);

    } catch (error) {
        console.error('Town admin stats error:', error);
        res.status(500).json({ error: 'Failed to fetch dashboard stats: ' + error.message });
    }
});

// ============ RECEIPT REVIEW ENDPOINTS ============

// Get pending receipts for town admin
router.get('/pending-receipts', auth, requireTownAdmin, async (req, res) => {
    try {
        const townId = req.user.town_id;
        
        console.log(`🔍 Town Admin fetching pending receipts for town ID: ${townId}`);

        if (!townId) {
            return res.status(400).json({ error: 'Town admin has no town assigned' });
        }

        const receipts = await pool.query(
            `SELECT 
                tp.id,
                tp.user_id,
                tp.declared_amount as amount,
                tp.payment_status as status,
                tp.created_at,
                tp.receipt_file_path,
                tp.account_number,
                u.full_name as taxpayer_name,
                u.tin,
                u.email as taxpayer_email,
                u.phone,
                COALESCE(tt.name, 'Unknown') as tax_type_name,
                pm.name as payment_method_name
             FROM tax_payments tp
             JOIN users u ON tp.user_id = u.id
             LEFT JOIN tax_types tt ON tp.tax_type_id = tt.id
             LEFT JOIN payment_methods pm ON tp.payment_method_id = pm.id
             WHERE tp.town_id = $1 
             AND tp.payment_status = 'under_review'
             ORDER BY tp.created_at DESC`,
            [townId]
        );
        
        console.log(`📋 Found ${receipts.rows.length} pending receipts for town ${townId}`);
        
        res.json({ receipts: receipts.rows });

    } catch (error) {
        console.error('❌ Pending receipts error:', error);
        res.status(500).json({ error: 'Failed to fetch pending receipts: ' + error.message });
    }
});

// Get receipt details for review
router.get('/receipt-review/:id', auth, requireTownAdmin, async (req, res) => {
    try {
        const townId = req.user.town_id;
        const paymentId = req.params.id;

        const payment = await pool.query(
            `SELECT 
                tp.id,
                tp.declared_amount as amount,
                tp.payment_status,
                tp.created_at,
                tp.receipt_file_path,
                tp.account_number,
                tp.staff_decision,
                tp.staff_notes,
                tp.reviewed_at,
                u.id as taxpayer_id,
                u.full_name as taxpayer_name,
                u.tin,
                u.email,
                u.phone,
                u.business_name,
                tt.name as tax_type_name,
                pm.name as payment_method_name,
                reviewer.full_name as reviewed_by_name
             FROM tax_payments tp
             JOIN users u ON tp.user_id = u.id
             LEFT JOIN tax_types tt ON tp.tax_type_id = tt.id
             LEFT JOIN payment_methods pm ON tp.payment_method_id = pm.id
             LEFT JOIN users reviewer ON tp.reviewed_by = reviewer.id
             WHERE tp.id = $1 AND tp.town_id = $2`,
            [paymentId, townId]
        );

        if (payment.rows.length === 0) {
            return res.status(404).json({ error: 'Payment not found or not assigned to your town' });
        }

        res.json({ payment: payment.rows[0] });

    } catch (error) {
        console.error('❌ Get receipt review error:', error);
        res.status(500).json({ error: 'Failed to fetch receipt details: ' + error.message });
    }
});

// Approve receipt
router.post('/receipt-review/:id/approve', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { staff_notes } = req.body;
        const townId = req.user.town_id;
        const paymentId = req.params.id;

        console.log(`✅ Town Admin approving receipt ${paymentId}`);

        // Get payment details first
        const payment = await client.query(
            'SELECT user_id, declared_amount FROM tax_payments WHERE id = $1 AND town_id = $2',
            [paymentId, townId]
        );

        if (payment.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Payment not found' });
        }

        const { user_id, declared_amount } = payment.rows[0];

        // Update payment status
        await client.query(
            `UPDATE tax_payments 
             SET payment_status = 'completed',
                 paid_amount = $1,
                 reviewed_by = $2,
                 reviewed_at = CURRENT_TIMESTAMP,
                 staff_decision = 'approved',
                 staff_notes = $3,
                 payment_date = CURRENT_TIMESTAMP
             WHERE id = $4 AND town_id = $5`,
            [declared_amount, req.user.user_id, staff_notes, paymentId, townId]
        );

        // Update taxpayer record - mark as having paid taxes
        await client.query(
            `UPDATE taxpayer_records 
             SET has_paid_taxes = true,
                 outstanding_balance = GREATEST(0, outstanding_balance - $1),
                 last_updated = CURRENT_TIMESTAMP
             WHERE tin = (SELECT tin FROM users WHERE id = $2)`,
            [declared_amount, user_id]
        );

        // If no taxpayer record exists, create one
        await client.query(
            `INSERT INTO taxpayer_records (tin, has_filed_returns, has_paid_taxes, outstanding_balance)
             SELECT tin, true, true, 0
             FROM users WHERE id = $1
             ON CONFLICT (tin) DO UPDATE SET
                 has_paid_taxes = true,
                 last_updated = CURRENT_TIMESTAMP`,
            [user_id]
        );

        // Log the action
        await client.query(
            'INSERT INTO system_audit_log (user_id, action, resource_type, resource_id) VALUES ($1, $2, $3, $4)',
            [req.user.user_id, `Approved payment receipt for taxpayer ID: ${user_id}`, 'tax_payment', paymentId]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true, 
            message: 'Payment approved successfully',
            payment_id: paymentId
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Approve receipt error:', error);
        res.status(500).json({ error: 'Failed to approve payment: ' + error.message });
    } finally {
        client.release();
    }
});

// Reject receipt
router.post('/receipt-review/:id/reject', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { staff_notes } = req.body;
        const townId = req.user.town_id;
        const paymentId = req.params.id;

        console.log(`❌ Town Admin rejecting receipt ${paymentId}`);

        if (!staff_notes || staff_notes.trim() === '') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Rejection reason is required' });
        }

        // Get payment details
        const payment = await client.query(
            'SELECT user_id FROM tax_payments WHERE id = $1 AND town_id = $2',
            [paymentId, townId]
        );

        if (payment.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Payment not found' });
        }

        // Update payment status
        await client.query(
            `UPDATE tax_payments 
             SET payment_status = 'failed',
                 reviewed_by = $1,
                 reviewed_at = CURRENT_TIMESTAMP,
                 staff_decision = 'rejected',
                 staff_notes = $2
             WHERE id = $3 AND town_id = $4`,
            [req.user.user_id, staff_notes, paymentId, townId]
        );

        // Log the action
        await client.query(
            'INSERT INTO system_audit_log (user_id, action, resource_type, resource_id) VALUES ($1, $2, $3, $4)',
            [req.user.user_id, `Rejected payment receipt for taxpayer ID: ${payment.rows[0].user_id}`, 'tax_payment', paymentId]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true, 
            message: 'Payment rejected successfully',
            payment_id: paymentId
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Reject receipt error:', error);
        res.status(500).json({ error: 'Failed to reject payment: ' + error.message });
    } finally {
        client.release();
    }
});

// ============ TAX CATEGORY MANAGEMENT ============

// Get all tax categories for this town
router.get('/tax-categories', auth, requireTownAdmin, async (req, res) => {
    try {
        const categories = await pool.query(
            `SELECT * FROM tax_categories 
             WHERE town_id = $1 AND is_active = true 
             ORDER BY category_code`,
            [req.user.town_id]
        );
        res.json({ categories: categories.rows });
    } catch (error) {
        console.error('Get tax categories error:', error);
        res.status(500).json({ error: 'Failed to fetch tax categories' });
    }
});

// ============ TAXPAYER MANAGEMENT ============

// Get all taxpayers in the town
router.get('/taxpayers', auth, requireTownAdmin, async (req, res) => {
    try {
        const taxpayers = await pool.query(
            `SELECT 
                u.id, u.full_name, u.business_name, u.tin, u.email, u.phone,
                u.created_at, u.is_active,
                tp.verification_status,
                tp.last_year_income,
                tp.last_year_tax_paid,
                tc.category_code,
                tc.category_name
             FROM users u
             LEFT JOIN taxpayer_profiles tp ON u.id = tp.user_id
             LEFT JOIN tax_categories tc ON tp.category_id = tc.id
             WHERE u.role = 'taxpayer' AND u.town_id = $1
             ORDER BY u.created_at DESC`,
            [req.user.town_id]
        );
        res.json({ taxpayers: taxpayers.rows });
    } catch (error) {
        console.error('Get taxpayers error:', error);
        res.status(500).json({ error: 'Failed to fetch taxpayers' });
    }
});

// ============ DEBUG ENDPOINT ============

// Debug endpoint to check payments
router.get('/debug/payments', auth, requireTownAdmin, async (req, res) => {
    try {
        const townId = req.user.town_id;
        
        // Get all pending payments
        const pending = await pool.query(
            `SELECT 
                tp.id,
                u.full_name,
                u.email,
                tp.payment_status,
                tp.created_at,
                tp.town_id
             FROM tax_payments tp
             JOIN users u ON tp.user_id = u.id
             WHERE tp.town_id = $1 AND tp.payment_status = 'under_review'
             ORDER BY tp.created_at DESC`,
            [townId]
        );
        
        // Get all payments (including non-pending)
        const all = await pool.query(
            `SELECT 
                tp.id,
                u.full_name,
                tp.payment_status,
                tp.created_at,
                tp.town_id
             FROM tax_payments tp
             JOIN users u ON tp.user_id = u.id
             WHERE tp.town_id = $1
             ORDER BY tp.created_at DESC
             LIMIT 10`,
            [townId]
        );
        
        // Get town admin info
        const admin = await pool.query(
            'SELECT id, full_name, email, town_id FROM users WHERE id = $1',
            [req.user.user_id]
        );
        
        res.json({
            town_admin: admin.rows[0],
            town_id: townId,
            pending_count: pending.rows.length,
            pending_payments: pending.rows,
            recent_payments: all.rows
        });
        
    } catch (error) {
        console.error('Debug error:', error);
        res.status(500).json({ error: error.message });
    }
});
// Get receipt details for town admin review
router.get('/receipt-review/:id', auth, requireTownAdmin, async (req, res) => {
    try {
        const townId = req.user.town_id;
        const paymentId = req.params.id;
        
        const payment = await pool.query(
            `SELECT 
                tp.id,
                tp.declared_amount as amount,
                tp.payment_status,
                tp.created_at,
                tp.receipt_file_path,
                tp.account_number,
                tp.staff_decision,
                tp.staff_notes,
                tp.reviewed_at,
                u.id as taxpayer_id,
                u.full_name as taxpayer_name,
                u.tin,
                u.email,
                u.phone,
                u.business_name,
                tt.name as tax_type_name,
                pm.name as payment_method_name,
                reviewer.full_name as reviewed_by_name
             FROM tax_payments tp
             JOIN users u ON tp.user_id = u.id
             LEFT JOIN tax_types tt ON tp.tax_type_id = tt.id
             LEFT JOIN payment_methods pm ON tp.payment_method_id = pm.id
             LEFT JOIN users reviewer ON tp.reviewed_by = reviewer.id
             WHERE tp.id = $1 AND tp.town_id = $2`,
            [paymentId, townId]
        );

        if (payment.rows.length === 0) {
            return res.status(404).json({ error: 'Payment not found or not assigned to your town' });
        }

        res.json({ payment: payment.rows[0] });

    } catch (error) {
        console.error('Get receipt review error:', error);
        res.status(500).json({ error: 'Failed to fetch receipt details' });
    }
});

// Approve receipt - Town Admin version
router.post('/receipt-review/:id/approve', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { staff_notes } = req.body;
        const townId = req.user.town_id;
        const paymentId = req.params.id;

        const payment = await client.query(
            'SELECT user_id, declared_amount FROM tax_payments WHERE id = $1 AND town_id = $2',
            [paymentId, townId]
        );

        if (payment.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Payment not found' });
        }

        const { user_id, declared_amount } = payment.rows[0];

        await client.query(
            `UPDATE tax_payments 
             SET payment_status = 'completed',
                 paid_amount = $1,
                 reviewed_by = $2,
                 reviewed_at = CURRENT_TIMESTAMP,
                 staff_decision = 'approved',
                 staff_notes = $3,
                 payment_date = CURRENT_TIMESTAMP
             WHERE id = $4 AND town_id = $5`,
            [declared_amount, req.user.user_id, staff_notes, paymentId, townId]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true, 
            message: 'Payment approved successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Approve receipt error:', error);
        res.status(500).json({ error: 'Failed to approve payment' });
    } finally {
        client.release();
    }
});

// Reject receipt - Town Admin version
router.post('/receipt-review/:id/reject', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { staff_notes } = req.body;
        const townId = req.user.town_id;
        const paymentId = req.params.id;

        if (!staff_notes || staff_notes.trim() === '') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Rejection reason is required' });
        }

        await client.query(
            `UPDATE tax_payments 
             SET payment_status = 'failed',
                 reviewed_by = $1,
                 reviewed_at = CURRENT_TIMESTAMP,
                 staff_decision = 'rejected',
                 staff_notes = $2
             WHERE id = $3 AND town_id = $4`,
            [req.user.user_id, staff_notes, paymentId, townId]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true, 
            message: 'Payment rejected successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Reject receipt error:', error);
        res.status(500).json({ error: 'Failed to reject payment' });
    } finally {
        client.release();
    }
});
// Get receipt details for town admin
router.get('/receipt-review/:id', auth, requireTownAdmin, async (req, res) => {
    try {
        const townId = req.user.town_id;
        const paymentId = parseInt(req.params.id);
        
        if (isNaN(paymentId)) {
            return res.status(400).json({ error: 'Invalid payment ID' });
        }

        const payment = await pool.query(
            `SELECT 
                tp.id,
                tp.declared_amount as amount,
                tp.payment_status,
                tp.created_at,
                tp.receipt_file_path,
                tp.account_number,
                tp.staff_decision,
                tp.staff_notes,
                tp.reviewed_at,
                u.id as taxpayer_id,
                u.full_name as taxpayer_name,
                u.tin,
                u.email,
                u.phone,
                u.business_name,
                tt.name as tax_type_name,
                pm.name as payment_method_name,
                reviewer.full_name as reviewed_by_name
             FROM tax_payments tp
             JOIN users u ON tp.user_id = u.id
             LEFT JOIN tax_types tt ON tp.tax_type_id = tt.id
             LEFT JOIN payment_methods pm ON tp.payment_method_id = pm.id
             LEFT JOIN users reviewer ON tp.reviewed_by = reviewer.id
             WHERE tp.id = $1 AND tp.town_id = $2`,
            [paymentId, townId]
        );

        if (payment.rows.length === 0) {
            return res.status(404).json({ error: 'Payment not found or not assigned to your town' });
        }

        res.json({ payment: payment.rows[0] });

    } catch (error) {
        console.error('Get receipt review error:', error);
        res.status(500).json({ error: 'Failed to fetch receipt details: ' + error.message });
    }
});

// Approve receipt - Town Admin
router.post('/receipt-review/:id/approve', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { staff_notes } = req.body;
        const townId = req.user.town_id;
        const paymentId = parseInt(req.params.id);

        if (isNaN(paymentId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid payment ID' });
        }

        // Get payment details
        const payment = await client.query(
            'SELECT user_id, declared_amount FROM tax_payments WHERE id = $1 AND town_id = $2',
            [paymentId, townId]
        );

        if (payment.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Payment not found' });
        }

        const { user_id, declared_amount } = payment.rows[0];

        // Update payment status
        await client.query(
            `UPDATE tax_payments 
             SET payment_status = 'completed',
                 paid_amount = $1,
                 reviewed_by = $2,
                 reviewed_at = CURRENT_TIMESTAMP,
                 staff_decision = 'approved',
                 staff_notes = $3,
                 payment_date = CURRENT_TIMESTAMP
             WHERE id = $4 AND town_id = $5`,
            [declared_amount, req.user.user_id, staff_notes, paymentId, townId]
        );

        // Update taxpayer record
        await client.query(
            `UPDATE taxpayer_records 
             SET has_paid_taxes = true,
                 outstanding_balance = GREATEST(0, outstanding_balance - $1),
                 last_updated = CURRENT_TIMESTAMP
             WHERE tin = (SELECT tin FROM users WHERE id = $2)`,
            [declared_amount, user_id]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true, 
            message: 'Payment approved successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Approve receipt error:', error);
        res.status(500).json({ error: 'Failed to approve payment: ' + error.message });
    } finally {
        client.release();
    }
});

// Reject receipt - Town Admin
router.post('/receipt-review/:id/reject', auth, requireTownAdmin, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { staff_notes } = req.body;
        const townId = req.user.town_id;
        const paymentId = parseInt(req.params.id);

        if (isNaN(paymentId)) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid payment ID' });
        }

        if (!staff_notes || staff_notes.trim() === '') {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Rejection reason is required' });
        }

        // Update payment status
        await client.query(
            `UPDATE tax_payments 
             SET payment_status = 'failed',
                 reviewed_by = $1,
                 reviewed_at = CURRENT_TIMESTAMP,
                 staff_decision = 'rejected',
                 staff_notes = $2
             WHERE id = $3 AND town_id = $4`,
            [req.user.user_id, staff_notes, paymentId, townId]
        );

        await client.query('COMMIT');

        res.json({ 
            success: true, 
            message: 'Payment rejected successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Reject receipt error:', error);
        res.status(500).json({ error: 'Failed to reject payment: ' + error.message });
    } finally {
        client.release();
    }
});

module.exports = router;