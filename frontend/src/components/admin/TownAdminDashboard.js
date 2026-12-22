import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Badge, Button, Alert, Spinner, ProgressBar, Nav, Tab } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { getUser } from '../../utils/auth';
import { useLanguage } from '../../contexts/LanguageContext';

const TownAdminDashboard = () => {
    const [user, setUser] = useState(null);
    const [stats, setStats] = useState({});
    const [pendingReceipts, setPendingReceipts] = useState([]);
    const [pendingTCC, setPendingTCC] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('receipts');
    const navigate = useNavigate();
    const { t } = useLanguage();

    useEffect(() => {
        const currentUser = getUser();
        if (!currentUser || currentUser.role !== 'town_admin') {
            navigate('/login');
            return;
        }
        setUser(currentUser);
        fetchDashboardData();
        
        // Refresh every 30 seconds
        const interval = setInterval(fetchDashboardData, 30000);
        return () => clearInterval(interval);
    }, [navigate]);

    const fetchDashboardData = async () => {
        try {
            // Fetch stats
            const statsRes = await api.get('/town-admin/stats');
            console.log('Stats response:', statsRes.data);
            setStats(statsRes.data);
            
            // Fetch pending receipts
            const receiptsRes = await api.get('/town-admin/pending-receipts');
            console.log('Receipts response:', receiptsRes.data);
            setPendingReceipts(receiptsRes.data.receipts || []);
            
            // Fetch pending TCC applications
            const tccRes = await api.get('/town-admin/pending-tcc');
            console.log('TCC response:', tccRes.data);
            setPendingTCC(tccRes.data.applications || []);
            
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
            console.error('Error response:', error.response?.data);
            setError('Failed to load dashboard data: ' + (error.response?.data?.error || error.message));
        } finally {
            setLoading(false);
        }
    };

    const getStatusVariant = (status) => {
        switch (status) {
            case 'approved': return 'success';
            case 'rejected': return 'danger';
            case 'pending': return 'warning';
            case 'under_review': return 'info';
            case 'completed': return 'success';
            default: return 'secondary';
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
        <Container fluid className="mt-4">
            {/* Header */}
            <Row className="mb-4">
                <Col>
                    <div className="d-flex justify-content-between align-items-center">
                        <div>
                            <h2>🏛️ Town Admin Dashboard</h2>
                            <p className="text-muted mb-0">
                                {user?.full_name} | {user?.town_name || 'Town'} Administration
                            </p>
                        </div>
                        <Badge bg="info" className="fs-6">
                            Last Updated: {new Date().toLocaleTimeString()}
                        </Badge>
                    </div>
                </Col>
            </Row>

            {error && <Alert variant="danger">{error}</Alert>}

            {/* Key Metrics Cards */}
            <Row className="mb-4">
                <Col xl={3} md={6} className="mb-3">
                    <Card className="border-primary h-100">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-muted mb-2">Monthly Target</h6>
                                    <h3 className="text-primary">ETB {stats.monthly_target?.toLocaleString() || 0}</h3>
                                </div>
                                <div className="bg-primary bg-opacity-10 p-3 rounded">
                                    <i className="fas fa-bullseye fa-2x text-primary"></i>
                                </div>
                            </div>
                            <ProgressBar 
                                now={stats.target_percentage || 0} 
                                label={`${stats.target_percentage || 0}%`}
                                variant="primary"
                                className="mt-3"
                            />
                        </Card.Body>
                    </Card>
                </Col>

                <Col xl={3} md={6} className="mb-3">
                    <Card className="border-success h-100">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-muted mb-2">Collected This Month</h6>
                                    <h3 className="text-success">ETB {stats.monthly_collected?.toLocaleString() || 0}</h3>
                                </div>
                                <div className="bg-success bg-opacity-10 p-3 rounded">
                                    <i className="fas fa-coins fa-2x text-success"></i>
                                </div>
                            </div>
                            <small className="text-muted">
                                vs last month: {stats.monthly_growth || 0}% 
                                {stats.monthly_growth > 0 ? '↑' : '↓'}
                            </small>
                        </Card.Body>
                    </Card>
                </Col>

                <Col xl={3} md={6} className="mb-3">
                    <Card className="border-warning h-100">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-muted mb-2">Pending Reviews</h6>
                                    <h3 className="text-warning">{stats.pending_reviews || 0}</h3>
                                </div>
                                <div className="bg-warning bg-opacity-10 p-3 rounded">
                                    <i className="fas fa-clock fa-2x text-warning"></i>
                                </div>
                            </div>
                            <small className="text-muted">
                                Receipts: {stats.pending_receipts || 0} | TCC: {stats.pending_tcc || 0}
                            </small>
                        </Card.Body>
                    </Card>
                </Col>

                <Col xl={3} md={6} className="mb-3">
                    <Card className="border-info h-100">
                        <Card.Body>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <h6 className="text-muted mb-2">Total Taxpayers</h6>
                                    <h3 className="text-info">{stats.total_taxpayers || 0}</h3>
                                </div>
                                <div className="bg-info bg-opacity-10 p-3 rounded">
                                    <i className="fas fa-users fa-2x text-info"></i>
                                </div>
                            </div>
                            <small className="text-muted">
                                Active this month: {stats.active_taxpayers || 0}
                            </small>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Main Tabs */}
            <Card className="shadow-sm">
                <Card.Header className="bg-light">
                    <Nav variant="tabs" activeKey={activeTab} onSelect={setActiveTab}>
                        <Nav.Item>
                            <Nav.Link eventKey="receipts">
                                📄 Pending Receipts ({pendingReceipts.length})
                            </Nav.Link>
                        </Nav.Item>
                        <Nav.Item>
                            <Nav.Link eventKey="tcc">
                                📋 Pending TCC Applications ({pendingTCC.length})
                            </Nav.Link>
                        </Nav.Item>
                        <Nav.Item>
                            <Nav.Link eventKey="performance">
                                📊 Performance Metrics
                            </Nav.Link>
                        </Nav.Item>
                    </Nav>
                </Card.Header>
                <Card.Body>
                    <Tab.Content>
                        {/* Pending Receipts Tab - FIXED: Changed to /town/receipt-review */}
                        <Tab.Pane active={activeTab === 'receipts'}>
                            {pendingReceipts.length === 0 ? (
                                <div className="text-center py-5">
                                    <i className="fas fa-check-circle fa-3x text-success mb-3"></i>
                                    <p className="text-muted">No pending receipts! All caught up.</p>
                                </div>
                            ) : (
                                <Table responsive striped hover>
                                    <thead>
                                        <tr>
                                            <th>Taxpayer</th>
                                            <th>TIN</th>
                                            <th>Tax Type</th>
                                            <th>Amount</th>
                                            <th>Date</th>
                                            <th>Status</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pendingReceipts.map(receipt => (
                                            <tr key={receipt.id}>
                                                <td>
                                                    <strong>{receipt.taxpayer_name}</strong>
                                                    <br />
                                                    <small className="text-muted">{receipt.taxpayer_email}</small>
                                                </td>
                                                <td>{receipt.tin}</td>
                                                <td>{receipt.tax_type_name}</td>
                                                <td>ETB {receipt.amount?.toLocaleString()}</td>
                                                <td>{new Date(receipt.created_at).toLocaleDateString()}</td>
                                                <td>
                                                    <Badge bg={getStatusVariant(receipt.status)}>
                                                        {receipt.status}
                                                    </Badge>
                                                </td>
                                                <td>
                                                    <Button 
                                                        size="sm" 
                                                        variant="primary"
                                                        onClick={() => navigate(`/town/receipt-review/${receipt.id}`)}
                                                    >
                                                        Review Receipt
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            )}
                        </Tab.Pane>

                        {/* Pending TCC Applications Tab */}
                        <Tab.Pane active={activeTab === 'tcc'}>
                            {pendingTCC.length === 0 ? (
                                <div className="text-center py-5">
                                    <i className="fas fa-check-circle fa-3x text-success mb-3"></i>
                                    <p className="text-muted">No pending TCC applications!</p>
                                </div>
                            ) : (
                                <Table responsive striped hover>
                                    <thead>
                                        <tr>
                                            <th>Application #</th>
                                            <th>Taxpayer</th>
                                            <th>TIN</th>
                                            <th>Business</th>
                                            <th>Purpose</th>
                                            <th>Submitted</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pendingTCC.map(app => (
                                            <tr key={app.id}>
                                                <td>{app.application_number || `#${app.id}`}</td>
                                                <td>
                                                    <strong>{app.taxpayer_name}</strong>
                                                </td>
                                                <td>{app.tin}</td>
                                                <td>{app.business_name}</td>
                                                <td>{app.purpose?.replace(/_/g, ' ') || 'N/A'}</td>
                                                <td>{new Date(app.submitted_at).toLocaleDateString()}</td>
                                                <td>
                                                    <Button 
                                                        size="sm" 
                                                        variant="primary"
                                                        onClick={() => navigate(`/town/tcc-review/${app.id}`)}
                                                    >
                                                        Review Application
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            )}
                        </Tab.Pane>

                        {/* Performance Metrics Tab */}
                        <Tab.Pane active={activeTab === 'performance'}>
                            <Row>
                                <Col md={6}>
                                    <Card className="mb-4">
                                        <Card.Header>
                                            <h6 className="mb-0">Monthly Performance</h6>
                                        </Card.Header>
                                        <Card.Body>
                                            <div className="mb-4">
                                                <h6>Tax Collection Target</h6>
                                                <ProgressBar>
                                                    <ProgressBar 
                                                        striped 
                                                        variant="success" 
                                                        now={stats.target_percentage || 0} 
                                                        key={1} 
                                                        label={`Achieved: ${stats.target_percentage || 0}%`}
                                                    />
                                                    <ProgressBar 
                                                        striped 
                                                        variant="warning" 
                                                        now={100 - (stats.target_percentage || 0)} 
                                                        key={2} 
                                                        label={`Remaining: ${100 - (stats.target_percentage || 0)}%`}
                                                    />
                                                </ProgressBar>
                                                <div className="d-flex justify-content-between mt-2">
                                                    <small>Collected: ETB {stats.monthly_collected?.toLocaleString()}</small>
                                                    <small>Target: ETB {stats.monthly_target?.toLocaleString()}</small>
                                                </div>
                                            </div>

                                            <div className="mb-4">
                                                <h6>Processing Efficiency</h6>
                                                <ProgressBar 
                                                    variant="info" 
                                                    now={stats.efficiency_rate || 0} 
                                                    label={`${stats.efficiency_rate || 0}%`}
                                                />
                                                <div className="d-flex justify-content-between mt-2">
                                                    <small>Avg Response Time: {stats.avg_response_time || 0} hours</small>
                                                    <small>Target: 24 hours</small>
                                                </div>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                </Col>

                                <Col md={6}>
                                    <Card className="mb-4">
                                        <Card.Header>
                                            <h6 className="mb-0">Quick Stats</h6>
                                        </Card.Header>
                                        <Card.Body>
                                            <Table borderless size="sm">
                                                <tbody>
                                                    <tr>
                                                        <td>Approved Receipts (This Month):</td>
                                                        <td><Badge bg="success">{stats.approved_receipts || 0}</Badge></td>
                                                    </tr>
                                                    <tr>
                                                        <td>Rejected Receipts (This Month):</td>
                                                        <td><Badge bg="danger">{stats.rejected_receipts || 0}</Badge></td>
                                                    </tr>
                                                    <tr>
                                                        <td>TCC Applications Approved:</td>
                                                        <td><Badge bg="success">{stats.approved_tcc || 0}</Badge></td>
                                                    </tr>
                                                    <tr>
                                                        <td>Approval Rate:</td>
                                                        <td><Badge bg="info">{stats.approval_rate || 0}%</Badge></td>
                                                    </tr>
                                                </tbody>
                                            </Table>
                                        </Card.Body>
                                    </Card>

                                    <Card>
                                        <Card.Header>
                                            <h6 className="mb-0">Quick Actions</h6>
                                        </Card.Header>
                                        <Card.Body>
                                            <div className="d-grid gap-2">
                                                <Button variant="primary" onClick={() => navigate('/town/receipt-review')}>
                                                    📄 Review Next Receipt
                                                </Button>
                                                <Button variant="success" onClick={() => navigate('/town/tcc-review')}>
                                                    📋 Review Next TCC
                                                </Button>
                                                <Button variant="info" onClick={() => navigate('/town/reports')}>
                                                    📊 Generate Report
                                                </Button>
                                                <Button variant="secondary" onClick={fetchDashboardData}>
                                                    🔄 Refresh Data
                                                </Button>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                </Col>
                            </Row>
                        </Tab.Pane>
                    </Tab.Content>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default TownAdminDashboard;