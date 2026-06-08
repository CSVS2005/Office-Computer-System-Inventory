import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Table from '../components/Table.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../state/AuthContext.jsx';

const statuses = ['Active', 'Defective', 'Under Maintenance', 'Replaced', 'Retired'];
const blank = {
  personnel_id: '',
  brand_model: '',
  property_number: '',
  serial_number: '',
  status: 'Active',
  processor: '',
  ram: '',
  hard_drive: '',
  graphics_card: '',
  network: '',
  optical_drive: '',
  display_device: '',
  avr_ups: '',
  printer: '',
  keyboard_mouse: '',
  operating_system: '',
  installed_software: '',
  inventory_date: new Date().toISOString().slice(0, 10),
  remarks: ''
};

function Field({ label, name, form, setForm, type = 'text' }) {
  return (
    <div>
      <label>{label}</label>
      <input type={type} value={form[name] || ''} onChange={(event) => setForm({ ...form, [name]: event.target.value })} />
    </div>
  );
}

export default function Inventory() {
  const { isAdmin, isPersonnel } = useAuth();
  const [rows, setRows] = useState([]);
  const [personnel, setPersonnel] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0 });
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);

  function load(page = meta.page) {
    const params = new URLSearchParams({ page, limit: meta.limit, search: filters.search, status: filters.status });
    api(`/inventory?${params}`).then((data) => {
      setRows(data.data);
      setMeta(data.meta);
    });
  }

  useEffect(() => {
    load(1);
    api('/personnel').then((data) => setPersonnel(data.data));
  }, []);

  function open(row = null) {
    setEditing(row);
    setModalOpen(true);
    setForm(row ? { ...blank, ...row, id: row.inventory_record_id } : blank);
  }

  async function save(event) {
    event.preventDefault();
    const payload = { ...form, personnel_id: Number(form.personnel_id) };
    await api(editing ? `/inventory/${editing.inventory_record_id}` : '/inventory', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    setModalOpen(false);
    load();
  }

  async function remove(row) {
    if (!confirm(`Delete inventory record for ${row.brand_model}?`)) return;
    await api(`/inventory/${row.inventory_record_id}`, { method: 'DELETE' });
    load();
  }

  const totalPages = Math.max(Math.ceil(meta.total / meta.limit), 1);

  return (
    <>
      <PageHeader
        title="Inventory Records"
        description="Inventory records can be viewed by all users. Administrators manage all records. Personnel can manage their own assigned inventory."
        actions={isAdmin || isPersonnel ? <button className="btn-primary" onClick={() => open()}><Plus size={16} /> Add Inventory</button> : null}
      />

      <div className="mb-4 grid gap-2 md:grid-cols-[1fr_220px_auto]">
        <input placeholder="Search personnel, model, serial, property number..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All statuses</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
        <button className="btn-secondary" onClick={() => load(1)}><Search size={16} /> Filter</button>
      </div>

      <Table
        rows={rows}
        columns={[
          { key: 'surname', label: 'Surname' },
          { key: 'first_name', label: 'First Name' },
          { key: 'designation', label: 'Designation' },
          { key: 'brand_model', label: 'Brand/Model' },
          {
            key: 'property_number',
            label: 'Property Number / Remarks',
            render: (row) => (
              <div className="max-w-xs whitespace-normal">
                {row.property_number}
                {row.remarks ? <div className="mt-1 text-xs text-slate-500">{row.remarks}</div> : null}
              </div>
            )
          },
          { key: 'serial_number', label: 'Serial Number' },
          { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
          { key: 'processor', label: 'Processor' },
          { key: 'ram', label: 'RAM' },
          { key: 'hard_drive', label: 'Hard Drive' },
          { key: 'graphics_card', label: 'Graphics Card' },
          { key: 'network', label: 'Network' },
          { key: 'optical_drive', label: 'Optical Drive' },
          { key: 'display_device', label: 'Display' },
          { key: 'avr_ups', label: 'AVR/UPS' },
          { key: 'printer', label: 'Printer' },
          { key: 'keyboard_mouse', label: 'Keyboard/Mouse' },
          { key: 'operating_system', label: 'Operating System' },
          {
            key: 'installed_software',
            label: 'Installed Software',
            render: (row) => <div className="max-w-xs whitespace-normal">{row.installed_software}</div>
          },
          { key: 'inventory_date', label: 'Date of Inventory' },
          { key: 'inventoried_by', label: 'Inventoried by' },
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <div className="flex gap-2">
                {isAdmin || isPersonnel ? (
                  <>
                    <button className="btn-secondary" onClick={() => open(row)}>Edit</button>
                    <button className="btn-danger" onClick={() => remove(row)}>Delete</button>
                  </>
                ) : (
                  <span className="text-slate-500">Admin only</span>
                )}
              </div>
            )
          }
        ]}
      />

      <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
        <span>Page {meta.page} of {totalPages}</span>
        <div className="flex gap-2">
          <button className="btn-secondary" disabled={meta.page <= 1} onClick={() => load(meta.page - 1)}>Previous</button>
          <button className="btn-secondary" disabled={meta.page >= totalPages} onClick={() => load(meta.page + 1)}>Next</button>
        </div>
      </div>

      {modalOpen && (
        <Modal title={editing ? 'Update Inventory' : 'Create Inventory'} onClose={() => setModalOpen(false)}>
          <form onSubmit={save} className="space-y-5">
            <section className="grid gap-4 md:grid-cols-3">
              <div><label>Personnel</label><select value={form.personnel_id} onChange={(e) => setForm({ ...form, personnel_id: e.target.value })} required><option value="">Select personnel</option>{personnel.map((p) => <option key={p.id} value={p.id}>{p.surname}, {p.first_name}</option>)}</select></div>
              <Field label="Brand/Model" name="brand_model" form={form} setForm={setForm} />
              <Field label="Property Number / Remarks" name="property_number" form={form} setForm={setForm} />
              <Field label="Serial Number" name="serial_number" form={form} setForm={setForm} />
              <div><label>Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></div>
              <Field label="Date of Inventory" name="inventory_date" type="date" form={form} setForm={setForm} />
            </section>
            <section className="grid gap-4 md:grid-cols-3">
              <Field label="Processor" name="processor" form={form} setForm={setForm} />
              <Field label="RAM" name="ram" form={form} setForm={setForm} />
              <Field label="Hard Drive" name="hard_drive" form={form} setForm={setForm} />
              <Field label="Graphics Card" name="graphics_card" form={form} setForm={setForm} />
              <Field label="Network" name="network" form={form} setForm={setForm} />
              <Field label="Optical Drive" name="optical_drive" form={form} setForm={setForm} />
            </section>
            <section className="grid gap-4 md:grid-cols-2">
              <Field label="Display" name="display_device" form={form} setForm={setForm} />
              <Field label="AVR/UPS" name="avr_ups" form={form} setForm={setForm} />
              <Field label="Printer" name="printer" form={form} setForm={setForm} />
              <Field label="Keyboard/Mouse" name="keyboard_mouse" form={form} setForm={setForm} />
            </section>
            <section className="grid gap-4 md:grid-cols-2">
              <Field label="Operating System" name="operating_system" form={form} setForm={setForm} />
              <div><label>Installed Software</label><textarea rows="3" value={form.installed_software || ''} onChange={(e) => setForm({ ...form, installed_software: e.target.value })} /></div>
              <div className="md:col-span-2"><label>Remarks</label><textarea rows="3" value={form.remarks || ''} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></div>
            </section>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn-primary">Save Inventory</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
