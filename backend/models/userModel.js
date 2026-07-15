const { pool } = require('../config/db');

async function getAllUsers(adminId) {
  const [rows] = await pool.query(
    `SELECT user_id AS id, admin_id, surname, firstname, username, email, profile_picture, role AS role_name, created_by, is_active,
      CASE WHEN is_active = 1 THEN 'Active' ELSE 'Deactivated' END AS status
     FROM users
     WHERE (role = 'Admin' AND user_id = ?)
        OR (role <> 'Admin' AND admin_id = ?)
     ORDER BY created_at DESC`,
    [adminId, adminId]
  );
  return rows;
}

module.exports = {
  getAllUsers
};
