const TOKEN_KEY = 'token';
const DB_KEY = 'office-inventory-local-db';

const seed = {
  users: [],
  personnel: [],
  inventory: [],
  activityLogs: [],
  passwordResetCodes: []
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadDb() {
  const stored = localStorage.getItem(DB_KEY);
  if (stored) {
    const db = JSON.parse(stored);
    db.passwordResetCodes = db.passwordResetCodes || [];
    return db;
  }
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

function cleanupResetCodes(db) {
  db.passwordResetCodes = db.passwordResetCodes || [];
  const now = new Date().toISOString();
  db.passwordResetCodes = db.passwordResetCodes.filter((item) => !item.used && item.expires_at > now);
}

function generateResetCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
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

function currentPersonnelRecord(db) {
  const current = currentUser(db);
  if (!current || current.role_name !== 'personnel') return null;
  return db.personnel.find((item) => Number(item.user_id) === current.id) || null;
}

function listInventory(db, searchParams) {
  const current = currentUser(db);
  const search = (searchParams.get('search') || '').toLowerCase();
  const status = searchParams.get('status') || '';
  const page = Number(searchParams.get('page') || 1);
  const limit = Number(searchParams.get('limit') || 10);
  const rows = db.inventory
    .filter((row) => {
      if (current?.role_name === 'admin') {
        return Number(row.owner_id) === current.id;
      }
      if (current?.role_name === 'personnel') {
        const personnel = currentPersonnelRecord(db);
        return personnel ? Number(row.personnel_id) === personnel.id : false;
      }
      return false;
    })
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
  const current = currentUser(db);
  if (!current) {
    throw new Error('Unauthorized access to personnel records.');
  }

  if (current.role_name === 'personnel') {
    const personnel = currentPersonnelRecord(db);
    if (!personnel) return { data: [] };
    const row = {
      ...personnel,
      assigned_computers: db.inventory.filter((item) => Number(item.personnel_id) === personnel.id).length
    };
    return { data: [row] };
  }

  if (current.role_name !== 'admin') {
    throw new Error('Only administrators can access personnel records.');
  }

  const rows = db.personnel
    .filter((row) => Number(row.created_by) === current.id)
    .filter((row) => {
      if (!search) return true;
      return [row.surname, row.first_name, row.designation].some((value) => value.toLowerCase().includes(search));
    })
    .map((row) => ({
      ...row,
      assigned_computers: db.inventory.filter((item) => Number(item.personnel_id) === row.id && Number(item.owner_id) === current.id).length
    }));
  return { data: rows };
}

function reportInventory(db, searchParams) {
  const status = searchParams.get('status') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const current = currentUser(db);
  if (!current || current.role_name !== 'admin') {
    throw new Error('Only administrators can access reports.');
  }
  const data = db.inventory
    .filter((row) => Number(row.owner_id) === current.id)
    .map((row) => withPersonnel(db, row))
    .filter((row) => !status || row.status === status)
    .filter((row) => !from || row.inventory_date >= from)
    .filter((row) => !to || row.inventory_date <= to);
  return { data };
}

function deviceStatus(db) {
  const statuses = ['Active', 'Defective', 'Under Maintenance', 'Replaced', 'Retired'];
  const current = currentUser(db);
  return {
    data: statuses.map((status) => ({
      status,
      total: db.inventory.filter((row) => {
        if (current?.role_name === 'admin') {
          return Number(row.owner_id) === current.id && row.status === status;
        }
        if (current?.role_name === 'personnel') {
          const personnel = currentPersonnelRecord(db);
          return personnel ? Number(row.personnel_id) === personnel.id && row.status === status : false;
        }
        return false;
      }).length
    }))
  };
}

function dashboard(db) {
  const current = currentUser(db);
  if (current?.role_name === 'personnel') {
    const personnel = currentPersonnelRecord(db);
    const myInventory = personnel ? db.inventory.filter((item) => Number(item.personnel_id) === personnel.id) : [];
    const defectiveDevices = myInventory.filter((row) => row.status === 'Defective').length;
    const assignedComputers = myInventory.length;
    return {
      totals: {
        personnel: 1,
        computers: myInventory.length,
        active_devices: myInventory.filter((row) => row.status === 'Active').length,
        defective_devices: defectiveDevices,
        staff_accounts: 0,
        assigned_computers: assignedComputers,
        available_computers: 0
      },
      workspace_summary: {
        total_staff: 0,
        total_personnel: personnel ? 1 : 0,
        total_inventory: myInventory.length,
        total_assigned_computers: assignedComputers,
        total_available_computers: 0,
        total_defective_devices: defectiveDevices
      },
      recent_inventory: myInventory
        .map((row) => withPersonnel(db, row))
        .sort((a, b) => b.inventory_date.localeCompare(a.inventory_date))
        .slice(0, 5),
      activity_logs: db.activityLogs.filter((l) => Number(l.owner_id) === current.id).slice(-5).reverse()
    };
  }
  const myPersonnel = db.personnel.filter((p) => Number(p.created_by) === current?.id);
  const myInventory = db.inventory.filter((i) => Number(i.owner_id) === current?.id);
  const totalStaff = db.users.filter((u) => Number(u.created_by) === current?.id && u.role_name === 'staff').length;
  const totalPersonnel = myPersonnel.length;
  const totalInventory = myInventory.length;
  const assignedComputers = myInventory.filter((row) => row.personnel_id && String(row.personnel_id).trim() !== '').length;
  const availableComputers = myInventory.filter((row) => row.status === 'Active' && (!row.personnel_id || String(row.personnel_id).trim() === '')).length;
  const defectiveDevices = myInventory.filter((row) => row.status === 'Defective').length;

  return {
    totals: {
      personnel: totalPersonnel,
      computers: totalInventory,
      active_devices: myInventory.filter((row) => row.status === 'Active').length,
      defective_devices: defectiveDevices,
      staff_accounts: totalStaff,
      assigned_computers: assignedComputers,
      available_computers: availableComputers
    },
    workspace_summary: {
      total_staff: totalStaff,
      total_personnel: totalPersonnel,
      total_inventory: totalInventory,
      total_assigned_computers: assignedComputers,
      total_available_computers: availableComputers,
      total_defective_devices: defectiveDevices
    },
    recent_inventory: myInventory
      .map((row) => withPersonnel(db, row))
      .sort((a, b) => b.inventory_date.localeCompare(a.inventory_date))
      .slice(0, 5),
    activity_logs: db.activityLogs.filter((l) => Number(l.owner_id) === current?.id).slice(-5).reverse()
  };
}

function addLog(db, action) {
  const user = currentUser(db);
  db.activityLogs.push({
    id: nextId(db.activityLogs),
    owner_id: user?.id || null,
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

  if (pathname === '/auth/signup' && method === 'POST') {
    if (db.users.find((item) => item.username === body.username)) {
      throw new Error('Username already exists');
    }
    const newUser = {
      id: nextId(db.users),
      full_name: body.full_name,
      username: body.username,
      email: body.email,
      password: body.password,
      role_name: 'admin',
      status: 'active',
      created_by: null
    };
    db.users.push(newUser);
    addLog(db, `Admin account created: ${newUser.username}`);
    saveDb(db);
    return { token: `local-token-${newUser.id}`, user: sanitizeUser(newUser) };
  }

  if (pathname === '/auth/forgot-password' && method === 'POST') {
    if (!body.email) throw new Error('Email is required');
    const email = String(body.email).trim().toLowerCase();
    const user = db.users.find((item) => item.email?.toLowerCase() === email && item.status === 'active');
    if (!user) throw new Error('No active account found for that email address');
    cleanupResetCodes(db);
    const code = generateResetCode();
    db.passwordResetCodes.push({
      id: nextId(db.passwordResetCodes),
      user_id: user.id,
      email,
      code,
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      used: false,
      created_at: new Date().toISOString()
    });
    addLog(db, `Requested password reset for ${user.username}`);
    saveDb(db);
    console.info(`Password reset code for ${email}: ${code}`);
    return { message: 'Verification code sent to your email address.', debugCode: code };
  }

  if (pathname === '/auth/reset-password' && method === 'POST') {
    if (!body.email || !body.code || !body.password) {
      throw new Error('Email, code, and new password are required');
    }
    const email = String(body.email).trim().toLowerCase();
    const user = db.users.find((item) => item.email?.toLowerCase() === email && item.status === 'active');
    if (!user) throw new Error('No active account found for that email address');
    cleanupResetCodes(db);
    const resetToken = db.passwordResetCodes.find((item) => item.email === email && item.code === body.code && !item.used);
    if (!resetToken) throw new Error('Invalid or expired verification code');
    user.password = body.password;
    resetToken.used = true;
    addLog(db, `Changed password for ${user.username}`);
    saveDb(db);
    return { message: 'Your password has been updated.' };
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

  if (pathname === '/users' && method === 'GET') {
    const current = currentUser(db);
    if (!current || current.role_name !== 'admin') {
      throw new Error('Only administrators can access user accounts.');
    }
    // Return only this admin and users created by this admin
    const rows = db.users.filter((u) => Number(u.created_by) === current.id || u.id === current.id).map(sanitizeUser);
    return { data: rows };
  }
  if (pathname === '/users' && method === 'POST') {
    const current = currentUser(db);
    if (!current || current.role_name !== 'admin') {
      throw new Error('Only administrators can create accounts.');
    }
    if (db.users.find((item) => item.username === body.username)) {
      throw new Error('Username already exists');
    }
    const roleName = body.role_name === 'personnel' ? 'personnel' : 'staff';
    const user = {
      ...body,
      id: nextId(db.users),
      password: body.password || 'password',
      role_name: roleName,
      status: 'active',
      created_by: current.id
    };
    db.users.push(user);
    addLog(db, `Created ${roleName} account ${user.username}`);
    saveDb(db);
    return { data: sanitizeUser(user) };
  }

  const userMatch = pathname.match(/^\/users\/(\d+)$/);
  if (userMatch && method === 'PUT') {
    const current = currentUser(db);
    if (!current || current.role_name !== 'admin') {
      throw new Error('Only administrators can update accounts.');
    }
    const user = db.users.find((item) => item.id === Number(userMatch[1]));
    if (!user) throw new Error('User not found');
    // Only allow updating users this admin created (or their own account)
    if (user.created_by && Number(user.created_by) !== current.id && user.id !== current.id) {
      throw new Error('You do not have permission to update this account.');
    }
    Object.assign(user, body);
    addLog(db, `Updated staff account ${user.username}`);
    saveDb(db);
    return { data: sanitizeUser(user) };
  }
  if (userMatch && method === 'DELETE') {
    const current = currentUser(db);
    if (!current || current.role_name !== 'admin') {
      throw new Error('Only administrators can deactivate accounts.');
    }
    const user = db.users.find((item) => item.id === Number(userMatch[1]));
    if (!user) throw new Error('User not found');
    if (user.created_by && Number(user.created_by) !== current.id && user.id !== current.id) {
      throw new Error('You do not have permission to deactivate this account.');
    }
    user.status = 'inactive';
    addLog(db, `Deactivated staff account ${user.username}`);
    saveDb(db);
    return { data: sanitizeUser(user) };
  }

  const resetMatch = pathname.match(/^\/users\/(\d+)\/reset-password$/);
  if (resetMatch && method === 'PATCH') {
    const current = currentUser(db);
    if (!current || current.role_name !== 'admin') {
      throw new Error('Only administrators can reset passwords.');
    }
    const user = db.users.find((item) => item.id === Number(resetMatch[1]));
    if (!user) throw new Error('User not found');
    if (user.created_by && Number(user.created_by) !== current.id && user.id !== current.id) {
      throw new Error('You do not have permission to reset this user\'s password.');
    }
    user.password = body.password;
    addLog(db, `Reset password for ${user.username}`);
    saveDb(db);
    return { data: sanitizeUser(user) };
  }

  if (pathname === '/personnel' && method === 'POST') {
    const current = currentUser(db);
    if (!current || current.role_name !== 'admin') throw new Error('Only administrators can add personnel.');
    const person = { ...body, id: nextId(db.personnel), created_by: current.id };
    db.personnel.push(person);
    addLog(db, `Added personnel ${person.surname}, ${person.first_name}`);
    saveDb(db);
    return { data: person };
  }

  const personnelMatch = pathname.match(/^\/personnel\/(\d+)$/);
  if (personnelMatch && method === 'PUT') {
    const current = currentUser(db);
    if (!current || current.role_name !== 'admin') throw new Error('Only administrators can update personnel.');
    const person = db.personnel.find((item) => item.id === Number(personnelMatch[1]));
    if (!person) throw new Error('Personnel not found');
    if (Number(person.created_by) !== current.id) throw new Error('You do not have permission to update this personnel.');
    Object.assign(person, body);
    addLog(db, `Updated personnel ${person.surname}, ${person.first_name}`);
    saveDb(db);
    return { data: person };
  }

  if (pathname === '/inventory' && method === 'POST') {
    const current = currentUser(db);
    if (!current) {
      throw new Error('Unauthorized request.');
    }
    const ownerId = current.role_name === 'admin' ? current.id : current.created_by;
    if (!ownerId) {
      throw new Error('Unable to determine workspace owner.');
    }
    if (current.role_name === 'personnel') {
      const personnel = currentPersonnelRecord(db);
      if (!personnel) throw new Error('Personnel record not found.');
      if (Number(body.personnel_id) !== personnel.id) {
        throw new Error('Personnel users may only assign inventory to themselves.');
      }
    }
    const row = {
      ...body,
      inventory_record_id: nextId(db.inventory, 'inventory_record_id'),
      inventoried_by: current.full_name,
      owner_id: ownerId
    };
    db.inventory.push(row);
    addLog(db, `Added inventory record ${row.brand_model}`);
    saveDb(db);
    return { data: row };
  }

  const inventoryMatch = pathname.match(/^\/inventory\/(\d+)$/);
  if (inventoryMatch && method === 'PUT') {
    const current = currentUser(db);
    if (!current) {
      throw new Error('Unauthorized request.');
    }
    const row = db.inventory.find((item) => item.inventory_record_id === Number(inventoryMatch[1]));
    if (!row) throw new Error('Inventory record not found');
    if (current.role_name === 'admin') {
      if (Number(row.owner_id) !== current.id) throw new Error('You do not have permission to update this inventory record.');
    } else if (current.role_name === 'personnel') {
      const personnel = currentPersonnelRecord(db);
      if (!personnel || Number(row.personnel_id) !== personnel.id || Number(row.owner_id) !== Number(current.created_by)) {
        throw new Error('You do not have permission to update this inventory record.');
      }
      if (Number(body.personnel_id) !== personnel.id) {
        throw new Error('Personnel users may only assign inventory to themselves.');
      }
    } else {
      throw new Error('Only administrators and personnel may manage inventory records.');
    }
    Object.assign(row, { ...body, inventory_record_id: row.inventory_record_id, owner_id: row.owner_id });
    addLog(db, `Updated inventory record ${row.brand_model}`);
    saveDb(db);
    return { data: row };
  }
  if (inventoryMatch && method === 'DELETE') {
    const current = currentUser(db);
    if (!current) {
      throw new Error('Unauthorized request.');
    }
    const index = db.inventory.findIndex((item) => item.inventory_record_id === Number(inventoryMatch[1]));
    if (index === -1) throw new Error('Inventory record not found');
    const row = db.inventory[index];
    if (current.role_name === 'admin') {
      if (Number(row.owner_id) !== current.id) throw new Error('You do not have permission to delete this inventory record.');
    } else if (current.role_name === 'personnel') {
      const personnel = currentPersonnelRecord(db);
      if (!personnel || Number(row.personnel_id) !== personnel.id || Number(row.owner_id) !== Number(current.created_by)) {
        throw new Error('You do not have permission to delete this inventory record.');
      }
    } else {
      throw new Error('Only administrators and personnel may manage inventory records.');
    }
    const [deleted] = db.inventory.splice(index, 1);
    addLog(db, `Deleted inventory record ${row.brand_model}`);
    saveDb(db);
    return { data: deleted };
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
