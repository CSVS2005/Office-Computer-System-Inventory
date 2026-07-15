export default function StatusBadge({ status }) {
  const colors = {
    Active: 'bg-emerald-100 text-emerald-700',
    Deactivated: 'bg-red-100 text-red-700',
    Defective: 'bg-red-100 text-red-700',
    'Under Maintenance': 'bg-amber-100 text-amber-700',
    Retired: 'bg-slate-200 text-slate-700'
  };
  return <span className={`rounded-full px-2 py-1 text-xs font-bold ${colors[status] || colors.Retired}`}>{status}</span>;
}
