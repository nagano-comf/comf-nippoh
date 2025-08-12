require('dotenv').config();

const express = require('express');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const morgan = require('morgan');
const path = require('path');
const { pool, initializeDatabase } = require('./db/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Trust proxy for Heroku
if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

// Initialize database
initializeDatabase().catch(console.error);

// Middleware
app.use(morgan('combined'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(session({
    name: 'nippoh.sid',
    store: new pgSession({
        pool: pool,
        tableName: 'session'
    }),
    secret: process.env.SESSION_SECRET || 'default-secret-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        sameSite: 'lax'
    }
}));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
const { router: authRouter } = require('./routes/auth');
const reportsRouter = require('./routes/reports');
const usersRouter = require('./routes/users');

app.use('/api/auth', authRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/users', usersRouter);

// Serve main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});