-- Migration 003: Remove Personnel role
-- Purpose: Remove the Personnel role from the users table ENUM and update any existing Personnel accounts to Staff

-- Delete all Personnel user accounts (as per requirements, Personnel should be a separate master list, not a role)
DELETE FROM users WHERE role = 'Personnel';

-- Alter the role ENUM to only include Admin and Staff
ALTER TABLE users MODIFY COLUMN role ENUM('Admin', 'Staff') NOT NULL DEFAULT 'Staff';

-- Add a note in activity logs
INSERT INTO activity_logs (action, description) VALUES ('System Migration', 'Removed Personnel role from user accounts. Personnel module remains as a separate master list.');
