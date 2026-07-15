# Multi-Tenant Admin Workspace Notes

This backend now treats each Admin as the owner of a separate workspace.

## Tenant Key

- `users.admin_id` identifies the workspace owner.
- For Admin accounts, `admin_id = user_id`.
- For Staff user accounts, `admin_id` is the creating Admin's `user_id`.
- Tenant-owned tables include `admin_id` and are filtered server-side only.

## Authentication

Login and signup return a signed bearer token containing:

- `id`: logged-in user id
- `admin_id`: workspace owner id
- `role`: user role

Every protected route resolves the current user from the token and uses `admin_id || id` as the tenant scope.

## CRUD Rules

- Create: insert `admin_id = req.user.admin_id || req.user.id`.
- Read: query with `WHERE admin_id = ?`.
- Update: load by primary key, return `404` if missing, return `403` if `record.admin_id` does not match the current tenant, then update with `WHERE id = ? AND admin_id = ?`.
- Delete: same ownership check as update, then delete with `WHERE id = ? AND admin_id = ?`.

## Migration

Run `backend/migrations/001_multi_tenant_admin_id.sql` once against the existing database if the `admin_id` columns do not exist yet.

Run `backend/migrations/002_repair_admin_workspaces.sql` if existing Admin accounts still share the same workspace.

The migration assigns existing shared records to the earliest active Admin:

```sql
SELECT user_id
FROM users
WHERE role = 'Admin' AND is_active = 1
ORDER BY user_id
LIMIT 1;
```

If existing data belongs to a different Admin, edit `@default_admin_id` before running the migration.

The backend also performs a startup repair:

- Admin rows are forced to `admin_id = user_id`.
- Staff user accounts with `created_by` are forced to `admin_id = created_by`.
- Existing unowned personnel, inventory, and logs are assigned to the first Admin.

## Scalable Practices

- Keep tenant filtering in backend queries, never in React.
- Add composite indexes such as `(admin_id, assigned_user_id)` for tenant-scoped joins.
- Keep ownership checks even when a URL contains a direct id like `/api/inventory/5`.
- Avoid global report queries unless they are explicitly super-admin routes.
- Use `JWT_SECRET` from `.env` in real deployments.
- Hash passwords before production use; this project currently stores plaintext passwords.
