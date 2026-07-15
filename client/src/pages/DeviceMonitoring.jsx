import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Table from '../components/Table.jsx';
import { api } from '../lib/api.js';

function inventoriedByLabel(row) {
  return [row.inventoried_firstname, row.inventoried_surname].filter(Boolean).join(' ') || row.inventoried_username || 'Unknown';
}

export default function DeviceMonitoring() {
  const [rows, setRows] = useState([]);
  const [statusRows, setStatusRows] = useState([]);
  const [status, setStatus] = useState('');

  function load(nextStatus = status) {
    const params = new URLSearchParams({ status: nextStatus, limit: 100 });
    api(`/inventory?${params}`).then((data) => setRows(data.data));
    api('/reports/device-status').then((data) => setStatusRows(data.data));
  }

  useEffect(() => {
    load('');
  }, []);

  const total = useMemo(() => statusRows.reduce((sum, row) => sum + Number(row.total), 0), [statusRows]);

  return (
    <>
      <PageHeader title="Device Monitoring" description="Track active, defective, maintenance, and retired devices." />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {statusRows.map((row) => (
          <button
            key={row.status}
            className={`rounded-lg border p-4 text-left shadow-soft ${status === row.status ? 'border-brand bg-brand/5' : 'border-line bg-white'}`}
            onClick={() => {
              setStatus(row.status);
              load(row.status);
            }}
          >
            <StatusBadge status={row.status} />
            <div className="mt-3 text-2xl font-bold text-ink">{row.total}</div>
            <div className="text-xs text-slate-500">{total ? Math.round((Number(row.total) / total) * 100) : 0}% of devices</div>
          </button>
        ))}
      </div>
      <div className="mb-3 flex justify-end">
        <button className="btn-secondary" onClick={() => { setStatus(''); load(''); }}>Show All</button>
      </div>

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
          { key: 'inventoried_by', label: 'Inventoried by', render: (row) => inventoriedByLabel(row) }
        ]}
      />
    </>
  );
}
