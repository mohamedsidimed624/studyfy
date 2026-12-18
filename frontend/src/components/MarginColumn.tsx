import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** From this width the shell shows the notes column (DESIGN_SYSTEM §4). */
// In rem: 1180 px at the usual text size; with larger text the notes stay inline until the window is as much wider.
export const NOTES_COLUMN_QUERY = '(min-width: 73.75rem)';

/** The shell's `aside` "Notes", once it is mounted. */
export const NotesSlotContext = createContext<HTMLElement | null>(null);

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * The row a page shares with the notes column: its content width and the gap between the page and the column (0
 * below 1180 px). It depends only on the window, never on what the page or the column holds. `null` outside the shell.
 */
export function useNotesRow(): { width: number; gap: number } | null {
  const slot = useContext(NotesSlotContext);
  const [row, setRow] = useState<{ width: number; gap: number } | null>(null);
  useLayoutEffect(() => {
    const parent = slot?.parentElement;
    if (!parent) return;
    const read = () => {
      const style = getComputedStyle(parent);
      const width = parent.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const gap = parseFloat(style.columnGap) || 0;
      setRow((r) => (r && r.width === width && r.gap === gap ? r : { width, gap }));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [slot]);
  return row;
}

/**
 * A page's notes (why this is here, the check-in, a suggestion): in the shell's notes column from 1180 px,
 * and inline, where this element stands, below that. Use at most one per page, so the column keeps the page's order.
 * (Plan uses none since the UI/UX pass of 2026-12-17: its week grid takes the whole row.)
 */
export function MarginColumn({ children }: { children: ReactNode }) {
  const slot = useContext(NotesSlotContext);
  const wide = useMediaQuery(NOTES_COLUMN_QUERY);
  return wide && slot ? createPortal(children, slot) : <>{children}</>;
}
