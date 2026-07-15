import {
  Activity,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorCog,
  UserCircle,
  UserRoundCog
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../state/AuthContext.jsx';

const itemClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold ${
    isActive ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
  }`;

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  function signOut() {
    logout();
    navigate('/login');
  }

  const nav = (
    <>
      <NavLink to="/" end className={itemClass}>
        <LayoutDashboard size={18} /> Dashboard
      </NavLink>
      {isAdmin && (
        <NavLink to="/users" className={itemClass}>
          <UserRoundCog size={18} /> Staff Accounts
        </NavLink>
      )}
      <NavLink to="/inventory" className={itemClass}>
        <ClipboardList size={18} /> Inventory
      </NavLink>
      <NavLink to="/monitoring" className={itemClass}>
        <MonitorCog size={18} /> Device Monitoring
      </NavLink>
      {isAdmin && (
        <NavLink to="/reports" className={itemClass}>
          <Activity size={18} /> Reports
        </NavLink>
      )}
    </>
  );
  const avatarUrl = user?.profile_picture_url;

  return (
    <div className="app-hnu-bg min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-line bg-white px-4 py-5 lg:block">
        <div className="mb-8">
          <h1 className="text-lg font-bold text-ink">Office Inventory</h1>
          <p className="text-xs text-slate-500">Computer assignment and asset monitoring</p>
        </div>
        <nav className="space-y-1">{nav}</nav>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 bg-ink/30 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-72 bg-white px-4 py-5" onClick={(event) => event.stopPropagation()}>
            <div className="mb-8 text-lg font-bold">Office Inventory</div>
            <nav className="space-y-1">{nav}</nav>
          </aside>
        </div>
      )}

      <main className="lg:pl-72">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur md:px-8">
          <button className="btn-secondary lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <div className="ml-auto flex items-center gap-3">
            <NavLink to="/profile" className="flex items-center gap-3 rounded-md px-2 py-1 hover:bg-slate-50">
              <div className="h-10 w-10 overflow-hidden rounded-full border border-line bg-slate-100">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={user?.full_name || 'Profile'} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-500">
                    <UserCircle size={24} />
                  </div>
                )}
              </div>
              <div className="hidden text-right sm:block">
                <div className="text-sm font-semibold text-ink">{user?.full_name}</div>
                <div className="text-xs capitalize text-slate-500">{user?.role_name}</div>
              </div>
            </NavLink>
            <button className="btn-secondary" onClick={signOut}>
              <LogOut size={16} /> Logout
            </button>
          </div>
        </header>
        <section className="relative z-10 px-4 py-6 md:px-8">
          <Outlet />
        </section>
      </main>
    </div>
  );
}
