import { AlertTriangle, CheckCircle2, Monitor, Users, UserRoundCog } from 'lucide-react';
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
      <PageHeader
        title="Dashboard"
        description="Each registered administrator has an independent workspace — your staff, personnel, inventory, and activity logs are private to your account."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Staff Accounts" value={totals.staff_accounts} icon={UserRoundCog} />
        <StatCard title="Total Personnel" value={totals.personnel} icon={Users} />
        <StatCard title="Total Inventory" value={totals.computers} icon={Monitor} tone="slate" />
        <StatCard title="Assigned Computers" value={totals.assigned_computers} icon={CheckCircle2} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Available Computers" value={totals.available_computers} icon={CheckCircle2} />
        <StatCard title="Defective Devices" value={totals.defective_devices} icon={AlertTriangle} tone="accent" />
        <div />
        <div />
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
          <h3 className="mb-3 font-bold text-ink">Admin Workspace Summary</h3>
          <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
            <ul className="space-y-2 text-sm text-slate-700">
              <li><strong>Total Staff:</strong> {data?.workspace_summary?.total_staff ?? 0}</li>
              <li><strong>Total Personnel:</strong> {data?.workspace_summary?.total_personnel ?? 0}</li>
              <li><strong>Total Inventory Items:</strong> {data?.workspace_summary?.total_inventory ?? 0}</li>
              <li><strong>Total Assigned Computers:</strong> {data?.workspace_summary?.total_assigned_computers ?? 0}</li>
              <li><strong>Total Available Computers:</strong> {data?.workspace_summary?.total_available_computers ?? 0}</li>
              <li><strong>Total Defective Devices:</strong> {data?.workspace_summary?.total_defective_devices ?? 0}</li>
            </ul>
          </div>

          <h3 className="mt-6 mb-3 font-bold text-ink">Activity Logs</h3>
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
