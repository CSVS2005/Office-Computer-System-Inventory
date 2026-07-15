-- Migration 007: Repair legacy inventory creator links
-- Purpose: Existing records with a missing/unresolved inventoried_by value were
-- recorded by the tenant's Jai account.

UPDATE inventory_records ir
JOIN users jai
  ON jai.admin_id = ir.admin_id
 AND (
   LOWER(jai.username) = 'jai'
   OR LOWER(jai.firstname) = 'jai'
   OR LOWER(jai.first_name) = 'jai'
 )
LEFT JOIN users inventoried
  ON inventoried.user_id = ir.inventoried_by
 AND inventoried.admin_id = ir.admin_id
SET ir.inventoried_by = jai.user_id
WHERE inventoried.user_id IS NULL;
