const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

(async () => {
  let pool;
  try {
    pool = mysql.createPool({
      host: '127.0.0.1',
      user: 'root',
      password: '',
      database: 'inventory_system',
      port: 3306
    });

    console.log('Connecting to database...');
    const connection = await pool.getConnection();
    
    // First, verify the schema exists
    const [tables] = await connection.query(
      `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'inventory_system' AND TABLE_NAME = 'users'`
    );
    
    if (tables.length === 0) {
      console.error('ERROR: Users table does not exist in inventory_system database');
      console.log('Please run schema.sql first:');
      console.log('  mysql -u root inventory_system < backend/schema.sql');
      connection.release();
      await pool.end();
      process.exit(1);
    }

    console.log('✓ Users table exists');

    // Check existing users
    const [existingUsers] = await connection.query(
      'SELECT user_id, username FROM users WHERE username IN (?, ?)',
      ['james', 'admin']
    );

    console.log(`Found ${existingUsers.length} existing test users`);

    // Create test users if they don't exist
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
      }
    ];

    for (const user of testUsers) {
      const [existing] = await connection.query(
        'SELECT user_id FROM users WHERE username = ?',
        [user.username]
      );

      if (existing.length === 0) {
        const hashedPassword = await bcrypt.hash(user.password, 10);
        
        const [result] = await connection.query(
          `INSERT INTO users (surname, firstname, username, email, password, role, is_active) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [user.surname, user.firstname, user.username, user.email, hashedPassword, 'Admin', 1]
        );

        // Set admin_id to self for admin users
        await connection.query(
          'UPDATE users SET admin_id = ? WHERE user_id = ?',
          [result.insertId, result.insertId]
        );

        console.log(`✓ Created user: ${user.username} (ID: ${result.insertId})`);
        console.log(`  Password: ${user.password}`);
      } else {
        console.log(`✓ User already exists: ${user.username}`);
      }
    }

    connection.release();
    await pool.end();
    console.log('\n✓ Database seeding complete!');
    console.log('\nTest credentials:');
    console.log('  Username: james');
    console.log('  Password: password123');
    console.log('\n  Username: admin');
    console.log('  Password: admin123');

  } catch (error) {
    console.error('ERROR:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.error('Could not connect to MySQL. Is it running on port 3306?');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.error('Database "inventory_system" does not exist. Creating it...');
    }
    process.exit(1);
  }
})();
