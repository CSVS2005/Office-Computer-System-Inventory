const mysql = require('mysql2/promise');

async function checkDatabase() {
  try {
    const pool = mysql.createPool({
      host: '127.0.0.1',
      user: 'root',
      password: '',
      database: 'inventory_system',
      port: 3306
    });

    // Check if users table exists
    const [tables] = await pool.query(`SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`);
    console.log('Users table exists:', tables.length > 0);

    if (tables.length > 0) {
      // Get all users
      const [users] = await pool.query('SELECT user_id, username, email, role, is_active FROM users');
      console.log('Users in database:', users);
    }

    pool.end();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkDatabase();
