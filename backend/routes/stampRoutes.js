const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('../config/database');
const auth = require('../middleware/auth');
const router = express.Router();

// Configure multer for stamp uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = 'uploads/stamps/';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, 'stamp-' + uniqueSuffix + ext);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        const filetypes = /jpeg|jpg|png|gif|svg/;
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = filetypes.test(file.mimetype);
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed (JPEG, PNG, GIF, SVG)'));
        }
    }
});

// Middleware to check admin roles
const requireSuperAdmin = (req, res, next) => {
    if (!req.user.is_super_admin && req.user.role !== 'super_admin') {
        return res.status(403).json({ error: 'Super admin access required' });
    }
    next();
};

const requireRegionalAdmin = (req, res, next) => {
    if (req.user.role !== 'regional_admin' && !req.user.is_super_admin) {
        return res.status(403).json({ error: 'Regional admin access required' });
    }
    next();
};

const requireTownAdmin = (req, res, next) => {
    if (req.user.role !== 'town_admin' && !req.user.is_super_admin) {
        return res.status(403).json({ error: 'Town admin access required' });
    }
    next();
};

// ============ SUPER ADMIN STAMP MANAGEMENT ============

// Upload super admin stamp
router.post('/super-admin/stamp', auth, requireSuperAdmin, upload.single('stamp'), async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { stamp_name, stamp_name_am, stamp_name_om, stamp_name_so, stamp_position, stamp_size } = req.body;
        
        if (!req.file) {
            return res.status(400).json({ error: 'Stamp image is required' });
        }
        
        // Check if super admin already has a stamp
        const existing = await client.query(
            'SELECT id FROM admin_stamps WHERE admin_id = $1 AND admin_type = $2',
            [req.user.user_id, 'super_admin']
        );
        
        let result;
        
        if (existing.rows.length > 0) {
            // Update existing stamp - DO NOT change the ID
            result = await client.query(
                `UPDATE admin_stamps 
                 SET stamp_name = $1, stamp_name_am = $2, stamp_name_om = $3, stamp_name_so = $4,
                     stamp_image_path = $5, stamp_position = $6, stamp_size = $7,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $8
                 RETURNING *`,
                [stamp_name, stamp_name_am, stamp_name_om, stamp_name_so, 
                 req.file.path, stamp_position, stamp_size, existing.rows[0].id]
            );
        } else {
            // Create new stamp - Let ID auto-generate (do NOT specify id)
            result = await client.query(
                `INSERT INTO admin_stamps 
                 (admin_id, admin_type, stamp_name, stamp_name_am, stamp_name_om, stamp_name_so,
                  stamp_image_path, stamp_position, stamp_size, is_approved)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
                 RETURNING *`,
                [req.user.user_id, 'super_admin', stamp_name, stamp_name_am, stamp_name_om, stamp_name_so,
                 req.file.path, stamp_position, stamp_size]
            );
        }
        
        // Also update users table
        await client.query(
            'UPDATE users SET stamp_path = $1, stamp_approved = true WHERE id = $2',
            [req.file.path, req.user.user_id]
        );
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            message: 'Super admin stamp uploaded successfully',
            stamp: result.rows[0]
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Upload super admin stamp error:', error);
        res.status(500).json({ error: 'Failed to upload stamp: ' + error.message });
    } finally {
        client.release();
    }
});

// ============ REGIONAL ADMIN STAMP MANAGEMENT ============

// Upload regional admin stamp
router.post('/regional-admin/stamp', auth, requireRegionalAdmin, upload.single('stamp'), async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { stamp_name, stamp_name_am, stamp_name_om, stamp_name_so, stamp_position, stamp_size } = req.body;
        
        if (!req.file) {
            return res.status(400).json({ error: 'Stamp image is required' });
        }
        
        // Check if regional admin already has a stamp
        const existing = await client.query(
            'SELECT id FROM admin_stamps WHERE admin_id = $1 AND admin_type = $2',
            [req.user.user_id, 'regional_admin']
        );
        
        let result;
        
        if (existing.rows.length > 0) {
            // Update existing stamp
            result = await client.query(
                `UPDATE admin_stamps 
                 SET stamp_name = $1, stamp_name_am = $2, stamp_name_om = $3, stamp_name_so = $4,
                     stamp_image_path = $5, stamp_position = $6, stamp_size = $7,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $8
                 RETURNING *`,
                [stamp_name, stamp_name_am, stamp_name_om, stamp_name_so, 
                 req.file.path, stamp_position, stamp_size, existing.rows[0].id]
            );
        } else {
            // Create new stamp - Let ID auto-generate
            result = await client.query(
                `INSERT INTO admin_stamps 
                 (admin_id, admin_type, region_id, stamp_name, stamp_name_am, stamp_name_om, stamp_name_so,
                  stamp_image_path, stamp_position, stamp_size)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 RETURNING *`,
                [req.user.user_id, 'regional_admin', req.user.region_id, stamp_name, stamp_name_am, stamp_name_om, stamp_name_so,
                 req.file.path, stamp_position, stamp_size]
            );
        }
        
        // Update users table
        await client.query(
            'UPDATE users SET stamp_path = $1, stamp_approved = true WHERE id = $2',
            [req.file.path, req.user.user_id]
        );
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            message: 'Regional admin stamp uploaded successfully',
            stamp: result.rows[0]
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Upload regional admin stamp error:', error);
        res.status(500).json({ error: 'Failed to upload stamp: ' + error.message });
    } finally {
        client.release();
    }
});

// ============ TOWN ADMIN SIGNATURE MANAGEMENT ============

// Upload town admin signature
router.post('/town-admin/signature', auth, requireTownAdmin, upload.single('signature'), async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { signature_name, signature_title } = req.body;
        
        if (!req.file) {
            return res.status(400).json({ error: 'Signature image is required' });
        }
        
        // Check if town admin already has a signature
        const existing = await client.query(
            'SELECT id FROM admin_stamps WHERE admin_id = $1 AND admin_type = $2',
            [req.user.user_id, 'town_admin']
        );
        
        let result;
        
        if (existing.rows.length > 0) {
            // Update existing signature
            result = await client.query(
                `UPDATE admin_stamps 
                 SET signature_path = $1, signature_name = $2, signature_title = $3,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $4
                 RETURNING *`,
                [req.file.path, signature_name, signature_title, existing.rows[0].id]
            );
        } else {
            // Create new signature - Let ID auto-generate
            result = await client.query(
                `INSERT INTO admin_stamps 
                 (admin_id, admin_type, town_id, signature_path, signature_name, signature_title)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING *`,
                [req.user.user_id, 'town_admin', req.user.town_id, req.file.path, signature_name, signature_title]
            );
        }
        
        // Update users table
        await client.query(
            'UPDATE users SET signature_path = $1, signature_name = $2, signature_title = $3 WHERE id = $4',
            [req.file.path, signature_name, signature_title, req.user.user_id]
        );
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            message: 'Town admin signature uploaded successfully',
            signature: result.rows[0]
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Upload town admin signature error:', error);
        res.status(500).json({ error: 'Failed to upload signature: ' + error.message });
    } finally {
        client.release();
    }
});

// Get all stamps for certificate generation (Public - no auth required)
router.get('/certificate-stamps/:townId', async (req, res) => {
    try {
        const { townId } = req.params;
        
        console.log(`🔍 Fetching stamps for town ID: ${townId}`);
        
        // Get town's region
        const town = await pool.query(
            'SELECT region_id FROM towns WHERE id = $1',
            [townId]
        );
        
        const regionId = town.rows[0]?.region_id;
        
        // Get all stamps for this certificate
        const [superStamp, regionalStamp, townSignature] = await Promise.all([
            pool.query(
                `SELECT * FROM admin_stamps 
                 WHERE admin_type = 'super_admin' AND is_active = true 
                 ORDER BY created_at DESC LIMIT 1`,
                []
            ),
            pool.query(
                `SELECT * FROM admin_stamps 
                 WHERE region_id = $1 AND admin_type = 'regional_admin' AND is_active = true 
                 ORDER BY created_at DESC LIMIT 1`,
                [regionId]
            ),
            pool.query(
                `SELECT * FROM admin_stamps 
                 WHERE town_id = $1 AND admin_type = 'town_admin' AND is_active = true 
                 ORDER BY created_at DESC LIMIT 1`,
                [townId]
            )
        ]);
        
        console.log('Stamps found:', {
            superAdmin: !!superStamp.rows[0],
            regionalAdmin: !!regionalStamp.rows[0],
            townAdmin: !!townSignature.rows[0]
        });
        
        res.json({
            super_admin_stamp: superStamp.rows[0] || null,
            regional_admin_stamp: regionalStamp.rows[0] || null,
            town_admin_signature: townSignature.rows[0] || null
        });
        
    } catch (error) {
        console.error('Get certificate stamps error:', error);
        res.status(500).json({ error: 'Failed to fetch stamps: ' + error.message });
    }
});

// Get current admin's stamp/signature
router.get('/my-stamp', auth, async (req, res) => {
    try {
        const stamp = await pool.query(
            `SELECT * FROM admin_stamps 
             WHERE admin_id = $1 AND admin_type = $2 AND is_active = true`,
            [req.user.user_id, req.user.role]
        );
        
        res.json({ stamp: stamp.rows[0] || null });
    } catch (error) {
        console.error('Get my stamp error:', error);
        res.status(500).json({ error: 'Failed to fetch stamp: ' + error.message });
    }
});

// Get assigned staff (for town admin)
router.get('/assigned-staff', auth, async (req, res) => {
    try {
        if (req.user.role !== 'town_admin') {
            return res.status(403).json({ error: 'Access denied' });
        }
        
        const assignedStaff = await pool.query(
            `SELECT 
                u.id,
                u.full_name,
                u.email,
                u.phone,
                tsr.role_name,
                tsr.role_code,
                tsa.assigned_at,
                assigner.full_name as assigned_by_name
             FROM users u
             JOIN town_staff_assignments tsa ON u.id = tsa.user_id
             JOIN town_staff_roles tsr ON tsa.role_id = tsr.id
             LEFT JOIN users assigner ON tsa.assigned_by = assigner.id
             WHERE tsa.town_id = $1 AND tsa.is_active = true
             ORDER BY tsa.assigned_at DESC`,
            [req.user.town_id]
        );
        
        res.json({ assigned_staff: assignedStaff.rows });
    } catch (error) {
        console.error('Get assigned staff error:', error);
        res.status(500).json({ error: 'Failed to fetch assigned staff' });
    }
});

module.exports = router;