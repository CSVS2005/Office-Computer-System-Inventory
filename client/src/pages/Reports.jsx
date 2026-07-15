import { FileSpreadsheet, FileText, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Table from '../components/Table.jsx';
import { api, downloadReport } from '../lib/api.js';

const statuses = ['Active', 'Defective', 'Under Maintenance', 'Retired'];

function inventoriedByLabel(row) {
  return [row.inventoried_firstname, row.inventoried_surname].filter(Boolean).join(' ') || row.inventoried_username || 'Unknown';
}

export default function Reports() {
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ status: '', date: '' });
  const [error, setError] = useState('');

  function queryString() {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.date) {
      params.set('from', filters.date);
      params.set('to', filters.date);
    }
    return params.toString();
  }

  async function load() {
    try {
      setError('');
      const data = await api(`/reports/inventory?${queryString()}`);
      setRows(data.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load report data.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <PageHeader
        title="Reports"
        description="Generate inventory, device status, and user assignment reports."
        actions={
          <>
            <button className="btn-secondary" onClick={() => downloadReport(`/reports/inventory/excel?${queryString()}`, 'inventory-report.xls')}>
              <FileSpreadsheet size={16} /> Excel
            </button>
            <button className="btn-secondary" onClick={() => downloadReport(`/reports/inventory/pdf?${queryString()}`, 'inventory-report.pdf')}>
              <FileText size={16} /> PDF
            </button>
          </>
        }
      />

      <div className="mb-4 grid gap-2 md:grid-cols-[220px_180px_auto]">
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All statuses</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
        <input type="date" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
        <button className="btn-secondary" onClick={load}><Search size={16} /> Apply</button>
      </div>
      {error ? <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</div> : null}

      <Table
        rows={rows}
        columns={[
          { key: 'brand_model', label: 'Computer' },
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
          { key: 'inventoried_by', label: 'Inventoried by', render: (row) => inventoriedByLabel(row) }
        ]}
      />
    </>
  );
}
