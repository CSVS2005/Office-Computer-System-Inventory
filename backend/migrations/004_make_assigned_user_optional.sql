-- Migration 004: Make assigned_user_id optional
-- Purpose: Allow inventory records to be created without assigning to a specific person

ALTER TABLE inventory_records MODIFY COLUMN assigned_user_id INT NULL;
