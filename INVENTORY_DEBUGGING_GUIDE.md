# Inventory Creation Flow Debugging Guide

## Complete Data Flow Trace

### 1. FRONTEND FORM SUBMISSION

**File:** `client/src/pages/Inventory.jsx`

**Form State (blank object):**
```javascript
const blank = {
  brand_model: '',           // Required - User fills this in modal
  property_number: '',       // Optional
  serial_number: '',         // Optional
  status: 'Active',          // Default value
  processor: '',             // Optional
  ram: '',                   // Optional
  hard_drive: '',            // Optional
  graphics_card: '',         // Optional
  network: '',               // Optional
  optical_drive: '',         // Optional
  display_device: '',        // Optional
  avr_ups: '',               // Optional
  printer: '',               // Optional
  keyboard_mouse: '',        // Optional
  operating_system: '',      // Optional
  installed_software: '',    // Optional
  inventory_date: new Date().toISOString().slice(0, 10),  // Format: YYYY-MM-DD
  remarks: ''                // Optional
};
```

**Form Submission Flow:**
1. User clicks "Add Inventory" button → `open()` called with `row=null` → form reset to `blank`
2. User fills in form fields (especially Brand/Model and Date of Inventory)
3. User clicks "Save Inventory" → `save()` function called
4. Form validation:
   - HTML5: `brand_model` and `inventory_date` are required (added)
   - If validation fails → form submission blocked by browser
5. If validation passes → payload created and API called

**Frontend Payload Sent:**
```javascript
const payload = {
  brand_model: "Dell Optiplex 7090",      // REQUIRED
  property_number: "PROP-001",            // Optional (can be empty string)
  serial_number: "ABC123456",             // Optional (can be empty string)
  status: "Active",                       // Default
  inventory_date: "2025-01-15",           // REQUIRED - Format: YYYY-MM-DD
  processor: "Intel i7",                  // Optional (can be empty string)
  ram: "16GB",                            // Optional (can be empty string)
  // ... other optional fields
  remarks: ""                             // Optional (can be empty string)
};
```

**Frontend Logging Added:**
```javascript
console.log('Inventory save payload:', payload);
console.log('Form state:', form);
console.error('Inventory save error:', err);
```

---

### 2. API REQUEST

**File:** `client/src/services/api.js`

**Request Details:**
- URL: `/api/inventory`
- Method: `POST`
- Headers: 
  - `Authorization: Bearer {jwt_token}`
  - `Content-Type: application/json`
- Body: JSON stringified payload

**Frontend Logging:**
```
console.debug('API request', { url: 'inventory', method: 'POST', body, headers })
console.debug('API full URL', 'http://localhost:4000/api/inventory')
```

---

### 3. BACKEND REQUEST HANDLER

**File:** `backend/server.js` - `POST /api/inventory`

**Step 1: Authentication**
```javascript
const current = await getCurrentUser(req);
if (!current) return sendError(res, 401, 'Unauthorized request.');
```
- Extracts JWT token from Authorization header
- Queries users table for current user
- Returns user object with id, admin_id, role_name, etc.

**Step 2: Extract Request Body**
```javascript
const { 
  brand_model, serial_number, property_number, status, inventory_date, 
  assigned_user_id, personnel_id, processor, ram, hard_drive, graphics_card, 
  network, optical_drive, display_device, avr_ups, printer, keyboard_mouse, 
  operating_system, installed_software, remarks 
} = req.body || {};
```

**Step 3: Validation**
```javascript
if (!brand_model || !inventory_date) 
  return sendError(res, 400, 'Brand/model and inventory date are required');
```
- Checks brand_model is not empty
- Checks inventory_date is not empty
- Returns 400 if either is missing

**Step 4: Handle assigned_user_id**
```javascript
const normalizedAssignedUserId = assigned_user_id ?? personnel_id ?? null;
if (normalizedAssignedUserId && !(await ensurePersonnelOwner(normalizedAssignedUserId, current))) {
  return sendError(res, 403, 'You do not have permission...');
}
```
- assigned_user_id can now be NULL (optional)
- Only validates ownership if provided

**Step 5: Database Insert**
```javascript
const [result] = await pool.query(
  `INSERT INTO inventory_records (
    admin_id, brand_model, serial_number, property_number, status, 
    inventory_date, assigned_user_id, inventoried_by, processor, 
    ram, hard_drive, graphics_card, network, optical_drive, 
    display_device, avr_ups, printer, keyboard_mouse, 
    operating_system, installed_software, remarks
   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [
    tenantScope(current),                    // admin_id
    brand_model,                             // brand_model
    serial_number || '',                     // serial_number
    property_number || '',                   // property_number
    status || 'Active',                      // status
    inventory_date,                          // inventory_date (DATE format)
    normalizedAssignedUserId ? Number(normalizedAssignedUserId) : null,  // assigned_user_id
    current.id,                              // inventoried_by (auto-set to current user)
    processor || '',                         // processor
    ram || '',                               // ram
    hard_drive || '',                        // hard_drive
    graphics_card || '',                     // graphics_card
    network || '',                           // network
    optical_drive || '',                     // optical_drive
    display_device || '',                    // display_device
    avr_ups || '',                           // avr_ups
    printer || '',                           // printer
    keyboard_mouse || '',                    // keyboard_mouse
    operating_system || '',                  // operating_system
    installed_software || '',                // installed_software
    remarks || ''                            // remarks
  ]
);
```

**Step 6: Error Handling**
```javascript
catch (error) {
  console.error('Inventory insert error:', error);
  const errorMessage = error?.message || 'Unable to create inventory record.';
  const sqlState = error?.sqlState || 'UNKNOWN';
  const code = error?.code || 'UNKNOWN';
  return sendError(res, 500, `Inventory creation failed: ${errorMessage} (${code} / ${sqlState})`);
}
```
- Catches all errors (validation, SQL, connection, etc.)
- Returns actual error message to frontend
- Frontend logging will show this error

---

### 4. DATABASE SCHEMA

**File:** `backend/schema.sql`

```sql
CREATE TABLE IF NOT EXISTS inventory_records (
  inventory_record_id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  assigned_user_id INT NULL,              -- NOW OPTIONAL (changed to NULL)
  brand_model VARCHAR(150) NOT NULL,      -- REQUIRED
  property_number VARCHAR(100),
  serial_number VARCHAR(100),
  status ENUM('Active', 'Defective', 'Under Maintenance', 'Replaced', 'Retired') NOT NULL DEFAULT 'Active',
  processor VARCHAR(100),
  ram VARCHAR(50),
  hard_drive VARCHAR(100),
  graphics_card VARCHAR(100),
  network VARCHAR(100),
  optical_drive VARCHAR(100),
  display_device VARCHAR(100),
  avr_ups VARCHAR(100),
  printer VARCHAR(100),
  keyboard_mouse VARCHAR(100),
  operating_system VARCHAR(100),
  installed_software TEXT,
  remarks TEXT,
  inventory_date DATE NOT NULL,           -- REQUIRED (DATE format: YYYY-MM-DD)
  inventoried_by INT NOT NULL,            -- REQUIRED (set by backend to current user ID)
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inventory_records_admin_id (admin_id),
  INDEX idx_inventory_records_admin_assigned (admin_id, assigned_user_id),
  CONSTRAINT fk_inventory_records_admin_id FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_inventory_records_assigned_user FOREIGN KEY (assigned_user_id) REFERENCES system_unit(id) ON DELETE RESTRICT
);
```

**Required Fields:**
- `admin_id` - Set by backend from `tenantScope(current)`
- `brand_model` - Must come from frontend form (VARCHAR 150)
- `inventory_date` - Must come from frontend form (DATE format YYYY-MM-DD)
- `inventoried_by` - Set by backend from `current.id` (cannot be NULL)

**Optional Fields:**
- `assigned_user_id` - Now NULL by default, only set if provided from frontend

---

## Common Issues & Solutions

### Issue 1: "brand_model and inventory date are required"
**Cause:** Form field not filled in or not sent with request
**Solution:** 
- Frontend: Check Brand/Model field is filled in
- Frontend: Check Date of Inventory field is filled in
- Frontend: Add HTML5 `required` attributes (DONE)

### Issue 2: "Inventory creation failed: ER_BAD_FIELD_ERROR"
**Cause:** Unknown column name in SQL statement
**Solution:** 
- Verify column names in schema match INSERT statement
- Check for typos in field names

### Issue 3: "Inventory creation failed: ER_NO_REFERENCED_ROW"
**Cause:** Foreign key constraint violated (assigned_user_id references system_unit that doesn't exist)
**Solution:**
- Leave assigned_user_id empty/null (don't assign to personnel)
- Or ensure personnel record exists in system_unit table

### Issue 4: "Inventory creation failed: Data truncated..."
**Cause:** Value too long for column
**Solution:**
- Check field lengths (e.g., brand_model is VARCHAR 150)

### Issue 5: "Inventory creation failed: Invalid DATE value"
**Cause:** inventory_date not in YYYY-MM-DD format
**Solution:**
- Frontend date input provides YYYY-MM-DD format automatically
- Backend receives correct format

---

## Debugging Steps

### Step 1: Check Frontend Console
Open browser Developer Tools (F12) → Console tab
Look for:
```
Inventory save payload: { brand_model: "...", inventory_date: "...", ... }
Form state: { ... }
API request { url: 'inventory', method: 'POST', ... }
API full URL: 'http://localhost:4000/api/inventory'
```

### Step 2: Check Network Tab
Look for POST request to `/api/inventory`:
- **Request Body:** Should contain all form fields as JSON
- **Response Status:** Should be 200 (success) or 4xx/5xx (error)
- **Response Body:** Should show error message or success data

### Step 3: Check Backend Console
Look for:
```
Inventory POST body { ... }
Inventory POST normalizedAssignedUserId null
Inventory insert start { brand_model: "...", inventory_date: "...", ... }
Inventory insert error: [actual error details]
```

### Step 4: Check Database
Connect to MySQL and verify:
```sql
-- Check users table has the current user
SELECT * FROM users WHERE user_id = [current_user_id];

-- Check system_unit table (for assigned_user_id if used)
SELECT * FROM system_unit LIMIT 5;

-- Check if migration 004 was applied
SHOW COLUMNS FROM inventory_records LIKE 'assigned_user_id';
-- Should show: assigned_user_id | int | YES
```

---

## Summary of Changes Made

1. **Frontend:**
   - Added `console.log` for form payload and state
   - Added `console.error` for error details
   - Added `required={true}` to brand_model and inventory_date fields
   - Updated Field component to support required attribute

2. **Backend:**
   - Changed error response from generic message to include actual error details
   - Error now shows: `Inventory creation failed: {message} ({code} / {sqlState})`
   - This allows frontend to display real error instead of generic message

3. **Database:**
   - Made assigned_user_id nullable via migration 004
   - Updated schema.sql to reflect the change

---

## Testing Checklist

- [ ] Open browser console (F12)
- [ ] Click "Add Inventory"
- [ ] Fill in Brand/Model: "Test Computer"
- [ ] Fill in Date of Inventory: (today's date)
- [ ] Click "Save Inventory"
- [ ] Check console for "Inventory save payload" log
- [ ] Check if error appears in frontend
- [ ] If error, read it carefully - it now includes actual error details
- [ ] Check network tab for response body
- [ ] Check backend console for detailed error log
- [ ] Run migration 004 if not already applied
- [ ] Verify assigned_user_id is nullable in database

