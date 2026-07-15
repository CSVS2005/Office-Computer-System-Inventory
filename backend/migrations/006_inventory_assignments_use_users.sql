-- Migration 006: Replace Personnel-based inventory assignment with user accounts.

ALTER TABLE inventory_records DROP FOREIGN KEY fk_inventory_records_assigned_user;

ALTER TABLE inventory_records MODIFY COLUMN assigned_user_id INT NULL;

UPDATE inventory_records ir
LEFT JOIN users assigned
  ON assigned.user_id = ir.assigned_user_id
 AND assigned.admin_id = ir.admin_id
SET ir.assigned_user_id = NULL
WHERE ir.assigned_user_id IS NOT NULL
  AND assigned.user_id IS NULL;

ALTER TABLE inventory_records
  ADD CONSTRAINT fk_inventory_records_assigned_user
  FOREIGN KEY (assigned_user_id) REFERENCES users(user_id)
  ON DELETE SET NULL;
