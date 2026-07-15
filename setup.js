#!/usr/bin/env node
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

async function setupDatabase() {
  console.log('\n========================================');
  console.log('  OFFICE INVENTORY SYSTEM - SETUP');
  console.log('========================================\n');

  try {
    // Step 1: Create pool and test connection
    console.log('[1/5] Testing database connection...');
    const pool = mysql.createPool({
      host: '127.0.0.1',
      user: 'root',
      password: '',
      database: 'inventory_system',
      port: 3306
    });

    const connection = await pool.getConnection();
    await connection.ping();
    console.log('      ✓ MySQL connection successful\n');

    // Step 2: Verify tables exist
    console.log('[2/5] Verifying database schema...');
    const [tables] = await connection.query(
      "SHOW TABLES IN inventory_system"
    );
    console.log(`      ✓ Found ${tables.length} tables\n`);

    // Step 3: Check for users
    console.log('[3/5] Checking for existing users...');
    const [users] = await connection.query(
      'SELECT COUNT(*) as count FROM users'
    );
    const userCount = users[0].count;
    console.log(`      Found ${userCount} user(s)\n`);

    // Step 4: Create test users if needed
    console.log('[4/5] Setting up test accounts...');
    const testUsers = [
      {
        name: 'James Smith',
        username: 'james',
        email: 'james@office.local',
        password: 'password123',
        desc: 'Test User'
      },
      {
        name: 'Admin User',
        username: 'admin',
        email: 'admin@office.local',
        password: 'admin123',
        desc: 'Administrator'
      }
    ];

    for (const user of testUsers) {
      const [existing] = await connection.query(
        'SELECT user_id FROM users WHERE username = ?',
        [user.username]
      );

      if (existing.length === 0) {
        const hashedPassword = await bcrypt.hash(user.password, 10);
        const [name1, ...nameRest] = user.name.split(' ');
        const name2 = nameRest.join(' ') || name1;

        const [result] = await connection.query(
          `INSERT INTO users (surname, firstname, username, email, password, role, is_active) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [name1, name2, user.username, user.email, hashedPassword, 'Admin', 1]
        );

        await connection.query(
          'UPDATE users SET admin_id = ? WHERE user_id = ?',
          [result.insertId, result.insertId]
        );

        console.log(`      ✓ Created: ${user.username} (${user.desc})`);
      } else {
        console.log(`      ✓ Already exists: ${user.username}`);
      }
    }
    console.log();

    // Step 5: Show connection info
    console.log('[5/5] Verifying configuration...');
    const [dbStatus] = await connection.query('SELECT DATABASE() as db, USER() as user, VERSION() as version');
    console.log(`      ✓ Database: ${dbStatus[0].db}`);
    console.log(`      ✓ User: ${dbStatus[0].user}`);
    console.log(`      ✓ MySQL Version: ${dbStatus[0].version}\n`);

    connection.release();
    await pool.end();

    console.log('========================================');
    console.log('  ✓ SETUP COMPLETE');
    console.log('========================================\n');
    console.log('TEST ACCOUNTS:');
    console.log('  Username: james');
    console.log('  Password: password123\n');
    console.log('  Username: admin');
    console.log('  Password: admin123\n');
    console.log('NEXT STEPS:');
    console.log('  1. Start backend: npm run dev:server');
    console.log('  2. Start frontend: npm run dev');
    console.log('  3. Open http://localhost:5173');
    console.log('  4. Log in with one of the accounts above\n');

    process.exit(0);

  } catch (error) {
    console.error('\n✗ ERROR:', error.message);
    
    if (error.code === 'ECONNREFUSED') {
      console.error('\nMySQL is not running!');
      console.error('Make sure MySQL is started and listening on 127.0.0.1:3306\n');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.error('\nDatabase "inventory_system" not found!');
      console.error('Run the schema first: mysql -u root < backend/schema.sql\n');
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('\nMySQL authentication failed!');
      console.error('Check that:');
      console.error('  - DB_USER=root in backend/.env');
      console.error('  - DB_PASSWORD is correct (currently empty)\n');
    }
    
    process.exit(1);
  }
}

setupDatabase();
