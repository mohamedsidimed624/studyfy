import { useLayoutEffect, useRef, type ComponentType, type RefObject } from 'react';
import { NavLink } from 'react-router-dom';
import { cn, type IconProps } from './ui';

export interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  icon: ComponentType<IconProps>;
}

/**
 * Publishes the bar's height as `--tab-bar-h` on the page (0 while the bar is hidden, from 1024 px). The shell pads
 * the content by it and toasts sit above it. It is also the page's scroll-padding, so a control reached with the
 * keyboard scrolls into view above the bar, never under it (WCAG 2.4.11).
 */
function usePublishHeight(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => {
      const h = `${el.offsetHeight}px`;
      root.style.setProperty('--tab-bar-h', h);
      root.style.scrollPaddingBottom = h;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    // Browsers don't scroll when focus lands on a control that is inside the window but behind the bar, so do it here.
    // Keyboard focus only (a pointer press must not move the page between press and release); never inside a
    // dialog, which covers the bar. A visually hidden input (a ChoiceGroup radio) is measured by its visible label.
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement) || el.contains(target) || el.offsetHeight === 0) return;
      if (!target.matches(':focus-visible') || target.closest('[role="dialog"], [role="alertdialog"]')) return;
      let box = target.getBoundingClientRect();
      const label = target.closest('label');
      if (box.width <= 2 && box.height <= 2 && label) box = label.getBoundingClientRect();
      const top = el.getBoundingClientRect().top;
      if (box.bottom > top) window.scrollBy({ top: box.bottom - top + 12, behavior: 'instant' });
    };
    document.addEventListener('focusin', onFocusIn);
    return () => {
      observer.disconnect();
      document.removeEventListener('focusin', onFocusIn);
      root.style.removeProperty('--tab-bar-h');
      root.style.scrollPaddingBottom = '';
    };
  }, [ref]);
}

/**
 * Navigation below 1024 px: the rail's five links, icon over label, fixed to the bottom of the screen (DD-06).
 * At large text sizes a label wraps (inside a word if it must) and the bar grows. NavLink sets aria-current="page".
 */
export function BottomTabBar({ items, className }: { items: NavItem[]; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  usePublishHeight(ref);
  return (
    <nav ref={ref} aria-label="Main" className={cn('flex border-t border-rule bg-sheet px-1 pb-[env(safe-area-inset-bottom)]', className)}>
      {items.map(({ to, label, end, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              // The focus ring is drawn inside the tab: outside, it would run off the bottom of the screen.
              'flex min-h-[58px] min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-[3px] px-0.5 py-1.5 text-center text-xs leading-tight no-underline outline-offset-[-3px] hyphens-auto [overflow-wrap:anywhere]',
              isActive ? 'font-semibold text-ink shadow-[inset_0_2px_0_var(--color-ink)]' : 'text-graphite hover:text-ink',
            )
          }
        >
          <Icon size={22} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
