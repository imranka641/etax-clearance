const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');
const AdvancedPredictionService = require('../services/AdvancedPredictionService');
const router = express.Router();

// Get advanced tax prediction
router.get('/predict-advanced', auth, async (req, res) => {
    try {
        const userId = req.user.user_id;
        const taxTypeId = req.query.tax_type_id || 1;
        const period = req.query.period || new Date().toISOString();
        
        const prediction = await AdvancedPredictionService.getPredictionWithExplanation(userId, taxTypeId, period);
        
        res.json(prediction);
        
    } catch (error) {
        console.error('Advanced prediction error:', error);
        res.status(500).json({ error: 'Failed to generate prediction' });
    }
});

// Get prediction history
router.get('/prediction-history', auth, async (req, res) => {
    try {
        const history = await pool.query(
            `SELECT * FROM prediction_logs 
             WHERE user_id = $1 
             ORDER BY prediction_date DESC 
             LIMIT 10`,
            [req.user.user_id]
        );
        
        res.json({ history: history.rows });
        
    } catch (error) {
        console.error('Prediction history error:', error);
        res.status(500).json({ error: 'Failed to fetch prediction history' });
    }
});

// Get tax saving suggestions
router.get('/suggestions', auth, async (req, res) => {
    try {
        const suggestions = await AdvancedPredictionService.getTaxSavingSuggestions(req.user.user_id);
        res.json({ suggestions });
        
    } catch (error) {
        console.error('Suggestions error:', error);
        res.status(500).json({ error: 'Failed to fetch suggestions' });
    }
});

// Get economic indicators
router.get('/economic-indicators', auth, async (req, res) => {
    try {
        const indicators = await pool.query(
            `SELECT * FROM economic_indicators 
             ORDER BY year DESC, quarter DESC 
             LIMIT 4`
        );
        
        res.json({ indicators: indicators.rows });
        
    } catch (error) {
        console.error('Economic indicators error:', error);
        res.status(500).json({ error: 'Failed to fetch economic indicators' });
    }
});

module.exports = router;