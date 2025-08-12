-- Add is_admin column to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;

-- Set existing admin user as admin
UPDATE users SET is_admin = TRUE WHERE username = 'admin';

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_users_is_admin ON users (is_admin);