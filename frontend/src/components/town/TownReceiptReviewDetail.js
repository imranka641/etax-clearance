import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Alert, Spinner, Badge, Form, Modal, Image } from 'react-bootstrap';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { getUser } from '../../utils/auth';

const TownReceiptReviewDetail = () => {
    const { paymentId } = useParams();
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [payment, setPayment] = useState(null);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState('');
    const [showApproveModal, setShowApproveModal] = useState(false);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [receiptPreview, setReceiptPreview] = useState(null);

    useEffect(() => {
        const currentUser = getUser();
        console.log('Current user:', currentUser);
        
        if (!currentUser) {
            navigate('/login');
            return;
        }
        
        if (currentUser.role !== 'town_admin' && !currentUser.is_super_admin) {
            console.log('User role is not town_admin:', currentUser.role);
            navigate('/login');
            return;
        }
        
        setUser(currentUser);
        
        if (paymentId) {
            fetchPaymentDetails();
        } else {
            setError('No payment ID provided');
            setLoading(false);
        }
    }, [paymentId, navigate]);

    const fetchPaymentDetails = async () => {
        try {
            console.log(`Fetching payment details for ID: ${paymentId}`);
            
            // Try town-admin endpoint first
            try {
                const response = await api.get(`/town-admin/receipt-review/${paymentId}`);
                console.log('Payment details (town-admin):', response.data);
                setPayment(response.data.payment);
                
                // Set receipt preview
                if (response.data.payment?.receipt_file_path) {
                    setReceiptPreview(`http://localhost:5000/${response.data.payment.receipt_file_path}`);
                }
            } catch (townError) {
                console.log('Town-admin endpoint failed, trying staff endpoint...');
                // Fallback to staff endpoint
                const response = await api.get(`/staff/receipt-review/${paymentId}`);
                console.log('Payment details (staff):', response.data);
                setPayment(response.data.payment);
                
                if (response.data.payment?.receipt_file_path) {
                    setReceiptPreview(`http://localhost:5000/${response.data.payment.receipt_file_path}`);
                }
            }
        } catch (error) {
            console.error('Error fetching payment details:', error);
            setError(error.response?.data?.error || 'Failed to load payment details');
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async () => {
        setProcessing(true);
        setError('');

        try {
            // Try town-admin endpoint first
            try {
                await api.post(`/town-admin/receipt-review/${paymentId}/approve`, {
                    staff_notes: 'Payment receipt verified and approved by Town Admin'
                });
            } catch (townError) {
                // Fallback to staff endpoint
                await api.post(`/staff/receipt-review/${paymentId}/approve`, {
                    staff_notes: 'Payment receipt verified and approved by Town Admin'
                });
            }
            
            alert('✅ Payment approved successfully!');
            navigate('/town/dashboard');
        } catch (error) {
            console.error('Approve error:', error);
            setError(error.response?.data?.error || 'Failed to approve payment');
        } finally {
            setProcessing(false);
            setShowApproveModal(false);
        }
    };

    const handleReject = async () => {
        if (!rejectReason.trim()) {
            setError('Please provide a reason for rejection');
            return;
        }

        setProcessing(true);
        setError('');

        try {
            // Try town-admin endpoint first
            try {
                await api.post(`/town-admin/receipt-review/${paymentId}/reject`, {
                    staff_notes: rejectReason
                });
            } catch (townError) {
                // Fallback to staff endpoint
                await api.post(`/staff/receipt-review/${paymentId}/reject`, {
                    staff_notes: rejectReason
                });
            }
            
            alert('❌ Payment rejected successfully!');
            navigate('/town/dashboard');
        } catch (error) {
            console.error('Reject error:', error);
            setError(error.response?.data?.error || 'Failed to reject payment');
        } finally {
            setProcessing(false);
            setShowRejectModal(false);
            setRejectReason('');
        }
    };

    const isImageFile = (filename) => {
        if (!filename) return false;
        const ext = filename.split('.').pop().toLowerCase();
        return ['jpg', 'jpeg', 'png', 'gif'].includes(ext);
    };

    if (loading) {
        return (
            <Container className="mt-5 text-center">
                <Spinner animation="border" role="status">
                    <span className="visually-hidden">Loading...</span>
                </Spinner>
                <p className="mt-3">Loading receipt details...</p>
            </Container>
        );
    }

    if (error) {
        return (
            <Container className="mt-5">
                <Alert variant="danger">
                    <Alert.Heading>Error</Alert.Heading>
                    <p>{error}</p>
                    <hr />
                    <Button variant="outline-primary" onClick={() => navigate('/town/dashboard')}>
                        Back to Dashboard
                    </Button>
                </Alert>
            </Container>
        );
    }

    if (!payment) {
        return (
            <Container className="mt-5">
                <Alert variant="warning">
                    <Alert.Heading>Payment Not Found</Alert.Heading>
                    <p>The receipt you're looking for doesn't exist.</p>
                    <Button variant="primary" onClick={() => navigate('/town/dashboard')}>
                        Back to Dashboard
                    </Button>
                </Alert>
            </Container>
        );
    }

    return (
        <Container className="mt-4">
            <Row>
                <Col>
                    <div className="d-flex justify-content-between align-items-center mb-4">
                        <div>
                            <h2>Review Payment Receipt</h2>
                            <p className="text-muted">Payment ID: #{payment.id}</p>
                        </div>
                        <Button variant="outline-secondary" onClick={() => navigate('/town/dashboard')}>
                            ← Back to Dashboard
                        </Button>
                    </div>

                    {error && <Alert variant="danger">{error}</Alert>}

                    <Row>
                        {/* Payment Information */}
                        <Col md={6}>
                            <Card className="shadow-sm mb-4">
                                <Card.Header className="bg-light">
                                    <h5 className="mb-0">Payment Information</h5>
                                </Card.Header>
                                <Card.Body>
                                    <p><strong>Taxpayer Name:</strong> {payment.taxpayer_name}</p>
                                    <p><strong>TIN:</strong> {payment.tin}</p>
                                    <p><strong>Email:</strong> {payment.email}</p>
                                    <p><strong>Phone:</strong> {payment.phone || 'N/A'}</p>
                                    <hr />
                                    <p><strong>Tax Type:</strong> {payment.tax_type_name}</p>
                                    <p><strong>Amount:</strong> <strong className="text-primary">ETB {payment.amount?.toLocaleString()}</strong></p>
                                    <p><strong>Payment Method:</strong> {payment.payment_method_name}</p>
                                    <p><strong>Account Number:</strong> {payment.account_number}</p>
                                    <p><strong>Submitted:</strong> {new Date(payment.created_at).toLocaleString()}</p>
                                </Card.Body>
                            </Card>
                        </Col>

                        {/* Receipt Preview */}
                        <Col md={6}>
                            <Card className="shadow-sm mb-4">
                                <Card.Header className="bg-warning text-dark">
                                    <h5 className="mb-0">📄 Payment Receipt</h5>
                                </Card.Header>
                                <Card.Body className="text-center">
                                    {receiptPreview ? (
                                        isImageFile(payment.receipt_file_path) ? (
                                            <div>
                                                <Image 
                                                    src={receiptPreview} 
                                                    alt="Payment Receipt" 
                                                    fluid 
                                                    style={{ maxHeight: '400px', border: '1px solid #ddd', borderRadius: '5px' }}
                                                />
                                                <div className="mt-3">
                                                    <Button 
                                                        variant="outline-primary" 
                                                        href={receiptPreview}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        Open Full Size
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div>
                                                <div className="p-4 border rounded bg-light">
                                                    <i className="fas fa-file-pdf fa-3x text-danger mb-3"></i>
                                                    <p>PDF Receipt Document</p>
                                                    <Button 
                                                        variant="outline-danger" 
                                                        href={receiptPreview}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        Download PDF
                                                    </Button>
                                                </div>
                                            </div>
                                        )
                                    ) : (
                                        <Alert variant="warning">
                                            No receipt file available for this payment.
                                        </Alert>
                                    )}
                                </Card.Body>
                            </Card>
                        </Col>
                    </Row>

                    {/* Actions */}
                    <Card className="shadow-sm">
                        <Card.Header className="bg-light">
                            <h5 className="mb-0">Review Actions</h5>
                        </Card.Header>
                        <Card.Body>
                            <div className="d-grid gap-2">
                                <Button 
                                    variant="success" 
                                    size="lg"
                                    onClick={() => setShowApproveModal(true)}
                                    disabled={processing}
                                >
                                    ✅ Approve Payment
                                </Button>

                                <Button 
                                    variant="danger" 
                                    size="lg"
                                    onClick={() => setShowRejectModal(true)}
                                    disabled={processing}
                                >
                                    ❌ Reject Payment
                                </Button>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            {/* Approve Modal */}
            <Modal show={showApproveModal} onHide={() => setShowApproveModal(false)}>
                <Modal.Header closeButton className="bg-success text-white">
                    <Modal.Title>Approve Payment</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <p>Are you sure you want to approve this payment?</p>
                    <p><strong>Taxpayer:</strong> {payment.taxpayer_name}</p>
                    <p><strong>Amount:</strong> ETB {payment.amount?.toLocaleString()}</p>
                    <p><strong>Tax Type:</strong> {payment.tax_type_name}</p>
                    <Alert variant="info">
                        This will mark the payment as completed and update the taxpayer's compliance status.
                    </Alert>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowApproveModal(false)}>
                        Cancel
                    </Button>
                    <Button variant="success" onClick={handleApprove} disabled={processing}>
                        {processing ? 'Approving...' : 'Confirm Approval'}
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* Reject Modal */}
            <Modal show={showRejectModal} onHide={() => setShowRejectModal(false)}>
                <Modal.Header closeButton className="bg-danger text-white">
                    <Modal.Title>Reject Payment</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form.Group>
                        <Form.Label>Reason for Rejection *</Form.Label>
                        <Form.Control
                            as="textarea"
                            rows={4}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Please provide a clear reason for rejecting this payment receipt..."
                            required
                        />
                        <Form.Text className="text-muted">
                            This reason will be visible to the taxpayer.
                        </Form.Text>
                    </Form.Group>
                    <Alert variant="warning" className="mt-3">
                        Rejected payments will require the taxpayer to submit a new payment with a valid receipt.
                    </Alert>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowRejectModal(false)}>
                        Cancel
                    </Button>
                    <Button variant="danger" onClick={handleReject} disabled={processing || !rejectReason.trim()}>
                        {processing ? 'Rejecting...' : 'Confirm Rejection'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default TownReceiptReviewDetail;