import { NavLink, Outlet } from 'react-router-dom';
import { DemoBar } from '../features/DemoBar';
import { useAuth } from '../lib/auth';
import { useDemo } from '../lib/queries';
import { Button, Chip, cn } from './ui';

const links = [
  { to: '/', label: 'Today', end: true },
  { to: '/plan', label: 'Plan' },
  { to: '/review', label: 'Review' },
  { to: '/matters', label: 'What matters' },
  { to: '/profile', label: 'Profile' },
];

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
      <span aria-hidden="true" className="size-5 rounded-full" style={{ background: 'conic-gradient(var(--color-sage) 0 70%, var(--color-sage-soft) 70%)' }} />
      Studyfy
    </span>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const demo = useDemo();
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
          <Logo />
          <nav aria-label="Main" className="order-3 flex w-full gap-5 overflow-x-auto sm:order-none sm:w-auto">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  cn('whitespace-nowrap border-b-2 py-1.5 text-[15px] no-underline', isActive ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink')
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {(user?.demo || demo.data?.active) && <Chip tone="amber">Demo data</Chip>}
            <Button variant="ghost" size="sm" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <DemoBar />
      <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
