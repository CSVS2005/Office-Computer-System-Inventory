const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const envPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else {
  console.warn(`Backend .env file not found at ${envPath}. Using process environment variables instead.`);
}

const mysql = require('mysql2/promise');

const rawDbHost = (process.env.DB_HOST || '127.0.0.1').trim();
const dbHost = rawDbHost === 'localhost' || rawDbHost === '::1' ? '127.0.0.1' : rawDbHost;
const dbUser = process.env.DB_USER;
const dbName = process.env.DB_NAME;
const dbPort = Number(process.env.DB_PORT || 3306);
const dbPassword = process.env.DB_PASSWORD || process.env.MYSQL_PASSWORD || process.env.MYSQL_ROOT_PASSWORD || '';

console.info('Database environment:', {
  host: dbHost,
  user: dbUser,
  name: dbName,
  passwordSet: Boolean(dbPassword),
  port: dbPort
});

if (!dbHost || !dbUser || !dbName) {
  console.error('Database environment variables are incomplete. Please verify DB_HOST, DB_USER, and DB_NAME in backend/.env.');
}

if (!dbPassword) {
  console.warn('DB_PASSWORD is empty. MySQL may reject root@localhost without a password. Set DB_PASSWORD in backend/.env.');
}

const pool = mysql.createPool({
  host: dbHost,
  user: dbUser,
  password: dbPassword,
  database: dbName,
  port: dbPort,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

async function testConnection() {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.ping();
    return true;
  } finally {
    if (connection) connection.release();
  }
}

module.exports = {
  pool,
  testConnection
};
