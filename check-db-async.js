const mysql = require('mysql2/promise');

(async () => {
  try {
    const pool = mysql.createPool({
      host: '127.0.0.1',
      user: 'root',
      password: '',
      database: 'inventory_system',
      port: 3306
    });

    console.log('Connected to database...');

    // Check if users table exists
    const [tables] = await pool.query(
      `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
    );
    console.log('Users table exists:', tables.length > 0);

    if (tables.length > 0) {
      // Get all users
      try {
        const [users] = await pool.query('SELECT user_id, username, email, role, is_active FROM users');
        console.log(`\nFound ${users.length} users in database:`);
        users.forEach(u => {
          console.log(`  - ID: ${u.user_id}, Username: ${u.username}, Email: ${u.email}, Role: ${u.role}, Active: ${u.is_active}`);
        });
      } catch (err) {
        console.error('Error querying users:', err.message);
      }

      // Check database schema
      try {
        const [columns] = await pool.query(
          `SELECT COLUMN_NAME, COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
        );
        console.log(`\nUsers table columns:`);
        columns.forEach(c => {
          console.log(`  - ${c.COLUMN_NAME} (${c.COLUMN_TYPE})`);
        });
      } catch (err) {
        console.error('Error getting column info:', err.message);
      }
    }

    await pool.end();
  } catch (error) {
    console.error('Fatal error:', error.message);
    console.error('Stack:', error.stack);
  }
})();
