import { createContext, useContext, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** From this width the shell shows the notes column (DESIGN_SYSTEM §4). */
export const NOTES_COLUMN_QUERY = '(min-width: 1180px)';

/**
 * The narrowest the notes column may become when a page needs the room (Plan's week grid, so no word in it breaks).
 * Below DESIGN_SYSTEM's usual 240 px, so it is only ever used when needed.
 */
export const NOTES_MIN_WIDTH = 184;

/** The notes column's usual width: the same `clamp(240px, 24vw, 360px)` as AppShell's `aside`. */
export function notesUsualWidth(): number {
  return Math.min(360, Math.max(240, 0.24 * window.innerWidth));
}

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
 * `width` (px) narrows the column while this is shown, for a page that needs the room; leave it out for the usual width.
 */
export function MarginColumn({ children, width }: { children: ReactNode; width?: number | null }) {
  const slot = useContext(NotesSlotContext);
  const wide = useMediaQuery(NOTES_COLUMN_QUERY);
  useLayoutEffect(() => {
    if (!slot || !wide || width == null) return;
    slot.style.width = `${width}px`;
    return () => {
      slot.style.width = '';
    };
  }, [slot, wide, width]);
  return wide && slot ? createPortal(children, slot) : <>{children}</>;
}
