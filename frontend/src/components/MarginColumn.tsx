import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** From this width the shell shows the notes column (DESIGN_SYSTEM §4). */
export const NOTES_COLUMN_QUERY = '(min-width: 1180px)';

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
 * A page's notes (why this is here, the check-in, a suggestion): in the shell's notes column from 1180 px,
 * and inline, where this element stands, below that. Use at most one per page, so the column keeps the page's order.
 */
export function MarginColumn({ children }: { children: ReactNode }) {
  const slot = useContext(NotesSlotContext);
  const wide = useMediaQuery(NOTES_COLUMN_QUERY);
  return wide && slot ? createPortal(children, slot) : <>{children}</>;
}
