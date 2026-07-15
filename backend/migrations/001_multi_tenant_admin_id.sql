-- Multi-tenant refactor migration for existing Office Inventory System databases.
-- Review @default_admin_id before running if existing records belong to a specific Admin.

SET @default_admin_id := (
  SELECT user_id
  FROM users
  WHERE role = 'Admin' AND is_active = 1
  ORDER BY user_id
  LIMIT 1
);

-- If there is no Admin yet, create one before running this migration.
-- Existing shared records are assigned to @default_admin_id.

ALTER TABLE users
  ADD COLUMN admin_id INT NULL AFTER user_id;

UPDATE users
SET admin_id = CASE
  WHEN role = 'Admin' THEN user_id
  WHEN created_by IS NOT NULL THEN created_by
  ELSE @default_admin_id
END
WHERE admin_id IS NULL;

ALTER TABLE users
  ADD INDEX idx_users_admin_id (admin_id),
  ADD CONSTRAINT fk_users_admin_id FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE CASCADE;

ALTER TABLE system_unit
  ADD COLUMN admin_id INT NULL AFTER id;

UPDATE system_unit
SET admin_id = @default_admin_id
WHERE admin_id IS NULL;

ALTER TABLE system_unit
  MODIFY admin_id INT NOT NULL,
  ADD INDEX idx_system_unit_admin_id (admin_id),
  ADD CONSTRAINT fk_system_unit_admin_id FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE CASCADE;

ALTER TABLE inventory_records
  ADD COLUMN admin_id INT NULL AFTER inventory_record_id;

UPDATE inventory_records ir
LEFT JOIN system_unit su ON su.id = ir.assigned_user_id
SET ir.admin_id = COALESCE(su.admin_id, @default_admin_id)
WHERE ir.admin_id IS NULL;

ALTER TABLE inventory_records
  MODIFY admin_id INT NOT NULL,
  ADD INDEX idx_inventory_records_admin_id (admin_id),
  ADD INDEX idx_inventory_records_admin_assigned (admin_id, assigned_user_id),
  ADD CONSTRAINT fk_inventory_records_admin_id FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE CASCADE,
  ADD CONSTRAINT fk_inventory_records_assigned_user FOREIGN KEY (assigned_user_id) REFERENCES system_unit(id) ON DELETE RESTRICT;

ALTER TABLE activity_logs
  ADD COLUMN admin_id INT NULL AFTER log_id;

UPDATE activity_logs al
LEFT JOIN users u ON u.user_id = al.user_id
SET al.admin_id = COALESCE(u.admin_id, @default_admin_id)
WHERE al.admin_id IS NULL;

ALTER TABLE activity_logs
  ADD INDEX idx_activity_logs_admin_id (admin_id),
  ADD CONSTRAINT fk_activity_logs_admin_id FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE CASCADE;
