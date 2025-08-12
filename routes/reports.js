const express = require('express');
const { query } = require('../db/database');
const { requireAuth } = require('./auth');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(requireAuth);

// Get reports (all for admin, only own for regular users)
router.get('/', async (req, res) => {
    try {
        const currentUserId = req.session.userId;
        const { page = 1, limit = 50, startDate, endDate, userId, viewAll } = req.query;
        
        // Check if current user is admin
        const adminCheck = await query(
            'SELECT is_admin FROM users WHERE id = $1',
            [currentUserId]
        );
        const isAdmin = adminCheck.rows[0]?.is_admin || false;
        
        let queryText = `
            SELECT r.*, u.display_name, u.username 
            FROM reports r 
            JOIN users u ON r.user_id = u.id 
        `;
        const queryParams = [];
        let paramCount = 0;
        
        // Determine which reports to show
        if (isAdmin && viewAll === 'true') {
            // Admin viewing all reports - no user filter by default
            if (userId) {
                paramCount++;
                queryText += ` WHERE r.user_id = $${paramCount}`;
                queryParams.push(userId);
            } else {
                queryText += ` WHERE 1=1`; // Always true, to maintain consistent WHERE structure
            }
        } else {
            // Regular user or admin viewing only their own reports
            paramCount++;
            queryText += ` WHERE r.user_id = $${paramCount}`;
            queryParams.push(currentUserId);
        }

        // Add date filters if provided
        if (startDate) {
            paramCount++;
            queryText += ` AND r.report_date >= $${paramCount}`;
            queryParams.push(startDate);
        }

        if (endDate) {
            paramCount++;
            queryText += ` AND r.report_date <= $${paramCount}`;
            queryParams.push(endDate);
        }

        queryText += ` ORDER BY r.report_date DESC`;

        // Add pagination
        const offset = (page - 1) * limit;
        paramCount += 2;
        queryText += ` LIMIT $${paramCount - 1} OFFSET $${paramCount}`;
        queryParams.push(limit, offset);

        const result = await query(queryText, queryParams);

        res.json({
            reports: result.rows,
            isAdmin: isAdmin,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: result.rows.length
            }
        });
    } catch (error) {
        console.error('Get reports error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get a specific report by date
router.get('/date/:date', async (req, res) => {
    try {
        const userId = req.session.userId;
        const { date } = req.params;

        const result = await query(
            'SELECT * FROM reports WHERE user_id = $1 AND report_date = $2',
            [userId, date]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Report not found' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Get report error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create a new report
router.post('/', async (req, res) => {
    try {
        const userId = req.session.userId;
        const { reportDate, workContent, hoursWorked = 0, comments = '' } = req.body;

        if (!reportDate || !workContent) {
            return res.status(400).json({ error: 'Report date and work content are required' });
        }

        const result = await query(
            `INSERT INTO reports (user_id, report_date, work_content, hours_worked, comments) 
             VALUES ($1, $2, $3, $4, $5) 
             RETURNING *`,
            [userId, reportDate, workContent, hoursWorked, comments]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        if (error.constraint === 'reports_user_id_report_date_key') {
            return res.status(400).json({ error: 'Report for this date already exists' });
        }
        console.error('Create report error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update an existing report
router.put('/:id', async (req, res) => {
    try {
        const userId = req.session.userId;
        const reportId = req.params.id;
        const { workContent, hoursWorked, comments } = req.body;

        if (!workContent) {
            return res.status(400).json({ error: 'Work content is required' });
        }

        const result = await query(
            `UPDATE reports 
             SET work_content = $1, hours_worked = $2, comments = $3, updated_at = CURRENT_TIMESTAMP 
             WHERE id = $4 AND user_id = $5 
             RETURNING *`,
            [workContent, hoursWorked || 0, comments || '', reportId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Report not found or not authorized' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Update report error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete a report
router.delete('/:id', async (req, res) => {
    try {
        const userId = req.session.userId;
        const reportId = req.params.id;

        const result = await query(
            'DELETE FROM reports WHERE id = $1 AND user_id = $2 RETURNING *',
            [reportId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Report not found or not authorized' });
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Delete report error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get working hours statistics (Admin only)
router.get('/stats', async (req, res) => {
    try {
        const currentUserId = req.session.userId;
        const { startDate, endDate } = req.query;
        
        // Check if current user is admin
        const adminCheck = await query(
            'SELECT is_admin FROM users WHERE id = $1',
            [currentUserId]
        );
        const isAdmin = adminCheck.rows[0]?.is_admin || false;
        
        if (!isAdmin) {
            return res.status(403).json({ error: 'Admin access required' });
        }
        
        let queryText = `
            SELECT 
                u.id as user_id,
                u.username,
                u.display_name,
                COUNT(r.id) as report_count,
                COALESCE(SUM(r.hours_worked), 0) as total_hours,
                COALESCE(AVG(r.hours_worked), 0) as average_hours
            FROM users u
            LEFT JOIN reports r ON u.id = r.user_id
        `;
        
        const queryParams = [];
        let paramCount = 0;
        
        // Add date filters if provided
        if (startDate || endDate) {
            queryText += ' WHERE ';
            if (startDate) {
                paramCount++;
                queryText += `r.report_date >= $${paramCount}`;
                queryParams.push(startDate);
            }
            if (endDate) {
                if (startDate) queryText += ' AND ';
                paramCount++;
                queryText += `r.report_date <= $${paramCount}`;
                queryParams.push(endDate);
            }
        }
        
        queryText += `
            GROUP BY u.id, u.username, u.display_name
            ORDER BY total_hours DESC
        `;
        
        const result = await query(queryText, queryParams);
        
        // Calculate overall statistics
        const overallStats = await query(`
            SELECT 
                COUNT(DISTINCT u.id) as total_users,
                COUNT(r.id) as total_reports,
                COALESCE(SUM(r.hours_worked), 0) as total_hours,
                COALESCE(AVG(r.hours_worked), 0) as average_hours_per_report
            FROM users u
            LEFT JOIN reports r ON u.id = r.user_id
            ${startDate || endDate ? 'WHERE ' + 
                (startDate ? `r.report_date >= '${startDate}'` : '') +
                (startDate && endDate ? ' AND ' : '') +
                (endDate ? `r.report_date <= '${endDate}'` : '')
                : ''}
        `);
        
        res.json({
            users: result.rows.map(row => ({
                ...row,
                total_hours: parseFloat(row.total_hours),
                average_hours: parseFloat(row.average_hours),
                report_count: parseInt(row.report_count)
            })),
            overall: {
                total_users: parseInt(overallStats.rows[0].total_users),
                total_reports: parseInt(overallStats.rows[0].total_reports),
                total_hours: parseFloat(overallStats.rows[0].total_hours),
                average_hours_per_report: parseFloat(overallStats.rows[0].average_hours_per_report)
            },
            period: {
                startDate: startDate || null,
                endDate: endDate || null
            }
        });
    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;