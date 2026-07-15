const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

(async () => {
  try {
    const pool = mysql.createPool({
      host: '127.0.0.1',
      user: 'root',
      password: '',
      database: 'inventory_system',
      port: 3306
    });

    const connection = await pool.getConnection();

    // Get the james user
    const [users] = await connection.query(
      'SELECT user_id, username, email, password, role FROM users WHERE username = ?',
      ['james']
    );

    if (users.length === 0) {
      console.log('User james not found');
      connection.release();
      await pool.end();
      return;
    }

    const user = users[0];
    console.log('User found:');
    console.log('  ID:', user.user_id);
    console.log('  Username:', user.username);
    console.log('  Email:', user.email);
    console.log('  Role:', user.role);
    console.log('  Password hash:', user.password);
    console.log('  Password starts with $2:', user.password.startsWith('$2'));

    // Try to verify with different passwords
    const testPasswords = [
      'password123',
      'password',
      'Password123',
      'james',
      'admin123'
    ];

    console.log('\nTesting password verification:');
    for (const pwd of testPasswords) {
      try {
        const matches = await bcrypt.compare(pwd, user.password);
        console.log(`  "${pwd}": ${matches ? '✓ MATCH' : '✗ no match'}`);
      } catch (error) {
        console.log(`  "${pwd}": ERROR - ${error.message}`);
      }
    }

    connection.release();
    await pool.end();

  } catch (error) {
    console.error('Error:', error.message);
  }
})();
