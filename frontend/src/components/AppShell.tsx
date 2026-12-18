import { useState, useSyncExternalStore } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { DemoBar } from '../features/DemoBar';
import { useAuth } from '../lib/auth';
import { useDemo } from '../lib/queries';
import { BottomTabBar, type NavItem } from './BottomTabBar';
import { NotesSlotContext } from './MarginColumn';
import { Button, Chip, cn, LogoMark, MattersIcon, PlanIcon, ProfileIcon, ReviewIcon, TodayIcon } from './ui';

const links: NavItem[] = [
  { to: '/', label: 'Today', end: true, icon: TodayIcon },
  { to: '/plan', label: 'Plan', icon: PlanIcon },
  { to: '/review', label: 'Review', icon: ReviewIcon },
  { to: '/matters', label: 'What matters', icon: MattersIcon },
  { to: '/profile', label: 'Profile', icon: ProfileIcon },
];

/** Width and side padding of the content column: 720 px of content below 1024 px. DemoBar's row repeats these classes. */
const SHELL_CONTENT ='mx-auto w-full max-w-[768px] px-4 sm:px-6 lg:max-w-[1240px] lg:px-10';

/** Whether the browser says it is online (navigator.onLine), following its online and offline events. */
function useOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener('online', onChange);
      window.addEventListener('offline', onChange);
      return () => {
        window.removeEventListener('online', onChange);
        window.removeEventListener('offline', onChange);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

/**
 * Finding 5 (5.9): while the browser is offline, a save waits (TanStack Query pauses it and sends it once the
 * connection is back), and nothing said so. A status line says it, and goes when the connection returns. The live
 * region is always there, so the message is announced when it appears.
 */
function OfflineNote() {
  const online = useOnline();
  return (
    <div role="status">
      {!online && (
        <div className="border-b border-rule-strong bg-sheet">
          <p className={cn(SHELL_CONTENT, 'py-2 text-sm text-ink')}>
            <strong className="font-semibold">You're offline.</strong> What you save now is sent when the connection is back — keep this page open.
          </p>
        </div>
      )}
    </div>
  );
}

/** The logo mark and wordmark. `compact`: below 360 px only the mark shows (the name stays for screen readers). */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 font-serif text-2xl font-semibold leading-none text-ink">
      <LogoMark />
      <span className={cn(compact && 'max-[359px]:sr-only')}>Studyfy</span>
    </span>
  );
}

function RailLink({ item: { to, label, end, icon: Icon } }: { item: NavItem }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex min-h-10 items-center gap-2.5 rounded-md px-2.5 py-1.5 text-base leading-tight text-ink no-underline',
          isActive ? 'bg-sheet font-semibold shadow-[inset_3px_0_0_var(--color-ink)]' : 'hover:bg-sheet',
        )
      }
    >
      <Icon />
      {label}
    </NavLink>
  );
}

/**
 * The signed-in layout.
 * - Below 1024 px: a compact top bar (logo, Demo data), the DemoBar, the page, and a bottom tab bar; Sign out is on Profile.
 * - From 1024 px: an index rail on the left (logo, the five links, then Demo data and Sign out at the bottom).
 * - From 1180 px: a notes column on the right, shown only when the page puts something in it (MarginColumn).
 */
export function AppShell() {
  const { user, logout } = useAuth();
  const demo = useDemo();
  const [notes, setNotes] = useState<HTMLElement | null>(null);
  return (
    <div className="flex min-h-screen flex-col lg:grid lg:grid-cols-[216px_minmax(0,1fr)] lg:items-start">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:border focus:border-rule focus:bg-sheet focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-rule bg-sheet px-4 py-1.5 sm:px-6 lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-6 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:bg-transparent lg:px-[18px] lg:py-7">
        <div className="lg:px-2.5">
          <Logo compact />
        </div>
        <nav aria-label="Main" className="hidden flex-col gap-0.5 lg:flex">
          {links.slice(0, 3).map((l) => <RailLink key={l.to} item={l} />)}
          <div aria-hidden="true" className="mx-2.5 my-2.5 h-px bg-rule" />
          {links.slice(3).map((l) => <RailLink key={l.to} item={l} />)}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-x-2 gap-y-1 lg:ml-0 lg:mt-auto lg:flex-col lg:items-start lg:gap-3">
          {(user?.demo || demo.data?.active) && (
            <span className="lg:px-2.5">
              <Chip tone="amber">Demo data</Chip>
            </span>
          )}
          {/* Below 1024 px "Sign out" lives on Profile, which keeps the phone top bar to the logo and the chip. */}
          <Button variant="ghost" size="sm" className="max-lg:hidden" onClick={logout}>
            Sign out
          </Button>
        </div>
      </header>
      {/* Before the page in reading and Tab order, as the rail is; fixed to the bottom of the screen. */}
      <BottomTabBar items={links} className="fixed inset-x-0 bottom-0 z-30 lg:hidden" />
      <div className="flex min-w-0 flex-1 flex-col lg:min-h-screen">
        <DemoBar />
        <OfflineNote />
        {/* The bottom padding includes the tab bar's height (--tab-bar-h, 0 from 1024 px), so nothing ends up under it. */}
        <div className={cn(SHELL_CONTENT, 'flex-1 pb-[calc(var(--tab-bar-h,0px)+2.5rem)] pt-6 sm:pt-8 min-[73.75rem]:flex min-[73.75rem]:items-start min-[73.75rem]:gap-10')}>
          <main id="main" className="min-w-0 flex-1">
            <NotesSlotContext.Provider value={notes}>
              <Outlet />
            </NotesSlotContext.Provider>
          </main>
          {/* Filled by a page's MarginColumn; hidden while empty. */}
          <aside
            ref={setNotes}
            aria-label="Notes"
            className="hidden w-[clamp(240px,24vw,360px)] shrink-0 flex-col gap-5 border-l-[1.5px] border-pencil pl-[18px] empty:hidden min-[73.75rem]:flex"
          />
        </div>
      </div>
    </div>
  );
}
