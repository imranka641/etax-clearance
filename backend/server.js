const express = require('express');
const cors = require('cors');
const path = require('path');
const pool = require('./config/database');
require('dotenv').config();

// Import all routes
const authRoutes = require('./routes/auth');
const applicationRoutes = require('./routes/applications');
const staffRoutes = require('./routes/staff');
const taxRoutes = require('./routes/tax');
const adminRoutes = require('./routes/admin');
const locationRoutes = require('./routes/locations');
const townAdminRoutes = require('./routes/townAdmin');
const regionalAdminRoutes = require('./routes/regionalAdmin');
const townTaxManagerRoutes = require('./routes/townTaxManager'); // Add this
const taxpayerRoutes = require('./routes/taxpayer'); // Add this
const tccRoutes = require('./routes/tcc');
const publicRoutes = require('./routes/public');
const stampRoutes = require('./routes/stampRoutes');
const messageRoutes = require('./routes/messages');
const taxReductionRoutes = require('./routes/taxReduction');
const advancedPredictionRoutes = require('./routes/advancedPrediction');
const townStaffRoutes = require('./routes/townStaff');
const app = express();

app.use('/api/messages', messageRoutes);
app.use('/api/tax-reduction', taxReductionRoutes);
app.use('/api/tax', advancedPredictionRoutes);
// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));
app.use('/api/town-staff', townStaffRoutes);
// Register all routes
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/tax', taxRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/town-admin', townAdminRoutes);
app.use('/api/regional-admin', regionalAdminRoutes);
app.use('/api/town-tax', townTaxManagerRoutes); // Add this
app.use('/api/taxpayer', taxpayerRoutes); // Add this
app.use('/api/tcc', tccRoutes); 
app.use('/api/public', publicRoutes);
app.use('/api/stamp', stampRoutes);
app.get('/', (req, res) => {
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

// Health check
app.get('/api/health', (req, res) => {
    pool.query('SELECT 1')
        .then(() => {
            res.json({
                status: 'OK',
                service: 'Tax Clearance Backend',
                time: new Date().toISOString(),
                database: 'Connected',
                routes: {
                    taxpayer: '/api/taxpayer/*',
                    townTax: '/api/town-tax/*'
                }
            });
        })
        .catch(error => {
            console.error('Health check could not reach PostgreSQL:', error.message);
            res.status(503).json({
                status: 'ERROR',
                service: 'Tax Clearance Backend',
                time: new Date().toISOString(),
                database: 'Disconnected'
            });
        });
});

app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        path: req.originalUrl
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`📍 Health check: http://localhost:${PORT}/api/health`);
    console.log(`📍 Taxpayer routes: http://localhost:${PORT}/api/taxpayer/*`);
    console.log(`📍 Town Tax routes: http://localhost:${PORT}/api/town-tax/*`);
});
