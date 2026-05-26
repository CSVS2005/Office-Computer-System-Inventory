const TOKEN_KEY = 'token';
const DB_KEY = 'office-inventory-local-db';

const seed = {
  users: [
    { id: 1, full_name: 'System Administrator', username: 'admin', email: 'admin@example.com', password: 'password', role_name: 'admin', status: 'active' },
    { id: 2, full_name: 'Inventory Staff', username: 'staff', email: 'staff@example.com', password: 'password', role_name: 'staff', status: 'active' }
  ],
  personnel: [
    { id: 1, surname: 'Dela Cruz', first_name: 'Maria', designation: 'Administrative Officer' },
    { id: 2, surname: 'Santos', first_name: 'Jose', designation: 'IT Support Specialist' },
    { id: 3, surname: 'Reyes', first_name: 'Ana', designation: 'Accounting Assistant' }
  ],
  inventory: [
    {
      inventory_record_id: 1,
      personnel_id: 1,
      surname: 'Dela Cruz',
      first_name: 'Maria',
      designation: 'Administrative Officer',
      brand_model: 'Dell OptiPlex 7090',
      property_number: 'PROP-2026-001',
      serial_number: 'DL7090-001',
      status: 'Active',
      processor: 'Intel Core i5-10500',
      ram: '16GB DDR4',
      hard_drive: '512GB SSD',
      graphics_card: 'Intel UHD Graphics 630',
      network: 'Gigabit Ethernet / Wi-Fi',
      optical_drive: 'None',
      display_device: 'Dell 24-inch LED Monitor',
      avr_ups: 'APC 650VA UPS',
      printer: 'HP LaserJet Pro M404',
      keyboard_mouse: 'Dell USB Keyboard/Mouse',
      operating_system: 'Windows 11 Pro',
      installed_software: 'Microsoft Office 2021, Google Chrome, Adobe Acrobat Reader',
      inventory_date: '2026-05-20',
      remarks: 'Working condition.',
      inventoried_by: 'System Administrator'
    },
    {
      inventory_record_id: 2,
      personnel_id: 2,
      surname: 'Santos',
      first_name: 'Jose',
      designation: 'IT Support Specialist',
      brand_model: 'Lenovo ThinkCentre M70q',
      property_number: 'PROP-2026-002',
      serial_number: 'LNV-M70Q-002',
      status: 'Under Maintenance',
      processor: 'Intel Core i5-10400T',
      ram: '8GB DDR4',
      hard_drive: '256GB SSD',
      graphics_card: 'Intel UHD Graphics 630',
      network: 'Gigabit Ethernet',
      optical_drive: 'None',
      display_device: 'Lenovo 22-inch Monitor',
      avr_ups: 'Secure AVR 500W',
      printer: '',
      keyboard_mouse: 'Lenovo Wireless Keyboard/Mouse',
      operating_system: 'Windows 10 Pro',
      installed_software: 'Microsoft Office 2019, AnyDesk, Google Chrome',
      inventory_date: '2026-05-21',
      remarks: 'Scheduled for SSD replacement.',
      inventoried_by: 'Inventory Staff'
    },
    {
      inventory_record_id: 3,
      personnel_id: 3,
      surname: 'Reyes',
      first_name: 'Ana',
      designation: 'Accounting Assistant',
      brand_model: 'HP ProDesk 400 G7',
      property_number: 'PROP-2026-003',
      serial_number: 'HP400G7-003',
      status: 'Defective',
      processor: 'Intel Core i3-10100',
      ram: '8GB DDR4',
      hard_drive: '1TB HDD',
      graphics_card: 'Intel UHD Graphics 630',
      network: 'Gigabit Ethernet',
      optical_drive: 'DVD-RW',
      display_device: 'HP 21.5-inch Monitor',
      avr_ups: 'APC 500VA UPS',
      printer: 'Canon Pixma G3010',
      keyboard_mouse: 'HP USB Keyboard/Mouse',
      operating_system: 'Windows 10 Pro',
      installed_software: 'Microsoft Office 2016, Mozilla Firefox',
      inventory_date: '2026-05-22',
      remarks: 'Fails to boot. For diagnosis.',
      inventoried_by: 'Inventory Staff'
    }
  ],
  activityLogs: [
    { id: 1, full_name: 'System Administrator', action: 'Loaded frontend-only sample data', created_at: '2026-05-20T08:00:00' },
    { id: 2, full_name: 'System Administrator', action: 'Created staff account staff', created_at: '2026-05-21T09:30:00' },
    { id: 3, full_name: 'Inventory Staff', action: 'Created sample inventory records', created_at: '2026-05-22T11:15:00' }
  ]
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadDb() {
  const stored = localStorage.getItem(DB_KEY);
  if (stored) return JSON.parse(stored);
  const db = clone(seed);
  saveDb(db);
  return db;
}

function saveDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function currentUser(db) {
  const token = getToken();
  if (!token) return null;
  const id = Number(token.replace('local-token-', ''));
  const user = db.users.find((item) => item.id === id && item.status === 'active');
  return user ? sanitizeUser(user) : null;
}

function sanitizeUser(user) {
  const { password, ...safeUser } = user;
  return safeUser;
}

function nextId(rows, key = 'id') {
  return rows.reduce((max, row) => Math.max(max, Number(row[key]) || 0), 0) + 1;
}

function parseBody(options) {
  if (!options.body) return {};
  return typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
}

function parsePath(path) {
  const url = new URL(path, 'http://local.app');
  return { pathname: url.pathname, searchParams: url.searchParams };
}

function withPersonnel(db, row) {
  const person = db.personnel.find((item) => item.id === Number(row.personnel_id)) || {};
  return {
    ...row,
    surname: person.surname || row.surname || '',
    first_name: person.first_name || row.first_name || '',
    designation: person.designation || row.designation || ''
  };
}

function listInventory(db, searchParams) {
  const search = (searchParams.get('search') || '').toLowerCase();
  const status = searchParams.get('status') || '';
  const page = Number(searchParams.get('page') || 1);
  const limit = Number(searchParams.get('limit') || 10);
  const rows = db.inventory
    .map((row) => withPersonnel(db, row))
    .filter((row) => !status || row.status === status)
    .filter((row) => {
      if (!search) return true;
      return [row.surname, row.first_name, row.brand_model, row.serial_number, row.property_number]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search));
    });
  const start = (page - 1) * limit;
  return {
    data: rows.slice(start, start + limit),
    meta: { page, limit, total: rows.length }
  };
}

function listPersonnel(db, searchParams) {
  const search = (searchParams.get('search') || '').toLowerCase();
  const rows = db.personnel
    .filter((row) => {
      if (!search) return true;
      return [row.surname, row.first_name, row.designation].some((value) => value.toLowerCase().includes(search));
    })
    .map((row) => ({
      ...row,
      assigned_computers: db.inventory.filter((item) => Number(item.personnel_id) === row.id).length
    }));
  return { data: rows };
}

function reportInventory(db, searchParams) {
  const status = searchParams.get('status') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const data = db.inventory
    .map((row) => withPersonnel(db, row))
    .filter((row) => !status || row.status === status)
    .filter((row) => !from || row.inventory_date >= from)
    .filter((row) => !to || row.inventory_date <= to);
  return { data };
}

function deviceStatus(db) {
  const statuses = ['Active', 'Defective', 'Under Maintenance', 'Replaced', 'Retired'];
  return {
    data: statuses.map((status) => ({
      status,
      total: db.inventory.filter((row) => row.status === status).length
    }))
  };
}

function dashboard(db) {
  return {
    totals: {
      personnel: db.personnel.length,
      computers: db.inventory.length,
      active_devices: db.inventory.filter((row) => row.status === 'Active').length,
      defective_devices: db.inventory.filter((row) => row.status === 'Defective').length
    },
    recent_inventory: db.inventory
      .map((row) => withPersonnel(db, row))
      .sort((a, b) => b.inventory_date.localeCompare(a.inventory_date))
      .slice(0, 5),
    activity_logs: db.activityLogs.slice(-5).reverse()
  };
}

function addLog(db, action) {
  const user = currentUser(db);
  db.activityLogs.push({
    id: nextId(db.activityLogs),
    full_name: user?.full_name || 'Local User',
    action,
    created_at: new Date().toISOString()
  });
}

function textBlob(content, type = 'text/plain') {
  return new Blob([content], { type });
}

function csvReport(db, searchParams) {
  const rows = reportInventory(db, searchParams).data;
  const header = ['Personnel', 'Designation', 'Computer', 'Property No.', 'Status', 'Date', 'Inventoried By'];
  const lines = rows.map((row) => [
    `${row.surname}, ${row.first_name}`,
    row.designation,
    row.brand_model,
    row.property_number,
    row.status,
    row.inventory_date,
    row.inventoried_by
  ].map((value) => `"${String(value || '').replaceAll('"', '""')}"`).join(','));
  return textBlob([header.join(','), ...lines].join('\n'), 'text/csv');
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api(path, options = {}) {
  const db = loadDb();
  const method = options.method || 'GET';
  const body = parseBody(options);
  const { pathname, searchParams } = parsePath(path);

  if (pathname === '/auth/login' && method === 'POST') {
    const user = db.users.find((item) => item.username === body.username && item.password === body.password && item.status === 'active');
    if (!user) throw new Error('Invalid username or password');
    return { token: `local-token-${user.id}`, user: sanitizeUser(user) };
  }

  if (pathname === '/auth/me') {
    const user = currentUser(db);
    if (!user) throw new Error('Session expired');
    return { user };
  }

  if (pathname === '/dashboard') return dashboard(db);
  if (pathname === '/personnel' && method === 'GET') return listPersonnel(db, searchParams);
  if (pathname === '/inventory' && method === 'GET') return listInventory(db, searchParams);
  if (pathname === '/reports/inventory' && method === 'GET') return reportInventory(db, searchParams);
  if (pathname === '/reports/device-status' && method === 'GET') return deviceStatus(db);

  if (pathname === '/users' && method === 'GET') return { data: db.users.map(sanitizeUser) };
  if (pathname === '/users' && method === 'POST') {
    const user = { ...body, id: nextId(db.users), password: body.password || 'password' };
    db.users.push(user);
    addLog(db, `Created staff account ${user.username}`);
    saveDb(db);
    return { data: sanitizeUser(user) };
  }

  const userMatch = pathname.match(/^\/users\/(\d+)$/);
  if (userMatch && method === 'PUT') {
    const user = db.users.find((item) => item.id === Number(userMatch[1]));
    Object.assign(user, body);
    addLog(db, `Updated staff account ${user.username}`);
    saveDb(db);
    return { data: sanitizeUser(user) };
  }
  if (userMatch && method === 'DELETE') {
    const user = db.users.find((item) => item.id === Number(userMatch[1]));
    user.status = 'inactive';
    addLog(db, `Deactivated staff account ${user.username}`);
    saveDb(db);
    return { data: sanitizeUser(user) };
  }

  const resetMatch = pathname.match(/^\/users\/(\d+)\/reset-password$/);
  if (resetMatch && method === 'PATCH') {
    const user = db.users.find((item) => item.id === Number(resetMatch[1]));
    user.password = body.password;
    addLog(db, `Reset password for ${user.username}`);
    saveDb(db);
    return { data: sanitizeUser(user) };
  }

  if (pathname === '/personnel' && method === 'POST') {
    const person = { ...body, id: nextId(db.personnel) };
    db.personnel.push(person);
    addLog(db, `Added personnel ${person.surname}, ${person.first_name}`);
    saveDb(db);
    return { data: person };
  }

  const personnelMatch = pathname.match(/^\/personnel\/(\d+)$/);
  if (personnelMatch && method === 'PUT') {
    const person = db.personnel.find((item) => item.id === Number(personnelMatch[1]));
    Object.assign(person, body);
    addLog(db, `Updated personnel ${person.surname}, ${person.first_name}`);
    saveDb(db);
    return { data: person };
  }

  if (pathname === '/inventory' && method === 'POST') {
    const row = { ...body, inventory_record_id: nextId(db.inventory, 'inventory_record_id'), inventoried_by: currentUser(db)?.full_name || 'Local User' };
    db.inventory.push(withPersonnel(db, row));
    addLog(db, `Added inventory record ${row.brand_model}`);
    saveDb(db);
    return { data: row };
  }

  const inventoryMatch = pathname.match(/^\/inventory\/(\d+)$/);
  if (inventoryMatch && method === 'PUT') {
    const row = db.inventory.find((item) => item.inventory_record_id === Number(inventoryMatch[1]));
    Object.assign(row, withPersonnel(db, body), { inventory_record_id: row.inventory_record_id });
    addLog(db, `Updated inventory record ${row.brand_model}`);
    saveDb(db);
    return { data: row };
  }
  if (inventoryMatch && method === 'DELETE') {
    const index = db.inventory.findIndex((item) => item.inventory_record_id === Number(inventoryMatch[1]));
    const [row] = db.inventory.splice(index, 1);
    addLog(db, `Deleted inventory record ${row.brand_model}`);
    saveDb(db);
    return { data: row };
  }

  throw new Error(`Local endpoint not found: ${method} ${pathname}`);
}

export async function downloadReport(path, filename) {
  const db = loadDb();
  const { pathname, searchParams } = parsePath(path);
  const blob = pathname.includes('/excel') ? csvReport(db, searchParams) : textBlob('Use the Print button to save this report as PDF.', 'application/pdf');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = pathname.includes('/excel') ? filename.replace(/\.xlsx$/i, '.csv') : filename;
  link.click();
  URL.revokeObjectURL(url);
}
