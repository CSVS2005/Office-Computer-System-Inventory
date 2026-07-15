const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

(async () => {
  console.log('=== OFFICE INVENTORY SYSTEM DIAGNOSTIC ===\n');

  // 1. Check .env file
  console.log('1. Checking environment configuration...');
  const envPath = path.join(__dirname, 'backend', '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const lines = envContent.split('\n');
    const config = {};
    lines.forEach(line => {
      const [key, value] = line.split('=');
      if (key && value) config[key.trim()] = value.trim();
    });
    console.log('   ✓ .env file found');
    console.log(`     - DB_HOST: ${config.DB_HOST || 'NOT SET'}`);
    console.log(`     - DB_USER: ${config.DB_USER || 'NOT SET'}`);
    console.log(`     - DB_NAME: ${config.DB_NAME || 'NOT SET'}`);
    console.log(`     - DB_PASSWORD: ${config.DB_PASSWORD ? '(set)' : '(empty)'}`);
    console.log(`     - PORT: ${config.PORT || 'NOT SET'}`);
  } else {
    console.log('   ✗ .env file NOT FOUND');
  }

  // 2. Check database connectivity
  console.log('\n2. Testing database connection...');
  try {
    const pool = mysql.createPool({
      host: '127.0.0.1',
      user: 'root',
      password: '',
      database: 'inventory_system',
      port: 3306,
      connectionLimit: 1
    });

    const connection = await pool.getConnection();
    await connection.ping();
    console.log('   ✓ Connected to MySQL successfully');

    // 3. Check database and tables
    console.log('\n3. Checking database schema...');
    const [databases] = await connection.query(
      "SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = 'inventory_system'"
    );

    if (databases.length === 0) {
      console.log('   ✗ Database "inventory_system" does not exist');
      console.log('   Run: mysql -u root < backend/schema.sql');
    } else {
      console.log('   ✓ Database "inventory_system" exists');

      // 4. Check tables
      console.log('\n4. Checking tables...');
      const requiredTables = ['users', 'system_unit', 'inventory_records', 'activity_logs'];
      for (const table of requiredTables) {
        const [result] = await connection.query(
          "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'inventory_system' AND TABLE_NAME = ?",
          [table]
        );
        if (result.length > 0) {
          console.log(`   ✓ Table "${table}" exists`);
        } else {
          console.log(`   ✗ Table "${table}" MISSING`);
        }
      }

      // 5. Check users in database
      console.log('\n5. Checking users...');
      const [users] = await connection.query(
        'SELECT user_id, username, email, role FROM users LIMIT 10'
      );

      if (users.length === 0) {
        console.log('   ✗ No users found in database');
        console.log('   You must create at least one user to log in');
      } else {
        console.log(`   ✓ Found ${users.length} user(s) in database:`);
        users.forEach(u => {
          console.log(`     - ${u.username} (${u.role}) - ${u.email}`);
        });
      }

      // 6. Check users table structure
      console.log('\n6. Checking users table columns...');
      const [columns] = await connection.query(
        "SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = 'inventory_system' AND TABLE_NAME = 'users' ORDER BY ORDINAL_POSITION"
      );

      const requiredColumns = ['user_id', 'admin_id', 'surname', 'firstname', 'username', 'email', 'password', 'role', 'is_active'];
      let missing = [];
      for (const col of requiredColumns) {
        const found = columns.find(c => c.COLUMN_NAME === col);
        if (found) {
          console.log(`   ✓ ${col} (${found.COLUMN_TYPE})`);
        } else {
          console.log(`   ✗ ${col} MISSING`);
          missing.push(col);
        }
      }
    }

    connection.release();
    await pool.end();

  } catch (error) {
    console.log(`   ✗ Database connection failed: ${error.message}`);
    if (error.code === 'ECONNREFUSED') {
      console.log('   MySQL is not running or not listening on 127.0.0.1:3306');
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('   Authentication failed. Check DB_USER and DB_PASSWORD');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.log('   Database does not exist. Create it with: mysql -u root < backend/schema.sql');
    }
  }

  console.log('\n=== END DIAGNOSTIC ===');
})();
