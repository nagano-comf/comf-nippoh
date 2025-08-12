require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { query } = require('../db/database');

async function migrateAdminFlag() {
    try {
        console.log('Running admin flag migration...');
        
        // Read and execute migration SQL
        const migrationSQL = fs.readFileSync(path.join(__dirname, '../db/add-admin-flag.sql'), 'utf8');
        await query(migrationSQL);
        
        console.log('Admin flag migration completed successfully');
        
        // Verify admin user
        const result = await query('SELECT username, is_admin FROM users WHERE username = $1', ['admin']);
        if (result.rows.length > 0) {
            console.log('Admin user status:', result.rows[0]);
        }
        
    } catch (error) {
        console.error('Migration error:', error);
    } finally {
        process.exit();
    }
}

migrateAdminFlag();