const pool = require('../config/database');

class AdvancedPredictionService {
    
    // Main prediction method with multiple factors
    async predictTax(userId, taxTypeId, period) {
        try {
            // Get historical data
            const historicalData = await this.getHistoricalData(userId);
            
            // Get business profile
            const businessProfile = await this.getBusinessProfile(userId);
            
            // Get economic indicators
            const economicIndicators = await this.getEconomicIndicators(businessProfile.region_id);
            
            // Get seasonality factor
            const seasonality = await this.getSeasonalityFactor(businessProfile.business_type, period);
            
            // Calculate prediction using multiple factors
            const prediction = this.calculatePrediction(
                historicalData,
                businessProfile,
                economicIndicators,
                seasonality
            );
            
            // Log prediction
            await this.logPrediction(userId, prediction);
            
            return prediction;
            
        } catch (error) {
            console.error('Prediction error:', error);
            throw error;
        }
    }
    
    async getHistoricalData(userId) {
        const query = `
            SELECT 
                EXTRACT(YEAR FROM payment_date) as year,
                EXTRACT(MONTH FROM payment_date) as month,
                SUM(paid_amount) as total_paid,
                COUNT(*) as payment_count
            FROM tax_payments
            WHERE user_id = $1 
            AND payment_status = 'completed'
            GROUP BY year, month
            ORDER BY year DESC, month DESC
            LIMIT 12
        `;
        
        const result = await pool.query(query, [userId]);
        return result.rows;
    }
    
    async getBusinessProfile(userId) {
        const query = `
            SELECT 
                u.business_type,
                u.business_name,
                u.region_id,
                u.town_id,
                tp.last_year_income,
                tp.last_year_tax_paid,
                tp.employee_count,
                tp.business_start_date,
                EXTRACT(YEAR FROM AGE(CURRENT_DATE, tp.business_start_date)) as years_in_business
            FROM users u
            LEFT JOIN taxpayer_profiles tp ON u.id = tp.user_id
            WHERE u.id = $1
        `;
        
        const result = await pool.query(query, [userId]);
        return result.rows[0] || {};
    }
    
    async getEconomicIndicators(regionId) {
        const query = `
            SELECT 
                indicator_name,
                AVG(indicator_value) as avg_value
            FROM economic_indicators
            WHERE region_id = $1 OR region_id IS NULL
            GROUP BY indicator_name
        `;
        
        const result = await pool.query(query, [regionId]);
        
        const indicators = {};
        result.rows.forEach(row => {
            indicators[row.indicator_name] = parseFloat(row.avg_value);
        });
        
        return {
            inflation_rate: indicators.inflation_rate || 8.5,
            gdp_growth: indicators.gdp_growth || 5.6,
            industry_growth: indicators.industry_growth || 6.2
        };
    }
    
    async getSeasonalityFactor(businessType, period) {
        const month = new Date(period).getMonth() + 1;
        
        const query = `
            SELECT expected_growth_rate
            FROM business_seasonality
            WHERE business_type = $1 AND month = $2
        `;
        
        const result = await pool.query(query, [businessType, month]);
        
        if (result.rows.length > 0) {
            return {
                has_seasonality: true,
                growth_rate: parseFloat(result.rows[0].expected_growth_rate) / 100,
                month: month
            };
        }
        
        return {
            has_seasonality: false,
            growth_rate: 0,
            month: month
        };
    }
    
    calculatePrediction(historicalData, businessProfile, economicIndicators, seasonality) {
        // Base calculation using historical data
        let basePrediction = 0;
        
        if (historicalData.length > 0) {
            // Calculate average of last 3 years or available data
            const recentPayments = historicalData.slice(0, 3);
            const sum = recentPayments.reduce((acc, data) => acc + parseFloat(data.total_paid), 0);
            basePrediction = sum / recentPayments.length;
        } else if (businessProfile.last_year_tax_paid) {
            basePrediction = parseFloat(businessProfile.last_year_tax_paid);
        } else {
            basePrediction = 10000; // Minimum default
        }
        
        // Apply business growth factor
        let growthFactor = 1.0;
        
        // Factor 1: Years in business (new businesses have higher growth)
        const yearsInBusiness = businessProfile.years_in_business || 0;
        if (yearsInBusiness < 3) {
            growthFactor *= 1.2; // 20% higher growth for new businesses
        } else if (yearsInBusiness < 7) {
            growthFactor *= 1.1; // 10% higher growth for established
        }
        
        // Factor 2: Employee count change (more employees = more tax)
        const employeeCount = businessProfile.employee_count || 1;
        if (employeeCount > 20) {
            growthFactor *= 1.15;
        } else if (employeeCount > 10) {
            growthFactor *= 1.08;
        }
        
        // Factor 3: Economic indicators
        const economicFactor = 1 + (economicIndicators.gdp_growth / 100);
        growthFactor *= economicFactor;
        
        // Factor 4: Inflation impact
        const inflationFactor = 1 + (economicIndicators.inflation_rate / 100);
        growthFactor *= inflationFactor;
        
        // Factor 5: Seasonality
        if (seasonality.has_seasonality) {
            growthFactor *= (1 + seasonality.growth_rate);
        }
        
        // Final calculation
        let predictedAmount = basePrediction * growthFactor;
        
        // Apply confidence scoring
        let confidenceScore = 85; // Base confidence
        
        // Adjust confidence based on data availability
        if (historicalData.length === 0) {
            confidenceScore -= 30;
        }
        if (!businessProfile.last_year_tax_paid) {
            confidenceScore -= 20;
        }
        if (yearsInBusiness < 1) {
            confidenceScore -= 15;
        }
        
        // Ensure reasonable bounds
        predictedAmount = Math.max(predictedAmount, 5000); // Minimum 5000 ETB
        predictedAmount = Math.min(predictedAmount, basePrediction * 2.5); // Max 250% of base
        
        return {
            predicted_amount: Math.round(predictedAmount),
            base_amount: Math.round(basePrediction),
            growth_factor: growthFactor,
            confidence_score: Math.max(0, Math.min(100, confidenceScore)),
            factors_used: {
                years_in_business: yearsInBusiness,
                employee_count: employeeCount,
                economic_growth: economicIndicators.gdp_growth,
                inflation: economicIndicators.inflation_rate,
                seasonality: seasonality.has_seasonality ? seasonality.growth_rate : 0
            },
            breakdown: {
                historical_average: Math.round(basePrediction),
                growth_multiplier: growthFactor,
                final_amount: Math.round(predictedAmount)
            }
        };
    }
    
    async logPrediction(userId, prediction) {
        const query = `
            INSERT INTO prediction_logs 
            (user_id, predicted_amount, factors_used, confidence_score)
            VALUES ($1, $2, $3, $4)
        `;
        
        await pool.query(query, [
            userId,
            prediction.predicted_amount,
            JSON.stringify(prediction.factors_used),
            prediction.confidence_score
        ]);
    }
    
    // Get prediction with explanations for taxpayer
    async getPredictionWithExplanation(userId, taxTypeId, period) {
        const prediction = await this.predictTax(userId, taxTypeId, period);
        
        // Generate human-readable explanation
        let explanation = [];
        
        if (prediction.factors_used.years_in_business < 3) {
            explanation.push("Your business is relatively new, showing higher growth potential.");
        }
        
        if (prediction.factors_used.employee_count > 10) {
            explanation.push(`With ${prediction.factors_used.employee_count} employees, your tax obligation reflects business expansion.`);
        }
        
        if (prediction.factors_used.seasonality > 0) {
            explanation.push(`Current month shows seasonal business activity with ${Math.round(prediction.factors_used.seasonality * 100)}% expected growth.`);
        }
        
        explanation.push(`Economic growth at ${prediction.factors_used.economic_growth}% and inflation at ${prediction.factors_used.inflation}% are factored in.`);
        
        return {
            ...prediction,
            explanation: explanation,
            suggestions: await this.getTaxSavingSuggestions(userId)
        };
    }
    
    async getTaxSavingSuggestions(userId) {
        const query = `
            SELECT 
                tp.last_year_tax_paid,
                tp.employee_count,
                tp.business_type
            FROM taxpayer_profiles tp
            WHERE tp.user_id = $1
        `;
        
        const result = await pool.query(query, [userId]);
        const profile = result.rows[0];
        
        const suggestions = [];
        
        if (profile && profile.employee_count > 0) {
            suggestions.push({
                type: "employee_benefits",
                title: "Employee Benefits Deduction",
                description: "You may be eligible for tax deductions on employee benefits and training expenses.",
                estimated_savings: profile.last_year_tax_paid * 0.05
            });
        }
        
        suggestions.push({
            type: "early_payment",
            title: "Early Payment Discount",
            description: "Pay before the due date to receive a 5% discount on your tax amount.",
            estimated_savings: "5% of total tax"
        });
        
        suggestions.push({
            type: "investment",
            title: "Business Investment Incentive",
            description: "Invest in approved business equipment and claim capital allowance deductions.",
            estimated_savings: "Up to 20% of investment amount"
        });
        
        return suggestions;
    }
}

module.exports = new AdvancedPredictionService();