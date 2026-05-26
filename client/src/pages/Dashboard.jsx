import { AlertTriangle, CheckCircle2, Monitor, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Table from '../components/Table.jsx';
import { api } from '../lib/api.js';

export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api('/dashboard').then(setData);
  }, []);

  const totals = data?.totals || {};

  return (
    <>
      <PageHeader title="Dashboard" description="Monitor assignments, device condition, and recent inventory work." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Personnel" value={totals.personnel} icon={Users} />
        <StatCard title="Total Computers" value={totals.computers} icon={Monitor} tone="slate" />
        <StatCard title="Active Devices" value={totals.active_devices} icon={CheckCircle2} />
        <StatCard title="Defective Devices" value={totals.defective_devices} icon={AlertTriangle} tone="accent" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section>
          <h3 className="mb-3 font-bold text-ink">Recent Inventory Records</h3>
          <Table
            rows={data?.recent_inventory || []}
            columns={[
              { key: 'personnel', label: 'Personnel', render: (row) => `${row.surname}, ${row.first_name}` },
              { key: 'brand_model', label: 'Computer' },
              { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
              { key: 'inventory_date', label: 'Date' }
            ]}
          />
        </section>
        <section>
          <h3 className="mb-3 font-bold text-ink">Staff Activity Logs</h3>
          <div className="rounded-lg border border-line bg-white shadow-soft">
            {(data?.activity_logs || []).map((log) => (
              <div key={log.id} className="border-b border-line px-4 py-3 last:border-0">
                <div className="text-sm font-semibold text-ink">{log.action}</div>
                <div className="text-xs text-slate-500">{log.full_name} · {new Date(log.created_at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
