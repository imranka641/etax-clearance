import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Form, Alert, Spinner, Table } from 'react-bootstrap';
import api from '../../services/api';
import { getUser } from '../../utils/auth';

const TaxCalculator = () => {
  const [user, setUser] = useState(null);
  const [taxTypes, setTaxTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    tax_type_id: '',
    income: '',
    business_profit: '',
    sales_amount: '',
    purchase_amount: '',
    deductions: ''
  });

  useEffect(() => {
    const currentUser = getUser();
    setUser(currentUser);
    fetchTaxTypes();
  }, []);

  const fetchTaxTypes = async () => {
    try {
      const response = await api.get('/tax/tax-types');
      setTaxTypes(response.data.tax_types);
    } catch (error) {
      console.error('Error fetching tax types:', error);
      setError('Failed to load tax types');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const calculateTax = async (e) => {
    e.preventDefault();
    setCalculating(true);
    setError('');
    setResult(null);

    // Validate required fields
    if (!formData.tax_type_id) {
      setError('Please select a tax type');
      setCalculating(false);
      return;
    }

    try {
      let response;
      
      // Use simple calculation for all tax types
      if (formData.tax_type_id == 1 && formData.income) {
        // Income tax calculation
        response = await api.post('/tax/calculate', {
          tax_type_id: parseInt(formData.tax_type_id),
          current_year_income: parseFloat(formData.income)
        });
      } else if (formData.tax_type_id == 2 && formData.sales_amount) {
        // VAT calculation
        const vatAmount = (parseFloat(formData.sales_amount) - (parseFloat(formData.purchase_amount) || 0)) * 0.15;
        response = {
          data: {
            calculated_tax: Math.max(0, vatAmount).toFixed(2),
            calculation_method: 'vat_calculation'
          }
        };
      } else if (formData.tax_type_id == 3 && formData.business_profit) {
        // Business profit tax calculation
        const profitTax = parseFloat(formData.business_profit) * 0.30;
        response = {
          data: {
            calculated_tax: Math.max(0, profitTax).toFixed(2),
            calculation_method: 'profit_tax_calculation'
          }
        };
      } else {
        // Use backend calculation as fallback
        response = await api.post('/tax/calculate', {
          tax_type_id: parseInt(formData.tax_type_id),
          last_year_tax_amount: parseFloat(formData.last_year_tax_amount) || null,
          current_year_income: parseFloat(formData.income) || null
        });
      }

      setResult(response.data);
    } catch (error) {
      console.error('Calculation error:', error);
      setError('Failed to calculate tax. Please check your inputs and try again.');
    } finally {
      setCalculating(false);
    }
  };

  const quickCalculate = async (taxTypeId) => {
    if (!user?.last_year_tax_amount) {
      setError('Please set your last year tax amount in your profile first.');
      return;
    }

    setCalculating(true);
    setError('');
    setResult(null);

    try {
      const response = await api.post('/tax/calculate', {
        tax_type_id: taxTypeId,
        last_year_tax_amount: parseFloat(user.last_year_tax_amount)
      });
      
      setResult({
        calculated_tax: response.data.calculated_tax,
        calculation_method: response.data.calculation_method,
        tax_type_id: taxTypeId
      });
    } catch (error) {
      console.error('Quick calculation error:', error);
      setError('Failed to calculate tax. Using default calculation.');
      
      // Fallback calculation
      const fallbackTax = parseFloat(user.last_year_tax_amount) * 1.1; // 10% increase
      setResult({
        calculated_tax: fallbackTax.toFixed(2),
        calculation_method: 'fallback_calculation',
        tax_type_id: taxTypeId
      });
    } finally {
      setCalculating(false);
    }
  };

  if (loading) {
    return (
      <Container className="mt-5 text-center">
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading...</span>
        </Spinner>
      </Container>
    );
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex justify-content-between align-items-center">
        <div>
          <h1 className="h4 fw-bold mb-1">Ethiopian Tax Calculator</h1>
          <div className="small" style={{ color: 'var(--text-muted)' }}>
            Calculate Income Tax (Schedule A/C brackets), VAT (15%), or Business Profit Tax (30%)
          </div>
        </div>
      </div>

      {error && <Alert variant="danger" className="mb-0">{error}</Alert>}

      <Row className="g-4">
        {/* Quick Calculator */}
        <Col md={4}>
          <div className="etax-card h-100">
            <h2 className="h6 fw-bold mb-2">Quick Calculate</h2>
            <p className="small mb-3" style={{ color: 'var(--text-muted)' }}>
              Calculate based on your prior year tax record
            </p>
            <div className="d-flex flex-column gap-2">
              {taxTypes.map((taxType) => (
                <button
                  key={taxType.id}
                  type="button"
                  className="etax-btn-outline justify-content-start"
                  onClick={() => quickCalculate(taxType.id)}
                  disabled={calculating}
                >
                  {taxType.name}
                </button>
              ))}
            </div>
            {!user?.last_year_tax_amount && (
              <div className="alert alert-warning mt-3 mb-0 small">
                Set your prior year tax amount in your account profile to use quick calculation.
              </div>
            )}
          </div>
        </Col>

        {/* Advanced Calculator */}
        <Col md={8}>
          <div className="etax-card">
            <h2 className="h6 fw-bold mb-3">Detailed Tax Calculation</h2>
            <Form onSubmit={calculateTax}>
              <Form.Group className="mb-3">
                <Form.Label className="small fw-semibold">Tax Type *</Form.Label>
                <Form.Select
                  name="tax_type_id"
                  value={formData.tax_type_id}
                  onChange={handleInputChange}
                  required
                >
                  <option value="">Select Tax Type</option>
                  {taxTypes.map((type) => (
                    <option key={type.id} value={type.id}>{type.name}</option>
                  ))}
                </Form.Select>
              </Form.Group>

              {(formData.tax_type_id == 1 || !formData.tax_type_id) && (
                <>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-semibold">Annual Income (ETB)</Form.Label>
                    <Form.Control
                      type="number"
                      name="income"
                      value={formData.income}
                      onChange={handleInputChange}
                      placeholder="Enter your annual income"
                      step="0.01"
                      min="0"
                    />
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-semibold">Deductions (ETB)</Form.Label>
                    <Form.Control
                      type="number"
                      name="deductions"
                      value={formData.deductions}
                      onChange={handleInputChange}
                      placeholder="Enter tax deductions"
                      step="0.01"
                      min="0"
                    />
                  </Form.Group>
                </>
              )}

              {formData.tax_type_id == 2 && (
                <>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-semibold">Total Sales (ETB) *</Form.Label>
                    <Form.Control
                      type="number"
                      name="sales_amount"
                      value={formData.sales_amount}
                      onChange={handleInputChange}
                      placeholder="Enter total sales amount"
                      step="0.01"
                      min="0"
                      required
                    />
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-semibold">Total Purchases (ETB)</Form.Label>
                    <Form.Control
                      type="number"
                      name="purchase_amount"
                      value={formData.purchase_amount}
                      onChange={handleInputChange}
                      placeholder="Enter total purchase amount"
                      step="0.01"
                      min="0"
                    />
                  </Form.Group>
                </>
              )}

              {formData.tax_type_id == 3 && (
                <Form.Group className="mb-3">
                  <Form.Label className="small fw-semibold">Business Profit (ETB) *</Form.Label>
                  <Form.Control
                    type="number"
                    name="business_profit"
                    value={formData.business_profit}
                    onChange={handleInputChange}
                    placeholder="Enter business profit"
                    step="0.01"
                    min="0"
                    required
                  />
                </Form.Group>
              )}

              <Form.Group className="mb-3">
                <Form.Label className="small fw-semibold">Last Year Tax Amount (ETB)</Form.Label>
                <Form.Control
                  type="number"
                  name="last_year_tax_amount"
                  value={formData.last_year_tax_amount || ''}
                  onChange={(e) => setFormData((prev) => ({ ...prev, last_year_tax_amount: e.target.value }))}
                  placeholder="Enter last year's tax amount"
                  step="0.01"
                  min="0"
                />
              </Form.Group>

              <button type="submit" className="etax-btn-accent w-100 justify-content-center" disabled={calculating}>
                {calculating ? 'Calculating...' : 'Calculate Tax'}
              </button>
            </Form>

            {result && (
              <div className="mt-4 pt-3 border-top" style={{ borderColor: 'var(--border-color)' }}>
                <div className="alert alert-info mb-3">
                  <div className="fw-bold mb-1">Calculation Result</div>
                  <div className="font-mono fs-5 fw-bold">ETB {Number(result.calculated_tax || 0).toLocaleString()}</div>
                  <div className="small mt-1">Method: {result.calculation_method?.replace(/_/g, ' ')}</div>
                  {result.breakdown && (
                    <Table striped size="sm" className="mt-2 mb-0">
                      <tbody>
                        {Object.entries(result.breakdown).map(([key, value]) => (
                          <tr key={key}>
                            <td className="text-capitalize">{key.replace(/_/g, ' ')}</td>
                            <td className="font-mono text-end">{String(value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </div>
              </div>
            )}
          </div>
        </Col>
      </Row>
    </div>
  );
};

export default TaxCalculator;