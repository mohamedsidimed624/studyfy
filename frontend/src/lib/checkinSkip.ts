/**
 * "Skip for today" on the check-in, remembered in this browser for the rest of that day only.
 *
 * - Stored: the account's id and the day (YYYY-MM-DD) Today was showing, under one key. Nothing else.
 * - The day is Today's own date (`TodayView.date`), which follows the demo clock: after "Next morning" the date is new,
 *   so the check-in comes back, as it does at midnight for real.
 * - Another account in the same browser is not affected. An old or damaged value counts as "not skipped".
 * - Cleared on sign-out and when a demo starts over.
 */
const KEY = 'studyfy.checkinSkip';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The browser's storage, or null where there is none (or it refuses, as private modes may). */
export function browserStore(): Store | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function isCheckInSkipped(store: Store | null, user: number | undefined, day: string): boolean {
  if (!store || user === undefined) return false;
  try {
    const v = JSON.parse(store.getItem(KEY) ?? 'null') as unknown;
    return typeof v === 'object' && v !== null && (v as { user?: unknown }).user === user && (v as { day?: unknown }).day === day;
  } catch {
    return false;
  }
}

/** Remembers the skip for this account and day; it replaces any earlier one (only one day is ever kept). */
export function rememberCheckInSkip(store: Store | null, user: number | undefined, day: string): void {
  if (!store || user === undefined) return;
  try {
    store.setItem(KEY, JSON.stringify({ user, day }));
  } catch {
    // Storage full or refused: the skip still holds until the page is left.
  }
}

export function clearCheckInSkip(store: Store | null): void {
  try {
    store?.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
