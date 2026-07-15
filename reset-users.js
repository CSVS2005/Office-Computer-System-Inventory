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

    console.log('Resetting user passwords with bcrypt hashing...\n');

    // Define test users to create
    const testUsers = [
      {
        surname: 'Smith',
        firstname: 'James',
        username: 'james',
        email: 'james@office.local',
        password: 'password123'
      },
      {
        surname: 'Admin',
        firstname: 'Test',
        username: 'admin',
        email: 'admin@office.local',
        password: 'admin123'
      },
      {
        surname: 'Staff',
        firstname: 'Test',
        username: 'staff',
        email: 'staff@office.local',
        password: 'staff123'
      }
    ];

    // First, delete all existing users
    console.log('Step 1: Deleting all existing users...');
    const [delResult] = await connection.query('DELETE FROM users');
    console.log(`  ✓ Deleted ${delResult.affectedRows} users\n`);

    // Create new users with proper bcrypt hashes
    console.log('Step 2: Creating new users with bcrypt passwords...');
    for (const user of testUsers) {
      const hashedPassword = await bcrypt.hash(user.password, 10);
      
      const [result] = await connection.query(
        `INSERT INTO users (surname, firstname, username, email, password, role, is_active) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [user.surname, user.firstname, user.username, user.email, hashedPassword, 'Admin', 1]
      );

      // Set admin_id to self
      await connection.query(
        'UPDATE users SET admin_id = ? WHERE user_id = ?',
        [result.insertId, result.insertId]
      );

      console.log(`  ✓ Created: ${user.username} (ID: ${result.insertId})`);
      console.log(`    Password: ${user.password}`);
      console.log(`    Hash: ${hashedPassword.substring(0, 40)}...`);
    }

    // Verify passwords work
    console.log('\nStep 3: Verifying passwords...');
    for (const user of testUsers) {
      const [dbUsers] = await connection.query(
        'SELECT password FROM users WHERE username = ?',
        [user.username]
      );

      if (dbUsers.length > 0) {
        const matches = await bcrypt.compare(user.password, dbUsers[0].password);
        console.log(`  ✓ ${user.username}: ${matches ? 'Password works ✓' : 'Password FAILED ✗'}`);
      }
    }

    connection.release();
    await pool.end();

    console.log('\n========================================');
    console.log('✓ USER RESET COMPLETE');
    console.log('========================================\n');
    console.log('TEST ACCOUNTS:');
    console.log('  Username: james');
    console.log('  Password: password123\n');
    console.log('  Username: admin');
    console.log('  Password: admin123\n');
    console.log('  Username: staff');
    console.log('  Password: staff123\n');
    console.log('Try logging in now!');

  } catch (error) {
    console.error('ERROR:', error.message);
    process.exit(1);
  }
})();
