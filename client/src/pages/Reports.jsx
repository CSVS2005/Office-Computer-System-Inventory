import { Download, FileSpreadsheet, FileText, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Table from '../components/Table.jsx';
import { api, downloadReport } from '../lib/api.js';

const statuses = ['Active', 'Defective', 'Under Maintenance', 'Replaced', 'Retired'];

export default function Reports() {
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ status: '', from: '', to: '' });

  function queryString() {
    return new URLSearchParams(filters).toString();
  }

  function load() {
    api(`/reports/inventory?${queryString()}`).then((data) => setRows(data.data));
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <>
      <PageHeader
        title="Reports"
        description="Generate inventory, device status, and personnel assignment reports."
        actions={
          <>
            <button className="btn-secondary" onClick={() => downloadReport(`/reports/inventory/excel?${queryString()}`, 'inventory-report.xlsx')}>
              <FileSpreadsheet size={16} /> Excel
            </button>
            <button className="btn-secondary" onClick={() => downloadReport(`/reports/inventory/pdf?${queryString()}`, 'inventory-report.pdf')}>
              <FileText size={16} /> PDF
            </button>
            <button className="btn-primary" onClick={() => window.print()}>
              <Download size={16} /> Print
            </button>
          </>
        }
      />

      <div className="mb-4 grid gap-2 md:grid-cols-[220px_180px_180px_auto]">
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All statuses</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
        <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
        <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
        <button className="btn-secondary" onClick={load}><Search size={16} /> Apply</button>
      </div>

      <Table
        rows={rows}
        columns={[
          { key: 'surname', label: 'Surname' },
          { key: 'first_name', label: 'First Name' },
          { key: 'designation', label: 'Designation' },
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
          { key: 'inventoried_by', label: 'Inventoried by' }
        ]}
      />
    </>
  );
}
