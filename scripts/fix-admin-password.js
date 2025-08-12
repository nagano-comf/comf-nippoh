require('dotenv').config();
const bcrypt = require('bcrypt');
const { query } = require('../db/database');

async function fixAdminPassword() {
    try {
        console.log('Fixing admin user password...');
        
        // Hash the password correctly
        const password = 'admin123';
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);
        
        console.log('New password hash:', passwordHash);
        
        // Update admin user password
        const result = await query(
            'UPDATE users SET password_hash = $1 WHERE username = $2 RETURNING id, username, display_name',
            [passwordHash, 'admin']
        );

        if (result.rows.length > 0) {
            console.log('Admin password updated successfully for user:', result.rows[0]);
            console.log('Login credentials:');
            console.log('Username: admin');
            console.log('Password: admin123');
        } else {
            console.log('Admin user not found');
        }
        
    } catch (error) {
        console.error('Error fixing admin password:', error);
    } finally {
        process.exit();
    }
}

fixAdminPassword();