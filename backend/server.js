const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const pool = require('./config/database');
require('dotenv').config();

const uploadDirs = [
    'uploads',
    'uploads/ids',
    'uploads/receipts',
    'uploads/stamps',
    'uploads/staff-stamps',
    'uploads/taxpayer-docs',
    'uploads/reduction-requests'
];
for (const dir of uploadDirs) {
    fs.mkdirSync(path.join(process.cwd(), dir), { recursive: true });
}

const authRoutes = require('./routes/auth');
const applicationRoutes = require('./routes/applications');
const staffRoutes = require('./routes/staff');
const taxRoutes = require('./routes/tax');
const adminRoutes = require('./routes/admin');
const locationRoutes = require('./routes/locations');
const townAdminRoutes = require('./routes/townAdmin');
const regionalAdminRoutes = require('./routes/regionalAdmin');
const townTaxManagerRoutes = require('./routes/townTaxManager');
const taxpayerRoutes = require('./routes/taxpayer');
const tccRoutes = require('./routes/tcc');
const publicRoutes = require('./routes/public');
const stampRoutes = require('./routes/stampRoutes');
const messageRoutes = require('./routes/messages');
const taxReductionRoutes = require('./routes/taxReduction');
const advancedPredictionRoutes = require('./routes/advancedPrediction');
const townStaffRoutes = require('./routes/townStaff');
const workflowRoutes = require('./routes/workflow');
const v2AdminRoutes = require('./routes/v2Admin');
const usersRoutes = require('./routes/users');
const taxPredictionRoutes = require('./routes/taxPrediction');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.use('/api/v2/applications', workflowRoutes);
app.use('/api/v2', v2AdminRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/tax-prediction', taxPredictionRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/tax-reduction', taxReductionRoutes);
app.use('/api/tax', advancedPredictionRoutes);
app.use('/api/town-staff', townStaffRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/tax', taxRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/town-admin', townAdminRoutes);
app.use('/api/regional-admin', regionalAdminRoutes);
app.use('/api/town-tax', townTaxManagerRoutes);
app.use('/api/taxpayer', taxpayerRoutes);
app.use('/api/tcc', tccRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/stamp', stampRoutes);

app.get('/api', (req, res) => {
    res.json({
        status: 'OK',
        message: 'Ethiopian Tax Clearance System API is running',
        version: '1.0.0',
        endpoints: {
            health: '/api/health',
            auth: '/api/auth',
            tax: '/api/tax',
            tcc: '/api/tcc',
            admin: '/api/admin'
        }
    });
});

app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({
            status: 'OK',
            service: 'Tax Clearance Backend',
            time: new Date().toISOString(),
            database: pool.isFallback ? 'Fallback store' : 'Connected',
            routes: {
                taxpayer: '/api/taxpayer/*',
                townTax: '/api/town-tax/*'
            }
        });
    } catch (error) {
        console.error('Health check could not reach the database:', error.message);
        res.status(503).json({
            status: 'ERROR',
            service: 'Tax Clearance Backend',
            time: new Date().toISOString(),
            database: 'Disconnected'
        });
    }
});

app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'Not Found',
        path: req.originalUrl
    });
});

const frontendBuildPath = path.resolve(__dirname, '../frontend/build');
const indexHtmlPath = path.join(frontendBuildPath, 'index.html');
let buildingFrontend = false;

function ensureFrontendBuilt() {
    if (fs.existsSync(indexHtmlPath) || buildingFrontend || process.env.SKIP_AUTO_BUILD === 'true') {
        return;
    }
    const { spawn } = require('child_process');
    buildingFrontend = true;
    console.log('[Frontend] build/index.html missing — running frontend build...');
    const buildProc = spawn('npm', ['run', 'build', '--workspace=frontend'], {
        cwd: path.resolve(__dirname, '..'),
        stdio: 'inherit'
    });
    buildProc.on('close', (code) => {
        buildingFrontend = false;
        console.log(`[Frontend] build finished with exit code ${code}`);
    });
    buildProc.on('error', (err) => {
        buildingFrontend = false;
        console.error('[Frontend] build error:', err.message);
    });
}

ensureFrontendBuilt();
app.use(express.static(frontendBuildPath));
app.use((req, res) => {
    if (!fs.existsSync(indexHtmlPath)) {
        ensureFrontendBuilt();
        return res.status(503).type('text').send('Frontend build is not ready.');
    }
    res.sendFile(indexHtmlPath, (error) => {
        if (error && !res.headersSent) {
            res.status(500).json({ error: 'Failed to serve application entry point' });
        }
    });
});

app.use((error, req, res, next) => {
    console.error('Unhandled Express error:', error);
    if (res.headersSent) return next(error);
    res.status(error.status || 500).json({ error: error.message || 'Internal server error' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
});
