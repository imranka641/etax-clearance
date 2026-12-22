const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');
const router = express.Router();

// Send message to town admin
router.post('/send', auth, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { subject, message, is_urgent } = req.body;
        const senderId = req.user.user_id;
        
        // Get receiver (town admin for this taxpayer)
        let receiverId;
        
        if (req.user.role === 'taxpayer') {
            const townAdmin = await client.query(
                `SELECT u.id FROM users u
                 WHERE u.role = 'town_admin' AND u.town_id = (
                     SELECT town_id FROM users WHERE id = $1
                 )`,
                [senderId]
            );
            receiverId = townAdmin.rows[0]?.id;
        } else {
            receiverId = req.body.receiver_id;
        }
        
        if (!receiverId) {
            return res.status(404).json({ error: 'Receiver not found' });
        }
        
        // Insert message
        const result = await client.query(
            `INSERT INTO taxpayer_messages 
             (sender_id, receiver_id, subject, message, is_urgent, status)
             VALUES ($1, $2, $3, $4, $5, 'sent')
             RETURNING *`,
            [senderId, receiverId, subject, message, is_urgent || false]
        );
        
        // Create notification for receiver
        await client.query(
            `INSERT INTO notifications 
             (user_id, title, message, type, related_id)
             VALUES ($1, $2, $3, 'message', $4)`,
            [receiverId, 'New Message', `You have a new message from ${req.user.full_name}`, result.rows[0].id]
        );
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            message: 'Message sent successfully',
            data: result.rows[0]
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Send message error:', error);
        res.status(500).json({ error: 'Failed to send message' });
    } finally {
        client.release();
    }
});

// Get messages for user
router.get('/inbox', auth, async (req, res) => {
    try {
        const messages = await pool.query(
            `SELECT 
                tm.*,
                u_sender.full_name as sender_name,
                u_sender.role as sender_role,
                u_receiver.full_name as receiver_name
             FROM taxpayer_messages tm
             JOIN users u_sender ON tm.sender_id = u_sender.id
             JOIN users u_receiver ON tm.receiver_id = u_receiver.id
             WHERE tm.receiver_id = $1
             ORDER BY 
                CASE WHEN tm.is_urgent THEN 1 ELSE 2 END,
                tm.created_at DESC`,
            [req.user.user_id]
        );
        
        res.json({ messages: messages.rows });
        
    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({ error: 'Failed to fetch messages' });
    }
});

// Get sent messages
router.get('/sent', auth, async (req, res) => {
    try {
        const messages = await pool.query(
            `SELECT 
                tm.*,
                u_receiver.full_name as receiver_name
             FROM taxpayer_messages tm
             JOIN users u_receiver ON tm.receiver_id = u_receiver.id
             WHERE tm.sender_id = $1
             ORDER BY tm.created_at DESC`,
            [req.user.user_id]
        );
        
        res.json({ messages: messages.rows });
        
    } catch (error) {
        console.error('Get sent messages error:', error);
        res.status(500).json({ error: 'Failed to fetch sent messages' });
    }
});

// Mark message as read
router.put('/read/:id', auth, async (req, res) => {
    try {
        await pool.query(
            `UPDATE taxpayer_messages 
             SET is_read = true, status = 'read'
             WHERE id = $1 AND receiver_id = $2`,
            [req.params.id, req.user.user_id]
        );
        
        res.json({ success: true });
        
    } catch (error) {
        console.error('Mark read error:', error);
        res.status(500).json({ error: 'Failed to mark message as read' });
    }
});

// Reply to message
router.post('/reply/:id', auth, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const { id } = req.params;
        const { message } = req.body;
        
        // Get original message
        const original = await client.query(
            'SELECT * FROM taxpayer_messages WHERE id = $1',
            [id]
        );
        
        if (original.rows.length === 0) {
            return res.status(404).json({ error: 'Original message not found' });
        }
        
        const originalMsg = original.rows[0];
        const replyToId = originalMsg.sender_id;
        
        // Insert reply
        const result = await client.query(
            `INSERT INTO taxpayer_messages 
             (sender_id, receiver_id, subject, message, replied_to, status)
             VALUES ($1, $2, $3, $4, $5, 'sent')
             RETURNING *`,
            [req.user.user_id, replyToId, `Re: ${originalMsg.subject}`, message, id]
        );
        
        // Update original message as replied
        await client.query(
            `UPDATE taxpayer_messages 
             SET status = 'replied', replied_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [id]
        );
        
        // Create notification
        await client.query(
            `INSERT INTO notifications 
             (user_id, title, message, type, related_id)
             VALUES ($1, $2, $3, 'message_reply', $4)`,
            [replyToId, 'Message Reply', `${req.user.full_name} replied to your message`, result.rows[0].id]
        );
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            message: 'Reply sent successfully',
            data: result.rows[0]
        });
        
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Reply message error:', error);
        res.status(500).json({ error: 'Failed to send reply' });
    } finally {
        client.release();
    }
});

module.exports = router;