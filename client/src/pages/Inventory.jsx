import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Table from '../components/Table.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../state/AuthContext.jsx';

const statuses = ['Active', 'Defective', 'Under Maintenance', 'Retired'];
const blank = {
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

function Field({ label, name, form, setForm, type = 'text', required = false }) {
  return (
    <div>
      <label>{label}</label>
      <input
        type={type}
        value={form[name] || ''}
        onChange={(event) => setForm({ ...form, [name]: event.target.value })}
        required={required}
      />
    </div>
  );
}

function inventoriedByLabel(row) {
  return [row.inventoried_firstname, row.inventoried_surname].filter(Boolean).join(' ') || row.inventoried_username || 'Unknown';
}

export default function Inventory() {
  const { isAdmin, isStaff } = useAuth();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0 });
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function load(page = meta.page) {
    const params = new URLSearchParams({ page, limit: meta.limit, search: filters.search, status: filters.status });
    api(`/inventory?${params}`)
      .then((data) => {
        setRows(data.data);
        setMeta(data.meta);
      })
      .catch((err) => {
        setError(err.message || 'Unable to load inventory records.');
      });
  }

  useEffect(() => {
    load(1);
  }, []);

  function open(row = null) {
    setEditing(row);
    setError('');
    setModalOpen(true);
    setForm(row ? { ...blank, ...row } : blank);
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    const payload = { ...form };
    console.log('Save Inventory clicked', { editing: Boolean(editing), payload });
    setSaving(true);
    try {
      await api(editing ? `/inventory/${editing.inventory_record_id}` : '/inventory', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      console.log('Save Inventory succeeded');
      setModalOpen(false);
      setForm(blank);
      load();
    } catch (err) {
      console.error('Save Inventory failed', err);
      setError(err.message || 'Unable to save inventory record.');
    } finally {
      setSaving(false);
    }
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
        description="Inventory records can be viewed by all users. Administrators manage all records. Staff can manage their own assigned inventory."
        actions={isAdmin || isStaff ? <button className="btn-primary" onClick={() => open()}><Plus size={16} /> Add Inventory</button> : null}
      />

      <div className="mb-4 grid gap-2 md:grid-cols-[1fr_220px_auto]">
        <input placeholder="Search personnel, model, serial, property number..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All statuses</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
        <button className="btn-secondary" onClick={() => load(1)}><Search size={16} /> Filter</button>
      </div>
      {error && !modalOpen ? <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</div> : null}

      <Table
        rows={rows}
        columns={[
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
          { key: 'inventoried_by', label: 'Inventoried by', render: (row) => inventoriedByLabel(row) },
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <div className="flex gap-2">
                {isAdmin || isStaff ? (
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
            {error ? <div className="rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</div> : null}
            <section className="grid gap-4 md:grid-cols-3">
              <Field label="Brand/Model" name="brand_model" form={form} setForm={setForm} required={true} />
              <Field label="Property Number / Remarks" name="property_number" form={form} setForm={setForm} />
              <Field label="Serial Number" name="serial_number" form={form} setForm={setForm} />
              <div><label>Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></div>
              <Field label="Date of Inventory" name="inventory_date" type="date" form={form} setForm={setForm} required={true} />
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
              <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Inventory'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
