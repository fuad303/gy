import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/shared/context/AuthContext';
import { Button } from '@/shared/components/ui';

const links = [
  { to: '/', label: 'Overview' },
  { to: '/clubs', label: 'Clubs' },
  { to: '/users', label: 'Users' },
  { to: '/teams', label: 'Teams' },
  { to: '/bookings', label: 'Bookings' },
  { to: '/payments', label: 'Payments & AR' },
  { to: '/config', label: 'Config' },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="w-52 bg-slate-900 text-slate-200 flex flex-col">
        <div className="px-4 py-5 text-lg font-bold text-white">Maidan Admin</div>
        <nav className="flex-1 px-2 space-y-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) =>
                `block px-3 py-2 rounded text-sm ${isActive ? 'bg-slate-700 text-white' : 'hover:bg-slate-800'}`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-800 text-sm">
          <div className="truncate">{user?.email}</div>
          <Button
            variant="secondary"
            className="mt-2 w-full"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            Sign out
          </Button>
        </div>
      </aside>
      <main className="flex-1 p-6 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
