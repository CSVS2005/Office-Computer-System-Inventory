import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Table from '../components/Table.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../state/AuthContext.jsx';

const blank = { surname: '', first_name: '', designation: '' };

export default function Personnel() {
  const { isAdmin } = useAuth();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);

  function load() {
    api(`/personnel?search=${encodeURIComponent(search)}`).then((data) => setRows(data.data));
  }

  useEffect(() => {
    load();
  }, []);

  function open(row = null) {
    setEditing(row);
    setModalOpen(true);
    setForm(row ? { surname: row.surname, first_name: row.first_name, designation: row.designation } : blank);
  }

  async function save(event) {
    event.preventDefault();
    await api(editing ? `/personnel/${editing.id}` : '/personnel', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(form)
    });
    setModalOpen(false);
    setEditing(null);
    setForm(blank);
    load();
  }

  return (
    <>
      <PageHeader
        title="Manage Personnel"
        description="Create and maintain personnel records for computer assignments."
        actions={isAdmin ? <button className="btn-primary" onClick={() => open()}><Plus size={16} /> Add Personnel</button> : null}
      />
      <div className="mb-4 flex gap-2">
        <input placeholder="Search personnel..." value={search} onChange={(event) => setSearch(event.target.value)} />
        <button className="btn-secondary" onClick={load}><Search size={16} /> Search</button>
      </div>
      <Table
        rows={rows}
        columns={[
          { key: 'name', label: 'Name', render: (row) => `${row.surname}, ${row.first_name}` },
          { key: 'designation', label: 'Designation' },
          { key: 'assigned_computers', label: 'Computers' },
          { key: 'actions', label: 'Actions', render: (row) => (
              isAdmin ? <button className="btn-secondary" onClick={() => open(row)}>Edit</button> : <span className="text-slate-500">Admin only</span>
            ) }
        ]}
      />
      {modalOpen && (
        <Modal title={editing?.id ? 'Edit Personnel' : 'Add Personnel'} onClose={() => setModalOpen(false)} width="max-w-xl">
          <form className="grid gap-4" onSubmit={save}>
            <div><label>Surname</label><input value={form.surname} onChange={(e) => setForm({ ...form, surname: e.target.value })} required /></div>
            <div><label>First Name</label><input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required /></div>
            <div><label>Designation</label><input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} required /></div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn-primary">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
