const express = require('express');
const bcrypt = require('bcrypt');
const { query } = require('../db/database');
const { requireAuth } = require('./auth');

const router = express.Router();

// Middleware to require admin access
function requireAdmin(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    // Check if user is admin
    query('SELECT is_admin FROM users WHERE id = $1', [req.session.userId])
        .then(result => {
            if (result.rows.length === 0 || !result.rows[0].is_admin) {
                return res.status(403).json({ error: 'Admin access required' });
            }
            next();
        })
        .catch(error => {
            console.error('Admin check error:', error);
            res.status(500).json({ error: 'Internal server error' });
        });
}

// Apply authentication middleware to all routes
router.use(requireAuth);
router.use(requireAdmin);

// Get all users
router.get('/', async (req, res) => {
    try {
        const result = await query(
            'SELECT id, username, display_name, is_admin, created_at, updated_at FROM users ORDER BY created_at DESC'
        );

        res.json({
            users: result.rows
        });
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get user by ID
router.get('/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        
        const result = await query(
            'SELECT id, username, display_name, is_admin, created_at, updated_at FROM users WHERE id = $1',
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create new user
router.post('/', async (req, res) => {
    try {
        const { username, password, displayName, isAdmin = false } = req.body;

        if (!username || !password || !displayName) {
            return res.status(400).json({ error: 'Username, password, and display name are required' });
        }

        // Check if username already exists
        const existingUser = await query(
            'SELECT id FROM users WHERE username = $1',
            [username]
        );

        if (existingUser.rows.length > 0) {
            return res.status(400).json({ error: 'Username already exists' });
        }

        // Hash password
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        // Insert new user
        const result = await query(
            'INSERT INTO users (username, password_hash, display_name, is_admin) VALUES ($1, $2, $3, $4) RETURNING id, username, display_name, is_admin, created_at',
            [username, passwordHash, displayName, isAdmin]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Create user error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update user
router.put('/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        const { displayName, isAdmin, password } = req.body;

        if (!displayName && isAdmin === undefined && !password) {
            return res.status(400).json({ error: 'At least one field must be provided for update' });
        }

        // Build dynamic query
        let updateFields = [];
        let values = [];
        let paramCount = 0;

        if (displayName) {
            paramCount++;
            updateFields.push(`display_name = $${paramCount}`);
            values.push(displayName);
        }

        if (isAdmin !== undefined) {
            paramCount++;
            updateFields.push(`is_admin = $${paramCount}`);
            values.push(isAdmin);
        }

        if (password) {
            const saltRounds = 10;
            const passwordHash = await bcrypt.hash(password, saltRounds);
            paramCount++;
            updateFields.push(`password_hash = $${paramCount}`);
            values.push(passwordHash);
        }

        paramCount++;
        updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
        values.push(userId);

        const updateQuery = `
            UPDATE users 
            SET ${updateFields.join(', ')} 
            WHERE id = $${paramCount} 
            RETURNING id, username, display_name, is_admin, updated_at
        `;

        const result = await query(updateQuery, values);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete user
router.delete('/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        const currentUserId = req.session.userId;

        // Prevent user from deleting themselves
        if (parseInt(userId) === parseInt(currentUserId)) {
            return res.status(400).json({ error: 'Cannot delete your own account' });
        }

        // Check if user exists and get info
        const userCheck = await query(
            'SELECT username FROM users WHERE id = $1',
            [userId]
        );

        if (userCheck.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Delete user (reports will be cascade deleted)
        await query('DELETE FROM users WHERE id = $1', [userId]);

        res.json({ 
            success: true, 
            message: `User ${userCheck.rows[0].username} deleted successfully` 
        });
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;