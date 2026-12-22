const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');
const router = express.Router();

// Check TCC eligibility - UPDATED to require payment completion
// Check TCC eligibility - UPDATED to check for unused payments
// Check TCC eligibility - FIXED VERSION
// Check TCC eligibility - UPDATED
// Check TCC eligibility - SHOW PAYMENT USAGE STATUS
router.get('/tcc-eligibility', auth, async (req, res) => {
    try {
        const userId = req.user.user_id;

        console.log(`Checking TCC eligibility for user: ${userId}`);

        // Get taxpayer profile
        const profile = await pool.query(
            'SELECT * FROM taxpayer_profiles WHERE user_id = $1',
            [userId]
        );

        // Get ALL completed payments with their TCC usage status
        const paymentsWithStatus = await pool.query(
            `SELECT 
                tp.id,
                tp.paid_amount as amount,
                tp.payment_date as date,
                COALESCE(tt.name, 'Income Tax') as tax_type,
                tp.created_at,
                tp.payment_status,
                ta.id as tcc_id,
                ta.status as tcc_status,
                ta.application_number as tcc_number,
                CASE 
                    WHEN ta.id IS NULL THEN 'available'
                    WHEN ta.status = 'approved' THEN 'used_approved'
                    WHEN ta.status = 'pending' THEN 'used_pending'
                    WHEN ta.status = 'rejected' THEN 'rejected'
                    ELSE 'used'
                END as tcc_usage_status,
                CASE 
                    WHEN ta.id IS NULL THEN '✅ Available for TCC'
                    WHEN ta.status = 'approved' THEN '❌ TCC Already Issued - Cannot reuse'
                    WHEN ta.status = 'pending' THEN '⏳ TCC Application Pending'
                    WHEN ta.status = 'rejected' THEN '⚠️ Previously Rejected - Can try again'
                    ELSE 'Used'
                END as usage_message
             FROM tax_payments tp
             LEFT JOIN tax_types tt ON tp.tax_type_id = tt.id
             LEFT JOIN tcc_applications ta ON tp.id = ta.payment_id
             WHERE tp.user_id = $1 
             AND tp.payment_status = 'completed'
             ORDER BY tp.payment_date DESC`,
            [userId]
        );

        // Separate available and used payments
        const availablePayments = paymentsWithStatus.rows.filter(p => 
            p.tcc_usage_status === 'available' || p.tcc_usage_status === 'rejected'
        );
        
        const usedPayments = paymentsWithStatus.rows.filter(p => 
            p.tcc_usage_status === 'used_approved' || p.tcc_usage_status === 'used_pending'
        );

        console.log(`Found ${availablePayments.length} available payments, ${usedPayments.length} used payments`);

        const paymentCount = availablePayments.length;
        const totalPaid = availablePayments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

        // Check any pending TCC applications
        const pendingTCC = await pool.query(
            `SELECT COUNT(*) as pending_count
             FROM tcc_applications 
             WHERE user_id = $1 
             AND status = 'pending'`,
            [userId]
        );

        const pendingCount = parseInt(pendingTCC.rows[0]?.pending_count || 0);

        const isEligible = paymentCount > 0 && pendingCount === 0;

        const reasons = [];
        if (paymentCount === 0 && usedPayments.length > 0) {
            reasons.push('❌ All your payments have already been used for TCC certificates. You need to make a new payment to apply for another TCC.');
        } else if (paymentCount === 0) {
            reasons.push('❌ No available tax payments. You need to make a new tax payment to apply for TCC.');
        }
        
        if (pendingCount > 0) {
            reasons.push(`⏳ You have ${pendingCount} pending TCC application(s). Please wait for approval.`);
        }

        res.json({
            eligible: isEligible,
            availablePayments: availablePayments,
            usedPayments: usedPayments,
            reasons: reasons,
            total_paid: totalPaid,
            payment_count: paymentCount,
            total_payments_made: paymentsWithStatus.rows.length,
            used_payments_count: usedPayments.length,
            pending_applications: pendingCount,
            requiresPayment: paymentCount === 0,
            message: usedPayments.length > 0 ? 'You have already used some payments for TCC. Each payment can only be used once.' : null
        });

    } catch (error) {
        console.error('TCC eligibility error:', error);
        res.status(500).json({ error: 'Failed to check eligibility: ' + error.message });
    }
});
// Debug endpoint - Check payments directly
router.get('/debug-payments', auth, async (req, res) => {
    try {
        const userId = req.user.user_id;
        
        // Get all payments for this user
        const payments = await pool.query(
            `SELECT 
                tp.*,
                u.email,
                u.business_name
             FROM tax_payments tp
             JOIN users u ON tp.user_id = u.id
             WHERE tp.user_id = $1
             ORDER BY tp.id DESC`,
            [userId]
        );
        
        // Get completed payments count
        const completed = await pool.query(
            `SELECT COUNT(*) as count, COALESCE(SUM(paid_amount), 0) as total
             FROM tax_payments 
             WHERE user_id = $1 AND payment_status = 'completed'`,
            [userId]
        );
        
        res.json({
            user_id: userId,
            total_payments: payments.rows.length,
            payments: payments.rows,
            completed_payments: completed.rows[0]
        });
        
    } catch (error) {
        console.error('Debug error:', error);
        res.status(500).json({ error: error.message });
    }
});
// TEST endpoint - Check available payments directly
router.get('/test-available-payments', auth, async (req, res) => {
    try {
        const userId = req.user.user_id;
        
        // Direct query to get available payments
        const payments = await pool.query(
            `SELECT 
                tp.id,
                tp.paid_amount as amount,
                tp.payment_date as date,
                tp.payment_status,
                tp.created_at,
                COALESCE(tt.name, 'Income Tax') as tax_type
             FROM tax_payments tp
             LEFT JOIN tax_types tt ON tp.tax_type_id = tt.id
             WHERE tp.user_id = $1 
             AND tp.payment_status = 'completed'
             ORDER BY tp.created_at DESC`,
            [userId]
        );
        
        // Check which payments have TCC applications
        for (let payment of payments.rows) {
            const tccCheck = await pool.query(
                'SELECT id, status FROM tcc_applications WHERE payment_id = $1',
                [payment.id]
            );
            payment.has_tcc = tccCheck.rows.length > 0;
            payment.tcc_status = tccCheck.rows[0]?.status || null;
        }
        
        const availablePayments = payments.rows.filter(p => !p.has_tcc || p.tcc_status === 'rejected');
        
        console.log(`Found ${payments.rows.length} total payments, ${availablePayments.length} available`);
        
        res.json({
            success: true,
            total_payments: payments.rows.length,
            available_payments: availablePayments.length,
            payments: payments.rows,
            available: availablePayments
        });
        
    } catch (error) {
        console.error('Test endpoint error:', error);
        res.status(500).json({ error: error.message });
    }
});
// Check if payment has TCC
router.get('/check-payment/:paymentId', auth, async (req, res) => {
    try {
        const { paymentId } = req.params;
        const tcc = await pool.query(
            'SELECT id FROM tcc_applications WHERE payment_id = $1',
            [paymentId]
        );
        res.json({ has_tcc: tcc.rows.length > 0 });
    } catch (error) {
        res.json({ has_tcc: false });
    }
});
// Download certificate PDF
// Download certificate PDF - Pass selected payment amount
router.get('/download/:id', auth, async (req, res) => {
    try {
        const { id } = req.params;
        
        // Get certificate data including the specific payment amount
        const cert = await pool.query(
            `SELECT 
                ic.*,
                ta.payment_amount as selected_payment_amount,
                ta.payment_date as payment_date,
                u.full_name as taxpayer_name,
                u.tin,
                u.email,
                u.phone,
                u.business_name,
                t.name as town_name,
                r.name as region_name,
                reviewer.full_name as reviewed_by_name
             FROM issued_certificates ic
             JOIN tcc_applications ta ON ic.application_id = ta.id
             JOIN users u ON ta.user_id = u.id
             LEFT JOIN towns t ON u.town_id = t.id
             LEFT JOIN regions r ON t.region_id = r.id
             LEFT JOIN users reviewer ON ic.issued_by = reviewer.id
             WHERE ic.id = $1`,
            [id]
        );

        if (cert.rows.length === 0) {
            return res.status(404).json({ error: 'Certificate not found' });
        }

        const certificate = cert.rows[0];
        
        // Prepare data with selected payment amount
        const certificateData = {
            tcc_number: certificate.tcc_number,
            issue_date: certificate.issue_date,
            expiry_date: certificate.expiry_date,
            taxpayer_name: certificate.taxpayer_name,
            tin: certificate.tin,
            email: certificate.email,
            phone: certificate.phone,
            business_name: certificate.business_name,
            town_name: certificate.town_name,
            region_name: certificate.region_name,
            reviewed_by_name: certificate.reviewed_by_name,
            payment_amount: certificate.selected_payment_amount, // Only this specific payment amount
            payment_date: certificate.payment_date
        };

        // Pass payment data separately
        const paymentData = {
            selected_payment_amount: certificate.selected_payment_amount,
            payment_date: certificate.payment_date
        };

        const PDFGenerator = require('../services/pdfGenerator');
        const pdfBuffer = await PDFGenerator.generateTCCCertificate(certificateData, paymentData, certificate.town_id);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="TCC-${certificate.tcc_number}.pdf"`);
        res.send(pdfBuffer);

    } catch (error) {
        console.error('Download error:', error);
        res.status(500).json({ error: 'Failed to download certificate' });
    }
});

// Get certificate details
router.get('/certificate/:id', auth, async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log(`Fetching certificate with ID: ${id} for user: ${req.user.user_id}`);

        const certificate = await pool.query(
            `SELECT 
                ic.id as certificate_id,
                ic.tcc_number,
                ic.issue_date,
                ic.expiry_date,
                ic.pdf_data,
                ta.id as application_id,
                ta.application_number,
                ta.purpose,
                ta.status as application_status,
                u.id as user_id,
                u.full_name as taxpayer_name,
                u.business_name,
                u.tin,
                u.email,
                u.phone,
                t.name as town_name,
                r.name as region_name,
                reviewer.full_name as reviewed_by_name,
                COALESCE(u.fayda_number, 'Not Provided') as fayda_number,
                COALESCE(u.national_id_number, 'Not Provided') as national_id_number
             FROM issued_certificates ic
             JOIN tcc_applications ta ON ic.application_id = ta.id
             JOIN users u ON ta.user_id = u.id
             LEFT JOIN towns t ON u.town_id = t.id
             LEFT JOIN regions r ON t.region_id = r.id
             LEFT JOIN users reviewer ON ic.issued_by = reviewer.id
             WHERE ic.id = $1`,
            [id]
        );

        if (certificate.rows.length === 0) {
            console.log(`Certificate with ID ${id} not found`);
            return res.status(404).json({ error: 'Certificate not found' });
        }

        const cert = certificate.rows[0];
        
        // Check if user has permission
        if (cert.user_id !== req.user.user_id && req.user.role !== 'town_admin' && !req.user.is_super_admin) {
            console.log(`Permission denied`);
            return res.status(403).json({ error: 'You do not have permission to view this certificate' });
        }

        console.log(`Certificate found: ${cert.tcc_number}`);
        res.json({ certificate: cert });

    } catch (error) {
        console.error('Get certificate error:', error);
        res.status(500).json({ error: 'Failed to fetch certificate: ' + error.message });
    }
});

// Apply for TCC - UPDATED with payment check
// Apply for TCC - UPDATED to require payment selection
// Apply for TCC - UPDATED
// Apply for TCC - UPDATED with payment usage check
// Apply for TCC - FIXED (removed tcc_number reference)
router.post('/apply', auth, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        const { purpose, notes, payment_id } = req.body;
        const userId = req.user.user_id;

        console.log(`TCC Application - User: ${userId}, Payment ID: ${payment_id}`);

        if (!payment_id) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Please select a tax payment to apply for TCC' });
        }

        // Check if already has pending application
        const pending = await client.query(
            `SELECT id FROM tcc_applications 
             WHERE user_id = $1 AND status = 'pending'`,
            [userId]
        );

        if (pending.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'You already have a pending TCC application. Please wait for approval.' });
        }

        // Check if this payment has already been used for an approved TCC
        const existingTCC = await client.query(
            `SELECT ta.id, ta.status
             FROM tcc_applications ta
             WHERE ta.payment_id = $1 
             AND ta.status != 'rejected'`,
            [payment_id]
        );

        if (existingTCC.rows.length > 0) {
            const existing = existingTCC.rows[0];
            let message = '';
            
            if (existing.status === 'approved') {
                message = `❌ You have already received a TCC certificate for this payment. Each payment can only be used for ONE TCC application. Please make a new payment to apply for another TCC.`;
            } else if (existing.status === 'pending') {
                message = `⏳ You already have a pending TCC application for this payment. Please wait for approval.`;
            }
            
            await client.query('ROLLBACK');
            return res.status(400).json({ 
                error: message,
                existing_tcc: existing
            });
        }

        // Verify the payment exists, is completed
        const paymentCheck = await client.query(
            `SELECT 
                tp.id,
                tp.paid_amount,
                tp.payment_date,
                tp.payment_status
             FROM tax_payments tp
             WHERE tp.id = $1 
             AND tp.user_id = $2
             AND tp.payment_status = 'completed'`,
            [payment_id, userId]
        );

        if (paymentCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ 
                error: 'Invalid payment selected. Please select a valid completed payment that hasn\'t been used for another TCC.' 
            });
        }

        const payment = paymentCheck.rows[0];

        // Get user's town
        const user = await client.query(
            'SELECT town_id FROM users WHERE id = $1',
            [userId]
        );

        if (!user.rows[0]?.town_id) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'User town not found' });
        }

        // Generate application number
        const appNumber = `TCC-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

        // Create application with payment link - NO tcc_number here
        const application = await client.query(
            `INSERT INTO tcc_applications 
             (user_id, town_id, application_number, purpose, notes, status, submitted_at, payment_id, payment_amount, payment_date)
             VALUES ($1, $2, $3, $4, $5, 'pending', CURRENT_TIMESTAMP, $6, $7, $8)
             RETURNING id, application_number`,
            [userId, user.rows[0].town_id, appNumber, purpose, notes, payment_id, payment.paid_amount, payment.payment_date]
        );

        await client.query('COMMIT');

        console.log(`TCC Application created: ${application.rows[0].application_number}`);

        res.json({
            success: true,
            message: 'TCC application submitted successfully',
            application_id: application.rows[0].id,
            application_number: application.rows[0].application_number,
            payment_used: {
                id: payment.id,
                amount: payment.paid_amount,
                date: payment.payment_date
            }
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('TCC application error:', error);
        res.status(500).json({ error: 'Failed to submit TCC application: ' + error.message });
    } finally {
        client.release();
    }
});
// Get TCC applications for town admin
router.get('/admin/tcc-applications', auth, async (req, res) => {
    try {
        if (req.user.role !== 'town_admin') {
            return res.status(403).json({ error: 'Access denied' });
        }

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
                u.fayda_number,
                u.national_id_number,
                tc.category_code,
                COALESCE((
                    SELECT SUM(paid_amount) FROM tax_payments 
                    WHERE user_id = u.id 
                    AND payment_status = 'completed'
                    AND payment_date >= CURRENT_DATE - INTERVAL '1 year'
                ), 0) as total_paid
             FROM tcc_applications ta
             JOIN users u ON ta.user_id = u.id
             LEFT JOIN taxpayer_profiles tp ON u.id = tp.user_id
             LEFT JOIN tax_categories tc ON tp.category_id = tc.id
             WHERE u.town_id = $1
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
        res.status(500).json({ error: 'Failed to fetch TCC applications: ' + error.message });
    }
});

// Review TCC application (approve/reject)
router.post('/admin/tcc-review/:id', auth, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        const { id } = req.params;
        const { status, notes } = req.body;

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }

        // Get application with complete user data before updating
        const app = await client.query(
            `SELECT ta.*, u.full_name, u.business_name, u.tin, u.town_id, 
                    u.fayda_number, u.national_id_number, u.email, u.phone, u.business_type
             FROM tcc_applications ta
             JOIN users u ON ta.user_id = u.id
             WHERE ta.id = $1`,
            [id]
        );

        if (app.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Application not found' });
        }

        // Update application
        await client.query(
            `UPDATE tcc_applications 
             SET status = $1,
                 reviewed_by = $2,
                 reviewed_at = CURRENT_TIMESTAMP,
                 rejection_reason = $3
             WHERE id = $4`,
            [status, req.user.user_id, notes, id]
        );

        if (status === 'approved') {
            // Generate certificate number
            const certNumber = `TCC-${new Date().getFullYear()}-${String(id).padStart(6, '0')}`;
            const issueDate = new Date();
            const expiryDate = new Date();
            expiryDate.setFullYear(expiryDate.getFullYear() + 1);
            
            // Create certificate record with all data
            await client.query(
                `INSERT INTO issued_certificates 
                 (application_id, tcc_number, issue_date, expiry_date, issued_by)
                 VALUES ($1, $2, $3, $4, $5)`,
                [id, certNumber, issueDate, expiryDate, req.user.user_id]
            );
            
            console.log(`✅ Certificate created: ${certNumber} for application ${id}`);
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: `TCC application ${status} successfully`
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('TCC review error:', error);
        res.status(500).json({ error: 'Failed to process TCC review: ' + error.message });
    } finally {
        client.release();
    }
});

// Get taxpayer's own TCC applications
router.get('/my-applications', auth, async (req, res) => {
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
                ic.id as certificate_id,
                ic.tcc_number,
                ic.issue_date,
                ic.expiry_date
             FROM tcc_applications ta
             LEFT JOIN issued_certificates ic ON ta.id = ic.application_id
             WHERE ta.user_id = $1 
             ORDER BY ta.submitted_at DESC`,
            [req.user.user_id]
        );

        console.log(`Found ${applications.rows.length} applications for user ${req.user.user_id}`);
        res.json({ applications: applications.rows });

    } catch (error) {
        console.error('Get my TCC applications error:', error);
        res.status(500).json({ error: 'Failed to fetch applications: ' + error.message });
    }
});

module.exports = router;