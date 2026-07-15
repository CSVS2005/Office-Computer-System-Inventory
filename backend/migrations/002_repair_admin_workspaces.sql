-- Repair Admin workspace ownership after adding multi-tenancy.
-- This makes every Admin its own tenant/workspace owner.

UPDATE users
SET admin_id = user_id
WHERE role = 'Admin'
  AND (admin_id IS NULL OR admin_id <> user_id);

UPDATE users
SET admin_id = created_by
WHERE role <> 'Admin'
  AND created_by IS NOT NULL
  AND (admin_id IS NULL OR admin_id <> created_by);

-- Any old Staff/Personnel accounts without created_by are assigned to the first Admin.
SET @default_admin_id := (
  SELECT user_id
  FROM users
  WHERE role = 'Admin'
  ORDER BY user_id
  LIMIT 1
);

UPDATE users
SET admin_id = @default_admin_id
WHERE role <> 'Admin'
  AND admin_id IS NULL;

UPDATE system_unit
SET admin_id = @default_admin_id
WHERE admin_id IS NULL;

UPDATE inventory_records ir
LEFT JOIN system_unit su ON su.id = ir.assigned_user_id
SET ir.admin_id = COALESCE(su.admin_id, @default_admin_id)
WHERE ir.admin_id IS NULL;

UPDATE activity_logs al
LEFT JOIN users u ON u.user_id = al.user_id
SET al.admin_id = COALESCE(u.admin_id, @default_admin_id)
WHERE al.admin_id IS NULL;
