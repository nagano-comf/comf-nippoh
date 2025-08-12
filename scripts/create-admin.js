require('dotenv').config();
const bcrypt = require('bcrypt');
const { query } = require('../db/database');

async function createAdminUser() {
    try {
        console.log('Creating admin user...');
        
        // Check if admin user already exists
        const existingUser = await query(
            'SELECT id, username FROM users WHERE username = $1',
            ['admin']
        );

        if (existingUser.rows.length > 0) {
            console.log('Admin user already exists:', existingUser.rows[0]);
            return;
        }

        // Hash the password
        const password = 'admin123';
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        // Insert admin user
        const result = await query(
            'INSERT INTO users (username, password_hash, display_name) VALUES ($1, $2, $3) RETURNING id, username, display_name',
            ['admin', passwordHash, 'Administrator']
        );

        console.log('Admin user created successfully:', result.rows[0]);
        console.log('Login credentials:');
        console.log('Username: admin');
        console.log('Password: admin123');
        
    } catch (error) {
        console.error('Error creating admin user:', error);
    } finally {
        process.exit();
    }
}

createAdminUser();