import React, { useState, useEffect, useRef } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner, Image, Tab, Tabs, Modal } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { getUser } from '../../utils/auth';

const StampManagement = () => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [activeTab, setActiveTab] = useState('stamp');
    const [showDrawModal, setShowDrawModal] = useState(false);
    
    // Stamp data
    const [stamp, setStamp] = useState(null);
    const [stampData, setStampData] = useState({
        stamp_name: '',
        stamp_name_am: '',
        stamp_name_om: '',
        stamp_name_so: '',
        stamp_position: 'bottom_right',
        stamp_size: 'medium'
    });
    const [stampFile, setStampFile] = useState(null);
    const [stampPreview, setStampPreview] = useState(null);
    
    // Signature data
    const [signature, setSignature] = useState(null);
    const [signatureData, setSignatureData] = useState({
        signature_name: '',
        signature_title: ''
    });
    const [signatureFile, setSignatureFile] = useState(null);
    const [signaturePreview, setSignaturePreview] = useState(null);
    
    // Drawing canvas reference
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [signaturePadData, setSignaturePadData] = useState(null);
    
    const navigate = useNavigate();

    useEffect(() => {
        const currentUser = getUser();
        if (!currentUser) {
            navigate('/login');
            return;
        }
        
        const allowedRoles = ['super_admin', 'regional_admin', 'town_admin'];
        if (!allowedRoles.includes(currentUser.role)) {
            navigate('/dashboard');
            return;
        }
        
        setUser(currentUser);
        fetchStampData();
    }, [navigate]);

    const fetchStampData = async () => {
        try {
            const response = await api.get('/stamp/my-stamp');
            const stampData = response.data.stamp;
            
            if (stampData) {
                setStamp(stampData);
                setStampData({
                    stamp_name: stampData.stamp_name || '',
                    stamp_name_am: stampData.stamp_name_am || '',
                    stamp_name_om: stampData.stamp_name_om || '',
                    stamp_name_so: stampData.stamp_name_so || '',
                    stamp_position: stampData.stamp_position || 'bottom_right',
                    stamp_size: stampData.stamp_size || 'medium'
                });
                
                if (stampData.signature_path) {
                    setSignature(stampData);
                    setSignatureData({
                        signature_name: stampData.signature_name || '',
                        signature_title: stampData.signature_title || ''
                    });
                    setSignaturePreview(`http://localhost:5000/${stampData.signature_path}`);
                }
                
                if (stampData.stamp_image_path) {
                    setStampPreview(`http://localhost:5000/${stampData.stamp_image_path}`);
                }
            }
        } catch (error) {
            console.error('Error fetching stamp:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleStampFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/svg+xml'];
            if (!validTypes.includes(file.type)) {
                setError('Please upload JPEG, PNG, GIF, or SVG files only');
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                setError('File size must be less than 5MB');
                return;
            }
            setStampFile(file);
            setStampPreview(URL.createObjectURL(file));
        }
    };

    const handleSignatureFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/svg+xml'];
            if (!validTypes.includes(file.type)) {
                setError('Please upload JPEG, PNG, GIF, or SVG files only');
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                setError('File size must be less than 5MB');
                return;
            }
            setSignatureFile(file);
            setSignaturePreview(URL.createObjectURL(file));
        }
    };

    const startDrawing = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        
        setIsDrawing(true);
        const x = (e.clientX - rect.left) * (canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (canvas.height / rect.height);
        
        ctx.beginPath();
        ctx.moveTo(x, y);
    };

    const draw = (e) => {
        if (!isDrawing) return;
        
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        
        const x = (e.clientX - rect.left) * (canvas.width / rect.width);
        const y = (e.clientY - rect.top) * (canvas.height / rect.height);
        
        ctx.lineTo(x, y);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();
    };

    const stopDrawing = () => {
        setIsDrawing(false);
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        setSignaturePadData(null);
    };

    const saveSignatureFromCanvas = async () => {
        const canvas = canvasRef.current;
        const signatureImage = canvas.toDataURL('image/png');
        
        // Convert base64 to blob
        const blob = await fetch(signatureImage).then(res => res.blob());
        const file = new File([blob], 'signature.png', { type: 'image/png' });
        
        setSignatureFile(file);
        setSignaturePreview(signatureImage);
        setShowDrawModal(false);
    };

    const uploadStamp = async () => {
        setUploading(true);
        setError('');
        
        try {
            const formData = new FormData();
            if (stampFile) {
                formData.append('stamp', stampFile);
            }
            formData.append('stamp_name', stampData.stamp_name);
            formData.append('stamp_name_am', stampData.stamp_name_am);
            formData.append('stamp_name_om', stampData.stamp_name_om);
            formData.append('stamp_name_so', stampData.stamp_name_so);
            formData.append('stamp_position', stampData.stamp_position);
            formData.append('stamp_size', stampData.stamp_size);
            
            let endpoint = '';
            if (user.role === 'super_admin') {
                endpoint = '/stamp/super-admin/stamp';
            } else if (user.role === 'regional_admin') {
                endpoint = '/stamp/regional-admin/stamp';
            } else {
                endpoint = '/stamp/town-admin/signature';
            }
            
            const response = await api.post(endpoint, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            if (response.data.success) {
                setSuccess('Stamp uploaded successfully!');
                setTimeout(() => setSuccess(''), 3000);
                fetchStampData();
            }
        } catch (error) {
            setError(error.response?.data?.error || 'Upload failed');
        } finally {
            setUploading(false);
        }
    };

    const uploadSignature = async () => {
        setUploading(true);
        setError('');
        
        try {
            const formData = new FormData();
            if (signatureFile) {
                formData.append('signature', signatureFile);
            }
            formData.append('signature_name', signatureData.signature_name);
            formData.append('signature_title', signatureData.signature_title);
            
            const response = await api.post('/stamp/town-admin/signature', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            if (response.data.success) {
                setSuccess('Signature uploaded successfully!');
                setTimeout(() => setSuccess(''), 3000);
                fetchStampData();
            }
        } catch (error) {
            setError(error.response?.data?.error || 'Upload failed');
        } finally {
            setUploading(false);
        }
    };

    if (loading) {
        return (
            <Container className="mt-5 text-center">
                <Spinner animation="border" />
                <p className="mt-3">Loading stamp management...</p>
            </Container>
        );
    }

    // Super Admin View
    if (user?.role === 'super_admin') {
        return (
            <Container className="mt-4">
                <Row>
                    <Col>
                        <h2>⚡ Super Admin - National Stamp Management</h2>
                        <p className="text-muted">Manage the official national stamp for all TCC certificates</p>
                        <hr />
                    </Col>
                </Row>

                {error && <Alert variant="danger">{error}</Alert>}
                {success && <Alert variant="success">{success}</Alert>}

                <Row>
                    <Col md={6}>
                        <Card className="shadow-sm">
                            <Card.Header className="bg-primary text-white">
                                <h5 className="mb-0">🏷️ Upload National Stamp</h5>
                            </Card.Header>
                            <Card.Body>
                                <Form>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Name (English)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name}
                                            onChange={(e) => setStampData({...stampData, stamp_name: e.target.value})}
                                            placeholder="e.g., Federal Ministry of Revenue"
                                        />
                                    </Form.Group>
                                    
                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Name (Amharic)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name_am}
                                            onChange={(e) => setStampData({...stampData, stamp_name_am: e.target.value})}
                                            placeholder="የፌዴራል ገቢዎች ሚኒስቴር"
                                        />
                                    </Form.Group>
                                    
                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Name (Afan Oromo)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name_om}
                                            onChange={(e) => setStampData({...stampData, stamp_name_om: e.target.value})}
                                        />
                                    </Form.Group>
                                    
                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Name (Somali)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name_so}
                                            onChange={(e) => setStampData({...stampData, stamp_name_so: e.target.value})}
                                        />
                                    </Form.Group>
                                    
                                    <Row>
                                        <Col md={6}>
                                            <Form.Group className="mb-3">
                                                <Form.Label>Stamp Position</Form.Label>
                                                <Form.Select
                                                    value={stampData.stamp_position}
                                                    onChange={(e) => setStampData({...stampData, stamp_position: e.target.value})}
                                                >
                                                    <option value="top_left">Top Left</option>
                                                    <option value="top_right">Top Right</option>
                                                    <option value="bottom_left">Bottom Left</option>
                                                    <option value="bottom_right">Bottom Right</option>
                                                </Form.Select>
                                            </Form.Group>
                                        </Col>
                                        <Col md={6}>
                                            <Form.Group className="mb-3">
                                                <Form.Label>Stamp Size</Form.Label>
                                                <Form.Select
                                                    value={stampData.stamp_size}
                                                    onChange={(e) => setStampData({...stampData, stamp_size: e.target.value})}
                                                >
                                                    <option value="small">Small (80x80)</option>
                                                    <option value="medium">Medium (100x100)</option>
                                                    <option value="large">Large (120x120)</option>
                                                </Form.Select>
                                            </Form.Group>
                                        </Col>
                                    </Row>

                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Image *</Form.Label>
                                        <Form.Control
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.gif,.svg"
                                            onChange={handleStampFileChange}
                                        />
                                        <Form.Text className="text-muted">
                                            Upload transparent PNG for best results (Max 5MB)
                                        </Form.Text>
                                    </Form.Group>

                                    {stampPreview && (
                                        <div className="text-center mb-3">
                                            <h6>Preview:</h6>
                                            <Image 
                                                src={stampPreview} 
                                                alt="Stamp Preview" 
                                                style={{ maxWidth: '150px', maxHeight: '150px', border: '1px solid #ddd', padding: '5px' }}
                                            />
                                        </div>
                                    )}

                                    <Button 
                                        variant="primary" 
                                        onClick={uploadStamp}
                                        disabled={uploading}
                                        className="w-100"
                                    >
                                        {uploading ? (
                                            <>
                                                <Spinner size="sm" className="me-2" />
                                                Uploading...
                                            </>
                                        ) : (
                                            'Upload National Stamp'
                                        )}
                                    </Button>
                                </Form>
                            </Card.Body>
                        </Card>
                    </Col>

                    <Col md={6}>
                        <Card className="shadow-sm">
                            <Card.Header className="bg-success text-white">
                                <h5 className="mb-0">Current National Stamp</h5>
                            </Card.Header>
                            <Card.Body className="text-center">
                                {stampPreview ? (
                                    <>
                                        <Image 
                                            src={stampPreview} 
                                            alt="Current Stamp" 
                                            style={{ maxWidth: '200px', maxHeight: '200px', border: '1px solid #ddd', padding: '10px' }}
                                        />
                                        <div className="mt-3">
                                            <p><strong>Name:</strong> {stampData.stamp_name}</p>
                                            <p><strong>Position:</strong> {stampData.stamp_position}</p>
                                            <p><strong>Size:</strong> {stampData.stamp_size}</p>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-muted">No national stamp uploaded yet.</p>
                                )}
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>
            </Container>
        );
    }

    // Regional Admin View
    if (user?.role === 'regional_admin') {
        return (
            <Container className="mt-4">
                <Row>
                    <Col>
                        <h2>🏞️ Regional Admin - Regional Stamp Management</h2>
                        <p className="text-muted">Manage the official stamp for your region</p>
                        <hr />
                    </Col>
                </Row>

                {error && <Alert variant="danger">{error}</Alert>}
                {success && <Alert variant="success">{success}</Alert>}

                <Row>
                    <Col md={6}>
                        <Card className="shadow-sm">
                            <Card.Header className="bg-primary text-white">
                                <h5 className="mb-0">🏷️ Upload Regional Stamp</h5>
                            </Card.Header>
                            <Card.Body>
                                <Form>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Name (English)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name}
                                            onChange={(e) => setStampData({...stampData, stamp_name: e.target.value})}
                                            placeholder="e.g., Oromia Regional Revenue Bureau"
                                        />
                                    </Form.Group>
                                    
                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Name (Amharic)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name_am}
                                            onChange={(e) => setStampData({...stampData, stamp_name_am: e.target.value})}
                                        />
                                    </Form.Group>
                                    
                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Name (Afan Oromo)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name_om}
                                            onChange={(e) => setStampData({...stampData, stamp_name_om: e.target.value})}
                                        />
                                    </Form.Group>
                                    
                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Name (Somali)</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name_so}
                                            onChange={(e) => setStampData({...stampData, stamp_name_so: e.target.value})}
                                        />
                                    </Form.Group>
                                    
                                    <Row>
                                        <Col md={6}>
                                            <Form.Group className="mb-3">
                                                <Form.Label>Stamp Position</Form.Label>
                                                <Form.Select
                                                    value={stampData.stamp_position}
                                                    onChange={(e) => setStampData({...stampData, stamp_position: e.target.value})}
                                                >
                                                    <option value="top_left">Top Left</option>
                                                    <option value="top_right">Top Right</option>
                                                    <option value="bottom_left">Bottom Left</option>
                                                    <option value="bottom_right">Bottom Right</option>
                                                </Form.Select>
                                            </Form.Group>
                                        </Col>
                                        <Col md={6}>
                                            <Form.Group className="mb-3">
                                                <Form.Label>Stamp Size</Form.Label>
                                                <Form.Select
                                                    value={stampData.stamp_size}
                                                    onChange={(e) => setStampData({...stampData, stamp_size: e.target.value})}
                                                >
                                                    <option value="small">Small (80x80)</option>
                                                    <option value="medium">Medium (100x100)</option>
                                                    <option value="large">Large (120x120)</option>
                                                </Form.Select>
                                            </Form.Group>
                                        </Col>
                                    </Row>

                                    <Form.Group className="mb-3">
                                        <Form.Label>Stamp Image *</Form.Label>
                                        <Form.Control
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.gif,.svg"
                                            onChange={handleStampFileChange}
                                        />
                                        <Form.Text className="text-muted">
                                            Upload transparent PNG for best results (Max 5MB)
                                        </Form.Text>
                                    </Form.Group>

                                    {stampPreview && (
                                        <div className="text-center mb-3">
                                            <h6>Preview:</h6>
                                            <Image 
                                                src={stampPreview} 
                                                alt="Stamp Preview" 
                                                style={{ maxWidth: '150px', maxHeight: '150px', border: '1px solid #ddd', padding: '5px' }}
                                            />
                                        </div>
                                    )}

                                    <Button 
                                        variant="primary" 
                                        onClick={uploadStamp}
                                        disabled={uploading}
                                        className="w-100"
                                    >
                                        {uploading ? (
                                            <>
                                                <Spinner size="sm" className="me-2" />
                                                Uploading...
                                            </>
                                        ) : (
                                            'Upload Regional Stamp'
                                        )}
                                    </Button>
                                </Form>
                            </Card.Body>
                        </Card>
                    </Col>

                    <Col md={6}>
                        <Card className="shadow-sm">
                            <Card.Header className="bg-success text-white">
                                <h5 className="mb-0">Current Regional Stamp</h5>
                            </Card.Header>
                            <Card.Body className="text-center">
                                {stampPreview ? (
                                    <>
                                        <Image 
                                            src={stampPreview} 
                                            alt="Current Stamp" 
                                            style={{ maxWidth: '200px', maxHeight: '200px', border: '1px solid #ddd', padding: '10px' }}
                                        />
                                        <div className="mt-3">
                                            <p><strong>Name:</strong> {stampData.stamp_name}</p>
                                            <p><strong>Position:</strong> {stampData.stamp_position}</p>
                                            <p><strong>Size:</strong> {stampData.stamp_size}</p>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-muted">No regional stamp uploaded yet.</p>
                                )}
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>
            </Container>
        );
    }

    // Town Admin View (with signature drawing)
    if (user?.role === 'town_admin') {
        return (
            <Container className="mt-4">
                <Row>
                    <Col>
                        <h2>🏛️ Town Admin - Signature Management</h2>
                        <p className="text-muted">Upload or draw your official signature for TCC certificates</p>
                        <hr />
                    </Col>
                </Row>

                {error && <Alert variant="danger">{error}</Alert>}
                {success && <Alert variant="success">{success}</Alert>}

                <Row>
                    <Col md={6}>
                        <Card className="shadow-sm">
                            <Card.Header className="bg-primary text-white">
                                <h5 className="mb-0">✍️ Signature Management</h5>
                            </Card.Header>
                            <Card.Body>
                                <Tabs activeKey={activeTab} onSelect={setActiveTab} className="mb-3">
                                    <Tab eventKey="stamp" title="Upload Signature Image">
                                        <Form className="mt-3">
                                            <Form.Group className="mb-3">
                                                <Form.Label>Signature Name</Form.Label>
                                                <Form.Control
                                                    type="text"
                                                    value={signatureData.signature_name}
                                                    onChange={(e) => setSignatureData({...signatureData, signature_name: e.target.value})}
                                                    placeholder="e.g., Kebede Ayele"
                                                />
                                            </Form.Group>
                                            
                                            <Form.Group className="mb-3">
                                                <Form.Label>Signature Title</Form.Label>
                                                <Form.Control
                                                    type="text"
                                                    value={signatureData.signature_title}
                                                    onChange={(e) => setSignatureData({...signatureData, signature_title: e.target.value})}
                                                    placeholder="e.g., Town Administrator"
                                                />
                                            </Form.Group>

                                            <Form.Group className="mb-3">
                                                <Form.Label>Signature Image</Form.Label>
                                                <Form.Control
                                                    type="file"
                                                    accept=".jpg,.jpeg,.png,.gif,.svg"
                                                    onChange={handleSignatureFileChange}
                                                />
                                                <Form.Text className="text-muted">
                                                    Upload a clear image of your signature (Max 5MB)
                                                </Form.Text>
                                            </Form.Group>

                                            {signaturePreview && (
                                                <div className="text-center mb-3">
                                                    <h6>Preview:</h6>
                                                    <Image 
                                                        src={signaturePreview} 
                                                        alt="Signature Preview" 
                                                        style={{ maxWidth: '200px', maxHeight: '100px', border: '1px solid #ddd', padding: '5px' }}
                                                    />
                                                </div>
                                            )}

                                            <Button 
                                                variant="primary" 
                                                onClick={uploadSignature}
                                                disabled={uploading}
                                                className="w-100 mt-2"
                                            >
                                                {uploading ? (
                                                    <>
                                                        <Spinner size="sm" className="me-2" />
                                                        Uploading...
                                                    </>
                                                ) : (
                                                    'Upload Signature'
                                                )}
                                            </Button>
                                        </Form>
                                    </Tab>
                                    
                                    <Tab eventKey="draw" title="Draw Signature">
                                        <div className="text-center mt-3">
                                            <Button 
                                                variant="outline-primary" 
                                                onClick={() => setShowDrawModal(true)}
                                                className="mb-3"
                                            >
                                                🖌️ Open Signature Pad
                                            </Button>
                                            <p className="text-muted small">
                                                Click to open the signature pad and draw your signature with mouse or touch
                                            </p>
                                        </div>
                                    </Tab>
                                </Tabs>
                            </Card.Body>
                        </Card>
                    </Col>

                    <Col md={6}>
                        <Card className="shadow-sm">
                            <Card.Header className="bg-success text-white">
                                <h5 className="mb-0">Current Signature</h5>
                            </Card.Header>
                            <Card.Body className="text-center">
                                {signaturePreview ? (
                                    <>
                                        <Image 
                                            src={signaturePreview} 
                                            alt="Current Signature" 
                                            style={{ maxWidth: '250px', maxHeight: '120px', border: '1px solid #ddd', padding: '10px' }}
                                        />
                                        <div className="mt-3">
                                            <p><strong>Name:</strong> {signatureData.signature_name}</p>
                                            <p><strong>Title:</strong> {signatureData.signature_title}</p>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-muted">No signature uploaded yet.</p>
                                )}
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>

                {/* Signature Drawing Modal */}
                <Modal show={showDrawModal} onHide={() => setShowDrawModal(false)} size="lg">
                    <Modal.Header closeButton>
                        <Modal.Title>Draw Your Signature</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <div className="text-center mb-3">
                            <p>Draw your signature in the box below:</p>
                            <canvas
                                ref={canvasRef}
                                width={600}
                                height={200}
                                style={{
                                    border: '2px solid #000',
                                    backgroundColor: '#fff',
                                    cursor: 'crosshair',
                                    width: '100%',
                                    height: 'auto'
                                }}
                                onMouseDown={startDrawing}
                                onMouseMove={draw}
                                onMouseUp={stopDrawing}
                                onMouseLeave={stopDrawing}
                            />
                            <div className="mt-3">
                                <Button variant="secondary" onClick={clearCanvas} className="me-2">
                                    Clear
                                </Button>
                                <Button variant="primary" onClick={saveSignatureFromCanvas}>
                                    Save Signature
                                </Button>
                            </div>
                        </div>
                    </Modal.Body>
                </Modal>
            </Container>
        );
    }
};

export default StampManagement;