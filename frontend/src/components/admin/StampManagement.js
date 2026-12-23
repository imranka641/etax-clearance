import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner, Image } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { getUser } from '../../utils/auth';

const StampManagement = () => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [stamp, setStamp] = useState(null);
    const [stampFile, setStampFile] = useState(null);
    const [stampPreview, setStampPreview] = useState(null);
    const [stampData, setStampData] = useState({
        stamp_name: '',
        stamp_name_am: '',
        stamp_name_om: '',
        stamp_name_so: '',
        stamp_position: 'bottom_right',
        stamp_size: 'medium'
    });
    const navigate = useNavigate();

    useEffect(() => {
        const currentUser = getUser();
        
        console.log('StampManagement - Current user:', currentUser);
        console.log('User role:', currentUser?.role);
        console.log('Is super admin:', currentUser?.is_super_admin);
        
        if (!currentUser) {
            console.log('No user found, redirecting to login');
            navigate('/login');
            return;
        }
        
        // Check if user has permission (super admin, regional admin, or town admin)
        const isSuperAdmin = currentUser.is_super_admin === true || currentUser.role === 'super_admin';
        const isRegionalAdmin = currentUser.role === 'regional_admin';
        const isTownAdmin = currentUser.role === 'town_admin';
        
        console.log('Role checks:', { isSuperAdmin, isRegionalAdmin, isTownAdmin });
        
        if (!isSuperAdmin && !isRegionalAdmin && !isTownAdmin) {
            console.log('No permission, redirecting to dashboard');
            navigate('/dashboard');
            return;
        }
        
        setUser(currentUser);
        fetchStamp();
    }, [navigate]);

    const fetchStamp = async () => {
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

    const handleFileChange = (e) => {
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
            // Check if user is super admin (either role or is_super_admin flag)
            const isSuperAdmin = user.is_super_admin === true || user.role === 'super_admin';
            
            if (isSuperAdmin) {
                endpoint = '/stamp/super-admin/stamp';
                console.log('Uploading as Super Admin');
            } else if (user.role === 'regional_admin') {
                endpoint = '/stamp/regional-admin/stamp';
                console.log('Uploading as Regional Admin');
            } else if (user.role === 'town_admin') {
                endpoint = '/stamp/town-admin/signature';
                console.log('Uploading as Town Admin');
            } else {
                throw new Error('Unknown admin type');
            }
            
            const response = await api.post(endpoint, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            if (response.data.success) {
                setSuccess('Stamp uploaded successfully!');
                setTimeout(() => setSuccess(''), 3000);
                fetchStamp();
            }
        } catch (error) {
            console.error('Upload error:', error);
            setError(error.response?.data?.error || 'Upload failed');
        } finally {
            setUploading(false);
        }
    };

    if (loading) {
        return (
            <Container className="mt-5 text-center">
                <Spinner animation="border" />
                <p className="mt-3">Loading...</p>
            </Container>
        );
    }

    const isSuperAdmin = user?.is_super_admin === true || user?.role === 'super_admin';
    const isRegionalAdmin = user?.role === 'regional_admin';
    const isTownAdmin = user?.role === 'town_admin';
    
    const getTitle = () => {
        if (isSuperAdmin) return '⚡ Super Admin - National Stamp';
        if (isRegionalAdmin) return '🏞️ Regional Admin - Regional Stamp';
        if (isTownAdmin) return '🏛️ Town Admin - Signature';
        return 'Stamp Management';
    };

    return (
        <Container className="mt-4">
            <Row>
                <Col>
                    <h2>{getTitle()}</h2>
                    <p className="text-muted">
                        {user?.full_name} | {isSuperAdmin ? 'Super Admin' : user?.role?.replace('_', ' ')}
                    </p>
                    <hr />
                </Col>
            </Row>

            {error && <Alert variant="danger">{error}</Alert>}
            {success && <Alert variant="success">{success}</Alert>}

            <Row>
                <Col md={6}>
                    <Card className="shadow-sm">
                        <Card.Header className="bg-primary text-white">
                            <h5 className="mb-0">
                                {isTownAdmin ? '✍️ Upload Signature' : '🏷️ Upload Stamp'}
                            </h5>
                        </Card.Header>
                        <Card.Body>
                            {!isTownAdmin && (
                                <>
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
                                </>
                            )}

                            {isTownAdmin && (
                                <>
                                    <Form.Group className="mb-3">
                                        <Form.Label>Signature Name</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name}
                                            onChange={(e) => setStampData({...stampData, stamp_name: e.target.value})}
                                            placeholder="e.g., Kebede Ayele"
                                        />
                                    </Form.Group>
                                    
                                    <Form.Group className="mb-3">
                                        <Form.Label>Signature Title</Form.Label>
                                        <Form.Control
                                            type="text"
                                            value={stampData.stamp_name_am}
                                            onChange={(e) => setStampData({...stampData, stamp_name_am: e.target.value})}
                                            placeholder="e.g., Town Administrator"
                                        />
                                    </Form.Group>
                                </>
                            )}

                            <Form.Group className="mb-3">
                                <Form.Label>
                                    {isTownAdmin ? 'Signature Image' : 'Stamp Image'}
                                </Form.Label>
                                <Form.Control
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.gif,.svg"
                                    onChange={handleFileChange}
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
                                        alt="Preview" 
                                        style={{ maxWidth: '200px', maxHeight: '200px', border: '1px solid #ddd', padding: '5px' }}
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
                                    `Upload ${isTownAdmin ? 'Signature' : 'Stamp'}`
                                )}
                            </Button>
                        </Card.Body>
                    </Card>
                </Col>

                <Col md={6}>
                    <Card className="shadow-sm">
                        <Card.Header className="bg-success text-white">
                            <h5 className="mb-0">Current {isTownAdmin ? 'Signature' : 'Stamp'}</h5>
                        </Card.Header>
                        <Card.Body className="text-center">
                            {stampPreview ? (
                                <>
                                    <Image 
                                        src={stampPreview} 
                                        alt="Current" 
                                        style={{ maxWidth: '200px', maxHeight: '200px', border: '1px solid #ddd', padding: '10px' }}
                                    />
                                    {!isTownAdmin && stampData.stamp_name && (
                                        <div className="mt-3">
                                            <p><strong>Name:</strong> {stampData.stamp_name}</p>
                                            <p><strong>Position:</strong> {stampData.stamp_position}</p>
                                            <p><strong>Size:</strong> {stampData.stamp_size}</p>
                                        </div>
                                    )}
                                    {isTownAdmin && stampData.stamp_name && (
                                        <div className="mt-3">
                                            <p><strong>Name:</strong> {stampData.stamp_name}</p>
                                            <p><strong>Title:</strong> {stampData.stamp_name_am}</p>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <p className="text-muted">
                                    No {isTownAdmin ? 'signature' : 'stamp'} uploaded yet.
                                </p>
                            )}
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
        </Container>
    );
};

export default StampManagement;