const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('../config/database');
const auth = require('../middleware/auth');
const router = express.Router();

// Ensure upload directory exists
const uploadDir = 'uploads/reduction-requests';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for document uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'reduction-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: function (req, file, cb) {
        const filetypes = /jpeg|jpg|png|pdf/;
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = filetypes.test(file.mimetype);
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only JPEG, PNG, and PDF files are allowed'));
        }
    }
});

// ========== TAXPAYER ROUTES ==========

// Submit tax reduction request
router.post('/request', auth, upload.array('documents', 5), async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { tax_type_id, tax_period_id, original_amount, requested_amount, reduction_reason } = req.body;
        const userId = req.user.user_id;
        
        console.log('Received reduction request:', { userId, tax_type_id, original_amount, requested_amount });
        
        // Get user's town
        const userResult = await client.query(
            'SELECT town_id FROM users WHERE id = $1',
            [userId]
        );
        
        const townId = userResult.rows[0]?.town_id;
        
        if (!townId) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'User town not found' });
        }
        
        const documents = req.files ? req.files.map(f => f.path) : [];
        
        const result = await client.query(
            `INSERT INTO tax_reduction_requests 
             (user_id, tax_type_id, tax_period_id, original_amount, requested_amount, 
              reduction_reason, supporting_documents, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
             RETURNING *`,
            [userId, tax_type_id, tax_period_id, original_amount, requested_amount,
             reduction_reason, documents]
        );
        
        // Notify town admin (optional - create notification)
        await client.query(
            `INSERT INTO notifications 
             (user_id, title, message, type, related_id)
             VALUES ($1, $2, $3, 'reduction_request', $4)`,
            [townId, 'New Tax Reduction Request', 
             `New reduction request from user ${userId} for ETB ${original_amount}`, result.rows[0].id]
        );
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            message: 'Tax reduction request submitted successfully',
            request_id: result.rows[0].id
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Reduction request error:', error);
        res.status(500).json({ error: 'Failed to submit request: ' + error.message });
    } finally {
        client.release();
    }
});

// Get my reduction requests
router.get('/my-requests', auth, async (req, res) => {
    try {
        const requests = await pool.query(
            `SELECT 
                trr.*,
                tt.tax_name as tax_type_name,
                tp.period_name,
                reviewer.full_name as reviewed_by_name
             FROM tax_reduction_requests trr
             LEFT JOIN tax_types_town tt ON trr.tax_type_id = tt.id
             LEFT JOIN tax_periods tp ON trr.tax_period_id = tp.id
             LEFT JOIN users reviewer ON trr.reviewed_by = reviewer.id
             WHERE trr.user_id = $1
             ORDER BY trr.created_at DESC`,
            [req.user.user_id]
        );
        
        res.json({ requests: requests.rows });
        
    } catch (error) {
        console.error('Get my requests error:', error);
        res.status(500).json({ error: 'Failed to fetch requests' });
    }
});

// ========== ADMIN ROUTES ==========

// Get pending reduction requests for admin
router.get('/pending-requests', auth, async (req, res) => {
    try {
        // Check if user is town admin or super admin
        if (req.user.role !== 'town_admin' && !req.user.is_super_admin) {
            return res.status(403).json({ error: 'Access denied. Admin only.' });
        }
        
        let query;
        let params;
        
        if (req.user.role === 'town_admin') {
            // Town admin sees requests from their town
            query = `
                SELECT 
                    trr.*,
                    u.full_name as taxpayer_name,
                    u.business_name,
                    u.tin,
                    u.email,
                    u.phone,
                    tt.tax_name as tax_type_name,
                    tp.period_name
                FROM tax_reduction_requests trr
                JOIN users u ON trr.user_id = u.id
                LEFT JOIN tax_types_town tt ON trr.tax_type_id = tt.id
                LEFT JOIN tax_periods tp ON trr.tax_period_id = tp.id
                WHERE trr.status = 'pending' AND u.town_id = $1
                ORDER BY trr.created_at ASC
            `;
            params = [req.user.town_id];
        } else {
            // Super admin sees all
            query = `
                SELECT 
                    trr.*,
                    u.full_name as taxpayer_name,
                    u.business_name,
                    u.tin,
                    u.email,
                    u.phone,
                    tt.tax_name as tax_type_name,
                    tp.period_name
                FROM tax_reduction_requests trr
                JOIN users u ON trr.user_id = u.id
                LEFT JOIN tax_types_town tt ON trr.tax_type_id = tt.id
                LEFT JOIN tax_periods tp ON trr.tax_period_id = tp.id
                WHERE trr.status = 'pending'
                ORDER BY trr.created_at ASC
            `;
            params = [];
        }
        
        const result = await pool.query(query, params);
        
        res.json({ requests: result.rows });
        
    } catch (error) {
        console.error('Get pending requests error:', error);
        res.status(500).json({ error: 'Failed to fetch pending requests' });
    }
});

// Review reduction request (approve/reject)
router.post('/review/:id', auth, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { id } = req.params;
        const { decision, review_notes, decision_reason } = req.body;
        
        // Check if user is town admin or super admin
        if (req.user.role !== 'town_admin' && !req.user.is_super_admin) {
            return res.status(403).json({ error: 'Access denied. Admin only.' });
        }
        
        // Get request details
        const requestResult = await client.query(
            `SELECT trr.*, u.town_id 
             FROM tax_reduction_requests trr
             JOIN users u ON trr.user_id = u.id
             WHERE trr.id = $1`,
            [id]
        );
        
        if (requestResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Request not found' });
        }
        
        const request = requestResult.rows[0];
        
        // Check permission for town admin
        if (req.user.role === 'town_admin' && request.town_id !== req.user.town_id) {
            await client.query('ROLLBACK');
            return res.status(403).json({ error: 'Access denied. Not your town.' });
        }
        
        // Update request
        await client.query(
            `UPDATE tax_reduction_requests 
             SET status = $1,
                 reviewed_by = $2,
                 reviewed_at = CURRENT_TIMESTAMP,
                 review_notes = $3,
                 decision_reason = $4
             WHERE id = $5`,
            [decision, req.user.user_id, review_notes, decision_reason, id]
        );
        
        // Create notification for taxpayer
        await client.query(
            `INSERT INTO notifications 
             (user_id, title, message, type, related_id)
             VALUES ($1, $2, $3, 'reduction_response', $4)`,
            [request.user_id, 'Tax Reduction Request Update',
             `Your tax reduction request has been ${decision}. Reason: ${decision_reason || review_notes}`, id]
        );
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            message: `Request ${decision} successfully`
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Review request error:', error);
        res.status(500).json({ error: 'Failed to review request: ' + error.message });
    } finally {
        client.release();
    }
});

// Get request details
router.get('/request/:id', auth, async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await pool.query(
            `SELECT 
                trr.*,
                u.full_name as taxpayer_name,
                u.business_name,
                u.tin,
                u.email,
                u.phone,
                tt.tax_name as tax_type_name,
                tp.period_name,
                reviewer.full_name as reviewed_by_name
             FROM tax_reduction_requests trr
             JOIN users u ON trr.user_id = u.id
             LEFT JOIN tax_types_town tt ON trr.tax_type_id = tt.id
             LEFT JOIN tax_periods tp ON trr.tax_period_id = tp.id
             LEFT JOIN users reviewer ON trr.reviewed_by = reviewer.id
             WHERE trr.id = $1`,
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Request not found' });
        }
        
        const request = result.rows[0];
        
        // Check permission
        if (request.user_id !== req.user.user_id && 
            req.user.role !== 'town_admin' && 
            !req.user.is_super_admin) {
            return res.status(403).json({ error: 'Access denied' });
        }
        
        res.json({ request });
        
    } catch (error) {
        console.error('Get request details error:', error);
        res.status(500).json({ error: 'Failed to fetch request details' });
    }
});

// Get statistics for admin dashboard
router.get('/statistics', auth, async (req, res) => {
    try {
        if (req.user.role !== 'town_admin' && !req.user.is_super_admin) {
            return res.status(403).json({ error: 'Access denied' });
        }
        
        let query;
        let params;
        
        if (req.user.role === 'town_admin') {
            query = `
                SELECT 
                    COUNT(*) as total_requests,
                    COUNT(*) FILTER (WHERE status = 'pending') as pending,
                    COUNT(*) FILTER (WHERE status = 'approved') as approved,
                    COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
                    COALESCE(AVG(original_amount - requested_amount), 0) as avg_reduction
                FROM tax_reduction_requests trr
                JOIN users u ON trr.user_id = u.id
                WHERE u.town_id = $1
            `;
            params = [req.user.town_id];
        } else {
            query = `
                SELECT 
                    COUNT(*) as total_requests,
                    COUNT(*) FILTER (WHERE status = 'pending') as pending,
                    COUNT(*) FILTER (WHERE status = 'approved') as approved,
                    COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
                    COALESCE(AVG(original_amount - requested_amount), 0) as avg_reduction
                FROM tax_reduction_requests
            `;
            params = [];
        }
        
        const result = await pool.query(query, params);
        
        res.json({ stats: result.rows[0] });
        
    } catch (error) {
        console.error('Get statistics error:', error);
        res.status(500).json({ error: 'Failed to fetch statistics' });
    }
});

module.exports = router;