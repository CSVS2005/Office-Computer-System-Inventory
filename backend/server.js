const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const multer = require('multer');
const PDFDocument = require('pdfkit');
const { pool, testConnection } = require('./config/db');
const { getAllUsers } = require('./models/userModel');
const { hashPassword, verifyPassword, normalizeString } = require('./utils/auth');

const PORT = Number(process.env.PORT || 4000);
const CLIENT_URLS = (process.env.CLIENT_URLS || process.env.CLIENT_URL || 'http://localhost:5173,http://10.2.3.215:5173')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

// Derive hostnames from configured origins so we accept any port for allowed hosts (useful during dev)
const CLIENT_HOSTNAMES = CLIENT_URLS.map((u) => {
  try {
    const parsed = new URL(u);
    return parsed.hostname;
  } catch (e) {
    return u.replace(/^https?:\/\//, '').split(':')[0];
  }
});

const app = express();
const profileUploadDir = path.join(__dirname, 'uploads', 'profile');
fs.mkdirSync(profileUploadDir, { recursive: true });
console.info('Allowed client hostnames for CORS:', CLIENT_HOSTNAMES.join(', '));
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    try {
      const parsed = new URL(origin);
      if (CLIENT_HOSTNAMES.includes(parsed.hostname)) return callback(null, true);
    } catch (err) {
      // fall through to reject
    }
    callback(new Error(`Origin not allowed by CORS: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const JWT_SECRET = process.env.JWT_SECRET || 'change-this-development-secret';
const USER_PROFILE_COLUMNS = `user_id as id, admin_id,
  COALESCE(NULLIF(first_name, ''), firstname) AS first_name,
  COALESCE(NULLIF(last_name, ''), surname) AS last_name,
  COALESCE(NULLIF(first_name, ''), firstname) AS firstname,
  COALESCE(NULLIF(last_name, ''), surname) AS surname,
  username, email, role, created_by, is_active, profile_picture`;
const ALLOWED_PROFILE_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_PROFILE_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const profileUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, profileUploadDir),
    filename: (req, file, cb) => {
      const extension = path.extname(file.originalname || '').toLowerCase();
      const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${extension}`;
      cb(null, uniqueName);
    }
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_PROFILE_IMAGE_TYPES.has(file.mimetype) || !ALLOWED_PROFILE_IMAGE_EXTENSIONS.has(extension)) {
      return cb(new Error('Profile picture must be a JPG, PNG, or WEBP image.'));
    }
    return cb(null, true);
  }
});

function base64Url(input) {
  return Buffer.from(input).toString('base64url');
}

function signJwt(payload) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + 60 * 60 * 24 };
  const encodedHeader = base64Url(JSON.stringify(header));
  const encodedBody = base64Url(JSON.stringify(body));
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedBody}`)
    .digest('base64url');
  return `${encodedHeader}.${encodedBody}.${signature}`;
}

function verifyJwt(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [encodedHeader, encodedBody, signature] = parts;
  const expected = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedBody}`)
    .digest('base64url');
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(encodedBody, 'base64url').toString('utf8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch (error) {
    return null;
  }
}

app.get('/api/test', async (req, res) => {
  try {
    await testConnection();
    return res.json({
      success: true,
      message: 'API is running and database connection is healthy.',
      database: {
        host: process.env.DB_HOST,
        name: process.env.DB_NAME,
        status: 'connected'
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Database connection failed.',
      error: error.message
    });
  }
});

function normalizeUser(row) {
  if (!row) return null;
  const normalized = { ...row };
  delete normalized.password;
  const roleName = String(normalized.role || normalized.role_name || 'Staff').toLowerCase();
  const id = Number(normalized.id || normalized.user_id);
  const adminId = roleName === 'admin' ? id : Number(normalized.admin_id || normalized.created_by || id);
  const firstName = normalized.firstname || normalized.first_name || '';
  const lastName = normalized.surname || normalized.last_name || '';
  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();
  const profilePicture = normalized.profile_picture || null;
  const profilePictureUrl = profilePicture ? `/${String(profilePicture).replace(/^\/+/, '')}` : null;
  const isActive = Number(normalized.is_active) === 1;
  return {
    ...normalized,
    id,
    admin_id: adminId,
    firstname: firstName,
    surname: lastName,
    first_name: firstName,
    last_name: lastName,
    full_name: fullName || normalized.username || normalized.email || 'User',
    role_name: roleName,
    is_active: isActive ? 1 : 0,
    status: isActive ? 'Active' : 'Deactivated',
    profile_picture: profilePicture,
    profile_picture_url: profilePictureUrl
  };
}

function absoluteProfileUrl(req, user) {
  if (!user?.profile_picture_url) return null;
  return `${req.protocol}://${req.get('host')}${user.profile_picture_url}`;
}

function withProfileUrl(req, user) {
  const normalized = normalizeUser(user);
  if (!normalized) return null;
  return { ...normalized, profile_picture_url: absoluteProfileUrl(req, normalized) };
}

function getTokenUserId(header) {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) return null;
  const jwtPayload = verifyJwt(token);
  if (jwtPayload?.id) return Number(jwtPayload.id);
  if (!token.startsWith('local-token-')) return null;
  const id = Number(token.replace('local-token-', ''));
  return Number.isNaN(id) ? null : id;
}

async function getCurrentUser(req) {
  if (req.user) return req.user;
  const userId = getTokenUserId(req.headers.authorization);
  if (!userId) return null;
  const [rows] = await pool.query(
    `SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE user_id = ? AND is_active = ?`,
    [userId, 1]
  );
  const user = rows[0];
  if (!user) return null;
  req.user = normalizeUser(user);
  return req.user;
}

function tenantId(user) {
  if (String(user?.role_name || user?.role || '').toLowerCase() === 'admin') {
    return Number(user?.id || user?.user_id);
  }
  return Number(user?.admin_id || user?.id);
}

function tenantScope(user) {
  return tenantId(user);
}

function userRole(user) {
  return String(user?.role_name || user?.role || '').toLowerCase();
}

function isAdmin(user) {
  return userRole(user) === 'admin';
}

async function requireCurrentUser(req, res) {
  const current = await getCurrentUser(req);
  if (!current) {
    sendError(res, 401, 'Unauthorized');
    return null;
  }
  return current;
}

async function ensureAssignedUserOwner(userId, current) {
  if (!userId) return true;
  const row = await querySingle('SELECT user_id, admin_id FROM users WHERE user_id = ? AND is_active = ?', [userId, 1]);
  if (!row) return false;
  return Number(row.admin_id) === tenantScope(current);
}

function canManageInventoryRecord(current, row) {
  if (!row || Number(row.admin_id) !== tenantScope(current)) return false;
  return ['admin', 'staff'].includes(userRole(current));
}

function canAccessInventory(current) {
  return ['admin', 'staff'].includes(userRole(current));
}

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

async function querySingle(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows[0] || null;
}

async function queryAll(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function columnExists(tableName, columnName) {
  const row = await querySingle(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return Boolean(row);
}

async function addColumnIfMissing(tableName, definition) {
  const columnName = definition.trim().split(/\s+/)[0].replace(/`/g, '');
  if (await columnExists(tableName, columnName)) return;
  await pool.query(`ALTER TABLE ${tableName} ADD COLUMN ${definition}`);
}

async function modifyColumnIfExists(tableName, columnName, definition) {
  if (!(await columnExists(tableName, columnName))) return;
  await pool.query(`ALTER TABLE ${tableName} MODIFY COLUMN ${definition}`);
}

async function indexExists(tableName, indexName) {
  const row = await querySingle(
    `SELECT INDEX_NAME
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [tableName, indexName]
  );
  return Boolean(row);
}

async function addIndexIfMissing(tableName, indexName, columns) {
  if (await indexExists(tableName, indexName)) return;
  await pool.query(`ALTER TABLE ${tableName} ADD INDEX ${indexName} (${columns})`);
}

async function dropForeignKeyIfExists(tableName, constraintName) {
  const row = await querySingle(
    `SELECT CONSTRAINT_NAME
     FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
    [tableName, constraintName]
  );
  if (!row) return false;
  await pool.query(`ALTER TABLE ${tableName} DROP FOREIGN KEY ${constraintName}`);
  return true;
}

async function addForeignKeyIfMissing(tableName, constraintName, definition) {
  const row = await querySingle(
    `SELECT CONSTRAINT_NAME
     FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
    [tableName, constraintName]
  );
  if (row) return;
  await pool.query(`ALTER TABLE ${tableName} ADD CONSTRAINT ${constraintName} ${definition}`);
}

async function ensureTenantSchema() {
  await addColumnIfMissing('users', 'admin_id INT NULL AFTER user_id');
  await addColumnIfMissing('users', 'first_name VARCHAR(25) NULL AFTER surname');
  await addColumnIfMissing('users', 'last_name VARCHAR(25) NULL AFTER first_name');
  await addColumnIfMissing('users', 'profile_picture VARCHAR(255) NULL AFTER email');
  await addColumnIfMissing('users', 'is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER created_by');
  await addColumnIfMissing('inventory_records', 'admin_id INT NULL AFTER inventory_record_id');
  await addColumnIfMissing('activity_logs', 'admin_id INT NULL AFTER log_id');
  const droppedAssignedUserKey = await dropForeignKeyIfExists('inventory_records', 'fk_inventory_records_assigned_user');
  await modifyColumnIfExists('inventory_records', 'assigned_user_id', 'assigned_user_id INT NULL');
  await pool.query("UPDATE inventory_records SET status = 'Retired' WHERE status = 'Replaced'");
  await modifyColumnIfExists(
    'inventory_records',
    'status',
    "status ENUM('Active', 'Defective', 'Under Maintenance', 'Retired') NOT NULL DEFAULT 'Active'"
  );
  if (droppedAssignedUserKey) {
    await pool.query('UPDATE inventory_records SET assigned_user_id = NULL WHERE assigned_user_id IS NOT NULL');
  }

  await pool.query(
    `UPDATE users
     SET first_name = firstname
     WHERE (first_name IS NULL OR first_name = '') AND firstname IS NOT NULL`
  );

  await pool.query(
    `UPDATE users
     SET last_name = surname
     WHERE (last_name IS NULL OR last_name = '') AND surname IS NOT NULL`
  );

  const defaultAdmin = await querySingle(
    `SELECT user_id
     FROM users
     WHERE role = 'Admin'
     ORDER BY user_id
     LIMIT 1`
  );

  await pool.query(
    `UPDATE users
     SET admin_id = user_id
     WHERE role = 'Admin' AND (admin_id IS NULL OR admin_id <> user_id)`
  );

  await pool.query(
    `UPDATE users
     SET admin_id = created_by
     WHERE role <> 'Admin' AND created_by IS NOT NULL AND (admin_id IS NULL OR admin_id <> created_by)`
  );

  if (defaultAdmin?.user_id) {
    await pool.query(
      `UPDATE users
       SET admin_id = ?
       WHERE role <> 'Admin' AND admin_id IS NULL`,
      [defaultAdmin.user_id]
    );

    await pool.query(
      `UPDATE inventory_records ir
       LEFT JOIN users assigned ON assigned.user_id = ir.assigned_user_id
       SET ir.admin_id = COALESCE(assigned.admin_id, ?)
       WHERE ir.admin_id IS NULL`,
      [defaultAdmin.user_id]
    );

    await pool.query(
      `UPDATE activity_logs al
       LEFT JOIN users u ON u.user_id = al.user_id
       SET al.admin_id = COALESCE(u.admin_id, ?)
       WHERE al.admin_id IS NULL`,
      [defaultAdmin.user_id]
    );
  }

  await addIndexIfMissing('users', 'idx_users_admin_id', 'admin_id');
  await addIndexIfMissing('inventory_records', 'idx_inventory_records_admin_id', 'admin_id');
  await addIndexIfMissing('inventory_records', 'idx_inventory_records_admin_assigned', 'admin_id, assigned_user_id');
  await addIndexIfMissing('activity_logs', 'idx_activity_logs_admin_id', 'admin_id');
  await pool.query(
    `UPDATE inventory_records ir
     LEFT JOIN users assigned ON assigned.user_id = ir.assigned_user_id AND assigned.admin_id = ir.admin_id
     SET ir.assigned_user_id = NULL
     WHERE ir.assigned_user_id IS NOT NULL AND assigned.user_id IS NULL`
  );
  await pool.query(
    `UPDATE inventory_records ir
     JOIN users jai
       ON jai.admin_id = ir.admin_id
      AND (
        LOWER(jai.username) = 'jai'
        OR LOWER(jai.firstname) = 'jai'
        OR LOWER(jai.first_name) = 'jai'
      )
     LEFT JOIN users inventoried
       ON inventoried.user_id = ir.inventoried_by
      AND inventoried.admin_id = ir.admin_id
     SET ir.inventoried_by = jai.user_id
     WHERE inventoried.user_id IS NULL`
  );
  await addForeignKeyIfMissing(
    'inventory_records',
    'fk_inventory_records_assigned_user',
    'FOREIGN KEY (assigned_user_id) REFERENCES users(user_id) ON DELETE SET NULL'
  );
}

// AUTH ENDPOINTS
app.post('/api/auth/login', async (req, res) => {
  try {
    const username = normalizeString(req.body?.username);
    const password = normalizeString(req.body?.password);

    if (!username || !password) return sendError(res, 400, 'Username and password are required');

    const user = await querySingle(
      `SELECT ${USER_PROFILE_COLUMNS}, password FROM users WHERE username = ?`,
      [username]
    );

    if (!user) return sendError(res, 401, 'Invalid username or password');

    if (Number(user.is_active) !== 1) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact the administrator.'
      });
    }

    const passwordMatches = await verifyPassword(password, user.password);
    if (!passwordMatches) return sendError(res, 401, 'Invalid username or password');

    const normalized = withProfileUrl(req, user);
    if (normalized.role_name === 'admin' && Number(user.admin_id) !== Number(user.id)) {
      await pool.query('UPDATE users SET admin_id = ? WHERE user_id = ?', [user.id, user.id]);
      normalized.admin_id = Number(user.id);
    }

    return res.json({ token: signJwt({ id: normalized.id, admin_id: normalized.admin_id, role: normalized.role }), user: normalized });
  } catch (error) {
    console.error('Login error:', error);
    return sendError(res, 500, 'Unable to sign in at this time.');
  }
});

app.post('/api/auth/signup', async (req, res) => {
  try {
    const fullName = normalizeString(req.body?.full_name || req.body?.fullName || '');
    const username = normalizeString(req.body?.username || '');
    const email = normalizeString(req.body?.email || '').toLowerCase();
    const password = normalizeString(req.body?.password || '');

    if (!fullName || !username || !email || !password) {
      return sendError(res, 400, 'Full name, username, email, and password are required');
    }

    const [surname, ...firstNameParts] = fullName.split(' ');
    const firstname = firstNameParts.join(' ') || surname;
    const existing = await querySingle('SELECT user_id FROM users WHERE username = ? OR email = ?', [username, email]);
    if (existing) return sendError(res, 409, 'Username or email already exists');

    const hashedPassword = await hashPassword(password);
    const [result] = await pool.query(
      'INSERT INTO users (surname, firstname, username, email, password, role, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [surname, firstname, username, email, hashedPassword, 'Admin', 1]
    );

    await pool.query('UPDATE users SET admin_id = ? WHERE user_id = ?', [result.insertId, result.insertId]);
    const user = await querySingle(`SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE user_id = ?`, [result.insertId]);
    return res.json({ token: signJwt({ id: user.id, admin_id: user.admin_id, role: user.role }), user: withProfileUrl(req, user) });
  } catch (error) {
    console.error('Registration Error:', error);
    return sendError(res, 500, 'Unable to create account at this time.');
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return sendError(res, 400, 'Email is required');
  const user = await querySingle('SELECT user_id, admin_id FROM users WHERE LOWER(email) = LOWER(?) AND is_active = ?', [email, 1]);
  if (!user) return sendError(res, 404, 'No active account found for that email address');
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [user.admin_id || user.user_id, user.user_id, `Password reset requested`]);
  console.info(`Password reset code for ${email}: ${code}`);
  return res.json({ message: 'Verification code sent to your email address.', debugCode: code });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { email, code, password } = req.body || {};
  if (!email || !code || !password) return sendError(res, 400, 'Email, code, and new password are required');
  const user = await querySingle('SELECT user_id, admin_id FROM users WHERE LOWER(email) = LOWER(?) AND is_active = ?', [email, 1]);
  if (!user) return sendError(res, 404, 'No active account found for that email address');
  const hashedPassword = await hashPassword(password);
  await pool.query('UPDATE users SET password = ? WHERE user_id = ?', [hashedPassword, user.user_id]);
  await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [user.admin_id || user.user_id, user.user_id, `Password changed`]);
  return res.json({ message: 'Your password has been updated.' });
});

app.get('/api/auth/me', async (req, res) => {
  const currentUser = await getCurrentUser(req);
  if (!currentUser) return sendError(res, 401, 'Session expired');
  return res.json({ user: withProfileUrl(req, currentUser) });
});

app.get(['/api/profile', '/profile'], async (req, res) => {
  const current = await requireCurrentUser(req, res);
  if (!current) return;
  return res.json({ data: withProfileUrl(req, current), user: withProfileUrl(req, current) });
});

app.put(['/api/profile', '/profile'], (req, res) => {
  profileUpload.single('profile_picture')(req, res, async (uploadError) => {
    if (uploadError) {
      const message = uploadError.code === 'LIMIT_FILE_SIZE'
        ? 'Profile picture must be 2MB or smaller.'
        : uploadError.message || 'Unable to upload profile picture.';
      return sendError(res, 400, message);
    }

    const current = await requireCurrentUser(req, res);
    if (!current) return;

    try {
      const firstname = normalizeString(req.body?.first_name || req.body?.firstname || current.firstname);
      const surname = normalizeString(req.body?.last_name || req.body?.surname || current.surname);
      const email = normalizeString(req.body?.email || current.email).toLowerCase();
      const username = normalizeString(req.body?.username || current.username);

      if (!firstname || !surname || !email) {
        return sendError(res, 400, 'First name, last name, and email are required.');
      }

      if (username) {
        const existingUsername = await querySingle('SELECT user_id FROM users WHERE username = ? AND user_id <> ?', [username, current.id]);
        if (existingUsername) return sendError(res, 409, 'Username is already in use.');
      }

      const existingEmail = await querySingle('SELECT user_id FROM users WHERE email = ? AND user_id <> ?', [email, current.id]);
      if (existingEmail) return sendError(res, 409, 'Email is already in use.');

      const profilePath = req.file ? `uploads/profile/${req.file.filename}` : current.profile_picture;
      const [updateResult] = await pool.query(
        `UPDATE users
         SET first_name = ?, last_name = ?, firstname = ?, surname = ?, email = ?, username = ?, profile_picture = ?
         WHERE user_id = ? AND is_active = ?`,
        [firstname, surname, firstname, surname, email, username || current.username, profilePath || null, current.id, 1]
      );

      if (Number(updateResult.affectedRows || 0) === 0) {
        return sendError(res, 404, 'Active profile record was not found.');
      }

      const updated = await querySingle(`SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE user_id = ?`, [current.id]);
      req.user = normalizeUser(updated);
      await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(req.user), req.user.id, 'Updated profile']);
      return res.json({ data: withProfileUrl(req, updated), user: withProfileUrl(req, updated) });
    } catch (error) {
      console.error('Profile update error:', error);
      return sendError(res, 500, error?.sqlMessage || error?.message || 'Unable to update profile at this time.');
    }
  });
});

// DASHBOARD
app.get('/api/dashboard', async (req, res) => {
  const current = await requireCurrentUser(req, res);
  if (!current) return;
  const adminId = tenantScope(current);

  const inventoryRows = await queryAll(`
    SELECT ir.inventory_record_id, ir.brand_model, ir.status, ir.inventory_date,
           ir.assigned_user_id,
           inventoried.username AS inventoried_username,
           inventoried.surname AS inventoried_surname,
           inventoried.firstname AS inventoried_firstname
    FROM inventory_records ir
    LEFT JOIN users inventoried ON ir.inventoried_by = inventoried.user_id
    WHERE ir.admin_id = ?
  `, [adminId]);

  const staffCount = await querySingle('SELECT COUNT(*) as cnt FROM users WHERE role = ? AND admin_id = ?', ['Staff', adminId]);

  const totals = {
    computers: inventoryRows.length,
    active_devices: inventoryRows.filter((r) => r.status === 'Active').length,
    defective_devices: inventoryRows.filter((r) => r.status === 'Defective').length,
    under_maintenance_devices: inventoryRows.filter((r) => r.status === 'Under Maintenance').length,
    staff_accounts: staffCount?.cnt || 0,
    assigned_computers: inventoryRows.filter((r) => r.assigned_user_id).length,
    available_computers: inventoryRows.filter((r) => r.status === 'Active').length
  };

  const recentInventory = inventoryRows.slice(0, 5);
  const activityLogs = await queryAll(`
    SELECT al.log_id AS id, al.user_id, al.action, al.description, al.created_at,
           CONCAT(COALESCE(u.firstname, ''), ' ', COALESCE(u.surname, '')) AS full_name
    FROM activity_logs al
    LEFT JOIN users u ON u.user_id = al.user_id
    WHERE al.admin_id = ?
    ORDER BY al.created_at DESC
    LIMIT 5
  `, [adminId]);

  return res.json({
    totals,
    workspace_summary: {
      total_staff: totals.staff_accounts,
      total_inventory: totals.computers,
      total_assigned_computers: totals.assigned_computers,
      total_available_computers: totals.available_computers,
      total_under_maintenance_devices: totals.under_maintenance_devices,
      total_defective_devices: totals.defective_devices
    },
    recent_inventory: recentInventory,
    activity_logs: activityLogs
  });
});

// INVENTORY
app.get('/api/inventory', async (req, res) => {
  const current = await requireCurrentUser(req, res);
  if (!current) return;
  if (!canAccessInventory(current)) return sendError(res, 403, 'You do not have permission to view inventory records.');
  const adminId = tenantScope(current);
  const status = String(req.query.status || '').trim();
  const search = String(req.query.search || '').trim().toLowerCase();
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 10);
  const offset = (page - 1) * limit;

  const conditions = ['ir.admin_id = ?'];
  const params = [adminId];
  if (status) {
    conditions.push('ir.status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(LOWER(assigned.username) LIKE ? OR LOWER(assigned.surname) LIKE ? OR LOWER(assigned.firstname) LIKE ? OR LOWER(ir.brand_model) LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const totalRow = await querySingle(`SELECT COUNT(*) AS total FROM inventory_records ir LEFT JOIN users assigned ON ir.assigned_user_id = assigned.user_id ${where}`, params);
  const rows = await queryAll(
    `SELECT ir.*,
            assigned.username AS assigned_username,
            assigned.surname AS assigned_surname,
            assigned.firstname AS assigned_firstname,
            u.username AS inventoried_username,
            u.surname AS inventoried_surname, u.firstname AS inventoried_firstname
     FROM inventory_records ir
     LEFT JOIN users assigned ON ir.assigned_user_id = assigned.user_id
     LEFT JOIN users u ON ir.inventoried_by = u.user_id
     ${where}
     ORDER BY ir.inventory_date DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  return res.json({ data: rows, meta: { page, limit, total: totalRow?.total || 0 } });
});

app.post('/api/inventory', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current) return sendError(res, 401, 'Unauthorized request.');
  if (!canAccessInventory(current)) return sendError(res, 403, 'You do not have permission to create inventory records.');
  console.log('Inventory POST body', req.body);
  const { brand_model, serial_number, property_number, status, inventory_date, processor, ram, hard_drive, graphics_card, network, optical_drive, display_device, avr_ups, printer, keyboard_mouse, operating_system, installed_software, remarks } = req.body || {};
  if (!brand_model || !inventory_date) return sendError(res, 400, 'Brand/model and inventory date are required');

  const requestedAssignment = req.body?.assigned_user_id ?? null;
  const assignedUserId = requestedAssignment === null || requestedAssignment === ''
    ? null
    : Number(requestedAssignment);
  if (assignedUserId !== null && (!Number.isInteger(assignedUserId) || assignedUserId <= 0)) {
    return sendError(res, 400, 'Assigned user account is invalid.');
  }
  if (assignedUserId !== null && !(await ensureAssignedUserOwner(assignedUserId, current))) {
    return sendError(res, 403, 'You do not have permission to assign inventory to this user account.');
  }

  const inventoriedBy = Number(current.id || current.user_id);
  if (!Number.isInteger(inventoriedBy) || inventoriedBy <= 0) {
    return sendError(res, 401, 'Authenticated user could not be resolved for inventory creation.');
  }

  try {
    console.log('Inventory insert start', { brand_model, inventory_date, assigned_user_id: assignedUserId, currentUserId: current.id });
    const [result] = await pool.query(
      `INSERT INTO inventory_records (admin_id, brand_model, serial_number, property_number, status, inventory_date, assigned_user_id, inventoried_by, processor, ram, hard_drive, graphics_card, network, optical_drive, display_device, avr_ups, printer, keyboard_mouse, operating_system, installed_software, remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tenantScope(current), brand_model, serial_number || '', property_number || '', status || 'Active', inventory_date, assignedUserId, inventoriedBy, processor || '', ram || '', hard_drive || '', graphics_card || '', network || '', optical_drive || '', display_device || '', avr_ups || '', printer || '', keyboard_mouse || '', operating_system || '', installed_software || '', remarks || '']
    );
    const row = await querySingle(`SELECT ir.*, assigned.username AS assigned_username, assigned.surname AS assigned_surname, assigned.firstname AS assigned_firstname FROM inventory_records ir LEFT JOIN users assigned ON ir.assigned_user_id = assigned.user_id WHERE ir.inventory_record_id = ? AND ir.admin_id = ?`, [result.insertId, tenantScope(current)]);
    await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(current), current.id, `Added inventory record ${brand_model}`]);
    console.log('Inventory insert success', { inventory_record_id: result.insertId });
    return res.json({ data: row });
  } catch (error) {
    console.error('Inventory insert error:', error);
    const errorMessage = error?.message || 'Unable to create inventory record.';
    const sqlState = error?.sqlState || 'UNKNOWN';
    const code = error?.code || 'UNKNOWN';
    return sendError(res, 500, `Inventory creation failed: ${errorMessage} (${code} / ${sqlState})`);
  }
});

app.put('/api/inventory/:id', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current) return sendError(res, 401, 'Unauthorized request.');
  const row = await querySingle('SELECT * FROM inventory_records WHERE inventory_record_id = ?', [req.params.id]);
  if (!row) return sendError(res, 404, 'Inventory record not found');
  if (Number(row.admin_id) !== tenantScope(current)) return sendError(res, 403, 'You do not have permission to update this inventory record.');
  if (!canManageInventoryRecord(current, row)) return sendError(res, 403, 'You do not have permission to update inventory records.');

  const allowedInventoryUpdates = [
    'assigned_user_id',
    'brand_model',
    'serial_number',
    'property_number',
    'status',
    'inventory_date',
    'processor',
    'ram',
    'hard_drive',
    'graphics_card',
    'network',
    'optical_drive',
    'display_device',
    'avr_ups',
    'printer',
    'keyboard_mouse',
    'operating_system',
    'installed_software',
    'remarks'
  ];
  const updates = {};
  allowedInventoryUpdates.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(req.body || {}, field)) {
      updates[field] = req.body[field];
    }
  });
  if (updates.assigned_user_id !== undefined) {
    updates.assigned_user_id = updates.assigned_user_id === null || updates.assigned_user_id === ''
      ? null
      : Number(updates.assigned_user_id);
    if (updates.assigned_user_id !== null && (!Number.isInteger(updates.assigned_user_id) || updates.assigned_user_id <= 0)) {
      return sendError(res, 400, 'Assigned user account is invalid.');
    }
    if (updates.assigned_user_id !== null && !(await ensureAssignedUserOwner(updates.assigned_user_id, current))) {
      return sendError(res, 403, 'You do not have permission to assign inventory to this user account.');
    }
  }
  const setClauses = Object.keys(updates).map((k) => `${k} = ?`);
  if (!setClauses.length) return res.json({ data: row });
  const values = [...Object.values(updates), row.inventory_record_id, tenantScope(current)];
  await pool.query(`UPDATE inventory_records SET ${setClauses.join(', ')} WHERE inventory_record_id = ? AND admin_id = ?`, values);
  const updated = await querySingle(`SELECT ir.*, assigned.username AS assigned_username, assigned.surname AS assigned_surname, assigned.firstname AS assigned_firstname FROM inventory_records ir LEFT JOIN users assigned ON ir.assigned_user_id = assigned.user_id WHERE ir.inventory_record_id = ? AND ir.admin_id = ?`, [row.inventory_record_id, tenantScope(current)]);
  await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(current), current.id, `Updated inventory record ${updated.brand_model}`]);
  return res.json({ data: updated });
});

app.delete('/api/inventory/:id', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current) return sendError(res, 401, 'Unauthorized request.');
  const row = await querySingle('SELECT * FROM inventory_records WHERE inventory_record_id = ?', [req.params.id]);
  if (!row) return sendError(res, 404, 'Inventory record not found');
  if (Number(row.admin_id) !== tenantScope(current)) return sendError(res, 403, 'You do not have permission to delete this inventory record.');
  if (!canManageInventoryRecord(current, row)) return sendError(res, 403, 'You do not have permission to delete inventory records.');
  await pool.query('DELETE FROM inventory_records WHERE inventory_record_id = ? AND admin_id = ?', [row.inventory_record_id, tenantScope(current)]);
  await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(current), current.id, `Deleted inventory record ${row.brand_model}`]);
  return res.json({ data: row });
});

app.get('/api/assignable-users', async (req, res) => {
  const current = await requireCurrentUser(req, res);
  if (!current) return;
  if (!canAccessInventory(current)) return sendError(res, 403, 'You do not have permission to view assignable users.');

  const rows = await queryAll(
    `SELECT user_id AS id, username, firstname AS first_name, surname AS last_name, role AS role_name
     FROM users
     WHERE is_active = ? AND ((role = 'Admin' AND user_id = ?) OR (role <> 'Admin' AND admin_id = ?))
     ORDER BY role = 'Admin' DESC, username ASC`,
    [1, tenantScope(current), tenantScope(current)]
  );

  return res.json({ data: rows });
});

// REPORTS
app.get('/api/reports/inventory', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current || current.role_name !== 'admin') return sendError(res, 403, 'Only administrators can access reports.');
  const adminId = tenantScope(current);
  const status = String(req.query.status || '').trim();
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();
  
  const params = [adminId];
  const conditions = ['ir.admin_id = ?'];
  if (status) {
    conditions.push('ir.status = ?');
    params.push(status);
  }
  if (from) {
    conditions.push('ir.inventory_date >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('ir.inventory_date <= ?');
    params.push(to);
  }
  const where = `WHERE ${conditions.join(' AND ')}`;
  
  const rows = await queryAll(`
    SELECT ir.*,
      assigned.username AS assigned_username,
      assigned.surname AS assigned_surname,
      assigned.firstname AS assigned_firstname,
      inventoried.username AS inventoried_username,
      inventoried.surname AS inventoried_surname,
      inventoried.firstname AS inventoried_firstname
    FROM inventory_records ir
    LEFT JOIN users assigned ON ir.assigned_user_id = assigned.user_id
    LEFT JOIN users inventoried ON ir.inventoried_by = inventoried.user_id
    ${where}
    ORDER BY ir.inventory_date DESC
  `, params);
  return res.json({ data: rows });
});

app.get('/api/reports/inventory/excel', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current || current.role_name !== 'admin') return sendError(res, 403, 'Only administrators can access reports.');
  const adminId = tenantScope(current);
  const status = String(req.query.status || '').trim();
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();
  
  const params = [adminId];
  const conditions = ['ir.admin_id = ?'];
  if (status) {
    conditions.push('ir.status = ?');
    params.push(status);
  }
  if (from) {
    conditions.push('ir.inventory_date >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('ir.inventory_date <= ?');
    params.push(to);
  }
  const where = `WHERE ${conditions.join(' AND ')}`;
  
  const rows = await queryAll(`
    SELECT ir.brand_model, ir.property_number, ir.remarks, ir.serial_number, ir.status, ir.processor,
      ir.ram, ir.hard_drive, ir.graphics_card, ir.network, ir.optical_drive, ir.display_device,
      ir.avr_ups, ir.printer, ir.keyboard_mouse, ir.operating_system, ir.installed_software, ir.inventory_date,
      assigned.username AS assigned_username,
      assigned.surname AS assigned_surname,
      assigned.firstname AS assigned_firstname,
      inventoried.username AS inventoried_username,
      inventoried.surname AS inventoried_surname,
      inventoried.firstname AS inventoried_firstname
    FROM inventory_records ir
    LEFT JOIN users assigned ON ir.assigned_user_id = assigned.user_id
    LEFT JOIN users inventoried ON ir.inventoried_by = inventoried.user_id
    ${where}
    ORDER BY ir.inventory_date DESC
  `, params);
  const excelColumns = [
    'Computer',
    'Property Number / Remarks',
    'Serial Number',
    'Status',
    'Processor',
    'RAM',
    'Hard Drive',
    'Graphics Card',
    'Network',
    'Optical Drive',
    'Display',
    'AVR/UPS',
    'Printer',
    'Keyboard/Mouse',
    'Operating System',
    'Installed Software',
    'Date of Inventory',
    'Inventoried By'
  ];
  const escapeCell = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const dateCell = (value) => {
    if (!value) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return String(value).slice(0, 10);
  };
  const rowsHtml = rows.map((row) => {
    const inventoriedBy = row.inventoried_firstname || row.inventoried_username || 'Unknown';
    const cells = [
      row.brand_model,
      [row.property_number, row.remarks].filter(Boolean).join(' / '),
      row.serial_number,
      row.status,
      row.processor,
      row.ram,
      row.hard_drive,
      row.graphics_card,
      row.network,
      row.optical_drive,
      row.display_device,
      row.avr_ups,
      row.printer,
      row.keyboard_mouse,
      row.operating_system,
      row.installed_software,
      dateCell(row.inventory_date),
      inventoriedBy
    ];
    return `<tr>${cells.map((cell) => `<td>${escapeCell(cell)}</td>`).join('')}</tr>`;
  }).join('');
  const html = `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    table { border-collapse: collapse; }
    th, td { border: 1px solid #d8dee8; padding: 6px 8px; white-space: nowrap; }
    th { background: #f1f5f9; font-weight: bold; }
  </style>
</head>
<body>
  <table>
    <thead><tr>${excelColumns.map((column) => `<th>${escapeCell(column)}</th>`).join('')}</tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
  res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="inventory-report.xls"');
  res.send(html);
});

app.get('/api/reports/inventory/pdf', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current || current.role_name !== 'admin') return sendError(res, 403, 'Only administrators can access reports.');

  const adminId = tenantScope(current);
  const status = String(req.query.status || '').trim();
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();

  const params = [adminId];
  const conditions = ['ir.admin_id = ?'];
  if (status) {
    conditions.push('ir.status = ?');
    params.push(status);
  }
  if (from) {
    conditions.push('ir.inventory_date >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('ir.inventory_date <= ?');
    params.push(to);
  }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const rows = await queryAll(`
    SELECT ir.brand_model, ir.property_number, ir.remarks, ir.serial_number, ir.status, ir.processor,
      ir.ram, ir.hard_drive, ir.graphics_card, ir.network, ir.optical_drive, ir.display_device,
      ir.avr_ups, ir.printer, ir.keyboard_mouse, ir.operating_system, ir.installed_software, ir.inventory_date,
      assigned.username AS assigned_username,
      assigned.surname AS assigned_surname,
      assigned.firstname AS assigned_firstname,
      inventoried.username AS inventoried_username,
      inventoried.surname AS inventoried_surname,
      inventoried.firstname AS inventoried_firstname
    FROM inventory_records ir
    LEFT JOIN users assigned ON ir.assigned_user_id = assigned.user_id
    LEFT JOIN users inventoried ON ir.inventoried_by = inventoried.user_id
    ${where}
    ORDER BY ir.inventory_date DESC
  `, params);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="inventory-report.pdf"');

  const doc = new PDFDocument({ margin: 36 });
  doc.pipe(res);
  doc.fontSize(18).text('Inventory Report', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).fillColor('#4b5563').text(`Generated for workspace ${adminId}`);
  doc.moveDown(1);

  rows.forEach((row, index) => {
    const inventoriedBy = row.inventoried_firstname || row.inventoried_username || 'Unknown';
    const fields = [
      ['Computer', row.brand_model],
      ['Property Number / Remarks', [row.property_number, row.remarks].filter(Boolean).join(' / ')],
      ['Serial Number', row.serial_number],
      ['Status', row.status],
      ['Processor', row.processor],
      ['RAM', row.ram],
      ['Hard Drive', row.hard_drive],
      ['Graphics Card', row.graphics_card],
      ['Network', row.network],
      ['Optical Drive', row.optical_drive],
      ['Display', row.display_device],
      ['AVR/UPS', row.avr_ups],
      ['Printer', row.printer],
      ['Keyboard/Mouse', row.keyboard_mouse],
      ['Operating System', row.operating_system],
      ['Installed Software', row.installed_software],
      ['Date of Inventory', row.inventory_date],
      ['Inventoried by', inventoriedBy]
    ];

    doc.fontSize(11).fillColor('#111827').text(`${index + 1}. ${row.brand_model || 'N/A'}`);
    fields.forEach(([label, value]) => {
      doc.fontSize(8.5).fillColor('#111827').text(`${label}: `, { continued: true });
      doc.fillColor('#4b5563').text(value || 'N/A');
    });
    doc.moveDown(0.7);
  });

  if (!rows.length) {
    doc.fontSize(10).fillColor('#4b5563').text('No inventory records matched the selected filters.');
  }

  doc.end();
});

app.get('/api/reports/device-status', async (req, res) => {
  const current = await requireCurrentUser(req, res);
  if (!current) return;
  const adminId = tenantScope(current);
  const statuses = ['Active', 'Defective', 'Under Maintenance', 'Retired'];
  const counts = await Promise.all(
    statuses.map(async (status) => {
      const [row] = await pool.query('SELECT COUNT(*) AS total FROM inventory_records WHERE status = ? AND admin_id = ?', [status, adminId]);
      return { status, total: row[0].total };
    })
  );
  return res.json({ data: counts });
});

// USERS
app.get('/api/users', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current || current.role_name !== 'admin') return sendError(res, 403, 'Only administrators can access user accounts.');
  const rows = await getAllUsers(tenantScope(current));
  return res.json({ data: rows });
});

app.post('/api/users', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current || current.role_name !== 'admin') return sendError(res, 403, 'Only administrators can create accounts.');
  const fullName = normalizeString(req.body?.full_name || '');
  const username = normalizeString(req.body?.username || '');
  const email = normalizeString(req.body?.email || '').toLowerCase();
  const password = normalizeString(req.body?.password || '');
  const roleName = 'Staff';
  if (req.body?.role_name && req.body.role_name !== 'staff') return sendError(res, 400, 'Only Staff role is allowed for user accounts.');
  if (!fullName || !username) return sendError(res, 400, 'Full name and username are required');
  const existing = await querySingle('SELECT user_id FROM users WHERE username = ? OR email = ?', [username, email]);
  if (existing) return sendError(res, 409, 'Username or email already exists');
  const [surname, ...firstNameParts] = fullName.split(' ');
  const firstname = firstNameParts.join(' ') || surname;
  const hashedPassword = await hashPassword(password || 'password');
  const [result] = await pool.query('INSERT INTO users (admin_id, surname, firstname, username, email, password, role, created_by, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [tenantScope(current), surname, firstname, username, email || '', hashedPassword, roleName, current.id, 1]);
  const user = await querySingle(`SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE user_id = ? AND admin_id = ?`, [result.insertId, tenantScope(current)]);
  await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(current), current.id, `Created ${roleName} account ${username}`]);
  return res.json({ data: normalizeUser(user) });
});

app.put('/api/users/:id', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current || current.role_name !== 'admin') return sendError(res, 403, 'Only administrators can update accounts.');
  const user = await querySingle('SELECT * FROM users WHERE user_id = ?', [req.params.id]);
  if (!user) return sendError(res, 404, 'User not found');
  if (Number(user.admin_id) !== tenantScope(current)) return sendError(res, 403, 'You do not have permission to update this account.');
  await pool.query('UPDATE users SET email = ?, role = ?, is_active = ? WHERE user_id = ? AND admin_id = ?', [req.body.email || user.email, req.body.role_name || user.role, req.body.is_active !== undefined ? req.body.is_active : user.is_active, user.user_id, tenantScope(current)]);
  const updated = await querySingle(`SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE user_id = ? AND admin_id = ?`, [user.user_id, tenantScope(current)]);
  await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(current), current.id, `Updated user ${updated.username}`]);
  return res.json({ data: normalizeUser(updated) });
});

async function setUserActiveStatus(req, res, nextIsActive) {
  const current = await getCurrentUser(req);
  const action = nextIsActive ? 'activate' : 'deactivate';
  const actionTitle = nextIsActive ? 'Activate' : 'Deactivate';

  if (!current || current.role_name !== 'admin') {
    return sendError(res, 403, `Only administrators can ${action} accounts.`);
  }

  const user = await querySingle('SELECT * FROM users WHERE user_id = ?', [req.params.id]);
  if (!user) return sendError(res, 404, 'User not found');
  if (Number(user.admin_id) !== tenantScope(current)) {
    return sendError(res, 403, `You do not have permission to ${action} this account.`);
  }

  if (!nextIsActive) {
    const [adminCount] = await pool.query(
      'SELECT COUNT(*) AS total FROM users WHERE role = ? AND is_active = ? AND admin_id = ?',
      ['Admin', 1, tenantScope(current)]
    );
    if (String(user.role || '').toLowerCase() === 'admin' && Number(adminCount[0]?.total || 0) <= 1) {
      return sendError(res, 409, 'Cannot deactivate the last active administrator account.');
    }
  }

  await pool.query('UPDATE users SET is_active = ? WHERE user_id = ? AND admin_id = ?', [nextIsActive ? 1 : 0, user.user_id, tenantScope(current)]);
  const updated = await querySingle(`SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE user_id = ? AND admin_id = ?`, [user.user_id, tenantScope(current)]);
  await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(current), current.id, `${actionTitle}d user ${user.username}`]);

  return res.json({
    success: true,
    message: `Account ${nextIsActive ? 'activated' : 'deactivated'} successfully.`,
    data: normalizeUser(updated)
  });
}

app.patch('/api/users/:id/deactivate', async (req, res) => {
  return setUserActiveStatus(req, res, false);
});

app.patch('/api/users/:id/activate', async (req, res) => {
  return setUserActiveStatus(req, res, true);
});

app.patch('/api/users/:id/toggle-status', async (req, res) => {
  const user = await querySingle('SELECT is_active FROM users WHERE user_id = ?', [req.params.id]);
  if (!user) return sendError(res, 404, 'User not found');
  return setUserActiveStatus(req, res, Number(user.is_active) !== 1);
});

app.patch('/api/users/:id/status', async (req, res) => {
  const nextStatus = String(req.body?.status || '').toLowerCase();
  if (!['active', 'deactivated'].includes(nextStatus)) {
    return sendError(res, 400, 'Status must be Active or Deactivated.');
  }
  return setUserActiveStatus(req, res, nextStatus === 'active');
});

app.delete('/api/users/:id', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current || current.role_name !== 'admin') return sendError(res, 403, 'Only administrators can delete accounts.');
  const userId = Number(req.params.id);
  console.info('Backend DELETE request received', { method: req.method, url: req.originalUrl, params: req.params, currentUser: current.id });

  if (!Number.isInteger(userId) || userId <= 0) return sendError(res, 400, 'Invalid user ID.');

  const user = await querySingle('SELECT * FROM users WHERE user_id = ?', [userId]);
  console.debug('Selected user object for deletion', { user });
  if (!user) return sendError(res, 404, 'User not found');
  if (Number(user.admin_id) !== tenantScope(current)) return sendError(res, 403, 'You do not have permission to delete this account.');

  const [adminCount] = await pool.query('SELECT COUNT(*) AS total FROM users WHERE role = ? AND is_active = ? AND admin_id = ?', ['Admin', 1, tenantScope(current)]);
  if (String(user.role || '').toLowerCase() === 'admin' && Number(adminCount[0]?.total || 0) <= 1) {
    return sendError(res, 409, 'Cannot delete the last active administrator account.');
  }

  const [inventoryDeps] = await pool.query('SELECT COUNT(*) AS total FROM inventory_records WHERE inventoried_by = ? AND admin_id = ?', [user.user_id, tenantScope(current)]);
  console.debug('Inventory dependency check for user delete', { userId: user.user_id, assignedInventory: inventoryDeps[0]?.total || 0 });
  if (Number(inventoryDeps[0]?.total || 0) > 0) {
    console.warn('User delete blocked due to assigned inventory records', { userId: user.user_id, assignedInventory: inventoryDeps[0].total });
    return sendError(res, 409, 'Cannot delete this account while inventory is assigned to it. Reassign or remove inventory records first.');
  }

  try {
    const [deleteResult] = await pool.query('DELETE FROM users WHERE user_id = ? AND admin_id = ?', [user.user_id, tenantScope(current)]);
    console.info('SQL DELETE executed', { userId: user.user_id, affectedRows: deleteResult.affectedRows });

    if (Number(deleteResult.affectedRows) === 0) {
      return sendError(res, 404, 'User not found or already deleted.');
    }

    await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(current), current.id, `Deleted user ${user.username}`]);
    console.info('DELETE /api/users completed', { userId: user.user_id });
    return res.json({ message: 'Account deleted successfully.' });
  } catch (error) {
    console.error('User delete error:', error && error.stack ? error.stack : error);
    return sendError(res, 500, error?.message || 'Unable to delete user account.');
  }
});

app.patch('/api/users/:id/reset-password', async (req, res) => {
  const current = await getCurrentUser(req);
  if (!current || current.role_name !== 'admin') return sendError(res, 403, 'Only administrators can reset passwords.');
  const user = await querySingle('SELECT * FROM users WHERE user_id = ?', [req.params.id]);
  if (!user) return sendError(res, 404, 'User not found');
  if (Number(user.admin_id) !== tenantScope(current)) return sendError(res, 403, 'You do not have permission to reset this user\'s password.');
  const password = normalizeString(req.body?.password || 'password');
  const hashedPassword = await hashPassword(password);
  await pool.query('UPDATE users SET password = ? WHERE user_id = ? AND admin_id = ?', [hashedPassword, user.user_id, tenantScope(current)]);
  await pool.query('INSERT INTO activity_logs (admin_id, user_id, action) VALUES (?, ?, ?)', [tenantScope(current), current.id, `Reset password for ${user.username}`]);
  return res.json({ data: normalizeUser(user) });
});

app.use((req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

async function startServer() {
  try {
    await testConnection();
    await ensureTenantSchema();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Backend API listening on http://0.0.0.0:${PORT}`);
      console.log(`Connected to database: ${process.env.DB_NAME || 'inventory_system'}`);
      console.log('Multi-tenant workspace isolation is enabled.');
    });
  } catch (error) {
    console.error('Unable to start backend API:', error.message);
    console.error('Check backend/.env: DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, DB_PORT.');
    console.error('Verify MySQL is running and that the configured user has access.');
    process.exit(1);
  }
}

startServer();
