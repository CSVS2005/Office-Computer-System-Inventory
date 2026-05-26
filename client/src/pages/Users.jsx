import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Table from '../components/Table.jsx';
import { api } from '../lib/api.js';

const blank = { full_name: '', username: '', email: '', password: '', role_name: 'staff', status: 'active' };

export default function Users() {
  const [rows, setRows] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);

  function load() {
    api('/users').then((data) => setRows(data.data));
  }

  useEffect(() => {
    load();
  }, []);

  function open(row = null) {
    setEditing(row);
    setModalOpen(true);
    setForm(row ? { ...blank, ...row, password: '' } : blank);
  }

  async function save(event) {
    event.preventDefault();
    const payload = { ...form, email: form.email || null };
    if (editing) delete payload.password;
    await api(editing ? `/users/${editing.id}` : '/users', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    setModalOpen(false);
    load();
  }

  async function reset(row) {
    const password = prompt(`New password for ${row.username}`);
    if (!password) return;
    await api(`/users/${row.id}/reset-password`, { method: 'PATCH', body: JSON.stringify({ password }) });
    load();
  }

  async function deactivate(row) {
    if (!confirm(`Deactivate ${row.username}?`)) return;
    await api(`/users/${row.id}`, { method: 'DELETE' });
    load();
  }

  return (
    <>
      <PageHeader
        title="Manage Staff Accounts"
        description="Only administrators can create accounts. Staff members cannot register themselves."
        actions={<button className="btn-primary" onClick={() => open()}><Plus size={16} /> Create Account</button>}
      />
      <Table
        rows={rows}
        columns={[
          { key: 'full_name', label: 'Full Name' },
          { key: 'username', label: 'Username' },
          { key: 'email', label: 'Email' },
          { key: 'role_name', label: 'Role' },
          { key: 'status', label: 'Status' },
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <div className="flex flex-wrap gap-2">
                <button className="btn-secondary" onClick={() => open(row)}>Edit</button>
                <button className="btn-secondary" onClick={() => reset(row)}>Reset</button>
                <button className="btn-danger" onClick={() => deactivate(row)}>Deactivate</button>
              </div>
            )
          }
        ]}
      />

      {modalOpen && (
        <Modal title={editing ? 'Edit Account' : 'Create Staff Account'} onClose={() => setModalOpen(false)} width="max-w-xl">
          <form className="grid gap-4" onSubmit={save}>
            <div><label>Full Name</label><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></div>
            <div><label>Username</label><input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></div>
            <div><label>Email</label><input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            {!editing && <div><label>Temporary Password</label><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label>Role</label><select value={form.role_name} onChange={(e) => setForm({ ...form, role_name: e.target.value })}><option value="staff">Staff</option><option value="admin">Admin</option></select></div>
              <div><label>Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn-primary">Save Account</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
