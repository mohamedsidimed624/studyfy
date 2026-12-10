/**
 * A study session for one block: focus time, then a break, both lengths chosen by the student. Pure functions over
 * timestamps (ms), so the time stays right when the tab is in the background and the state survives a reload.
 * Breaks are a prompt, not a rule: the evidence on ideal break timing is mixed, so nothing here claims one.
 */
export type SessionPhase = 'ready' | 'focus' | 'paused' | 'break' | 'finished';

export interface Session {
  blockId: number;
  phase: SessionPhase;
  focusMin: number;
  breakMin: number;
  /** Focus time already done before the current run (pauses split runs). */
  focusDoneMs: number;
  /** When the current focus run started; null when not running. */
  runStartedAt: number | null;
  /** When the break started; null outside the break. */
  breakStartedAt: number | null;
}

const MIN = 60_000;

export function newSession(blockId: number, focusMin: number, breakMin: number): Session {
  return { blockId, phase: 'ready', focusMin, breakMin, focusDoneMs: 0, runStartedAt: null, breakStartedAt: null };
}

/** Focus time done so far, capped at the chosen focus length. */
export function focusElapsedMs(s: Session, now: number): number {
  const running = s.phase === 'focus' && s.runStartedAt !== null ? now - s.runStartedAt : 0;
  return Math.min(s.focusDoneMs + Math.max(0, running), s.focusMin * MIN);
}

export function focusRemainingMs(s: Session, now: number): number {
  return Math.max(0, s.focusMin * MIN - focusElapsedMs(s, now));
}

export function breakRemainingMs(s: Session, now: number): number {
  if (s.phase === 'finished') return 0;
  if (s.phase !== 'break' || s.breakStartedAt === null) return s.breakMin * MIN;
  return Math.max(0, s.breakMin * MIN - (now - s.breakStartedAt));
}

export function start(s: Session, now: number): Session {
  if (s.phase !== 'ready' && s.phase !== 'paused') return s;
  return { ...s, phase: 'focus', runStartedAt: now };
}

export function pause(s: Session, now: number): Session {
  if (s.phase !== 'focus') return s;
  return { ...s, phase: 'paused', focusDoneMs: focusElapsedMs(s, now), runStartedAt: null };
}

export const resume = start;

/** Ends focus now (finished early, or the time is up) and starts the break. */
export function toBreak(s: Session, now: number): Session {
  if (s.phase !== 'focus' && s.phase !== 'paused') return s;
  return { ...s, phase: 'break', focusDoneMs: focusElapsedMs(s, now), runStartedAt: null, breakStartedAt: now };
}

export function finish(s: Session): Session {
  if (s.phase === 'ready') return s;
  return { ...s, phase: 'finished', runStartedAt: null, breakStartedAt: null };
}

/** Moves on when time is up: focus → break → finished. Call it on every tick. */
export function tick(s: Session, now: number): Session {
  if (s.phase === 'focus' && focusRemainingMs(s, now) === 0) {
    // the break starts when the focus time ended, not when the tab woke up
    const endedAt = (s.runStartedAt ?? now) + (s.focusMin * MIN - s.focusDoneMs);
    return tick({ ...s, phase: 'break', focusDoneMs: s.focusMin * MIN, runStartedAt: null, breakStartedAt: Math.min(endedAt, now) }, now);
  }
  if (s.phase === 'break' && breakRemainingMs(s, now) === 0) return finish(s);
  return s;
}

/** Whole minutes of focus to suggest in the log (at least 1 once started). */
export function focusMinutes(s: Session, now: number): number {
  const ms = focusElapsedMs(s, now);
  return ms === 0 ? 0 : Math.max(1, Math.round(ms / MIN));
}

/** "mm:ss", or "h:mm:ss" from an hour. */
export function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

/** Restores a stored session, ignoring anything malformed or for another block. */
export function restore(raw: string | null, blockId: number): Session | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Session;
    const phases: SessionPhase[] = ['ready', 'focus', 'paused', 'break', 'finished'];
    if (s.blockId !== blockId || !phases.includes(s.phase)) return null;
    if (!(s.focusMin > 0) || !(s.breakMin >= 0) || !(s.focusDoneMs >= 0)) return null;
    return s;
  } catch {
    return null;
  }
}

/** Where a block's session is kept: sessionStorage, so it ends with the tab and never reaches the server. */
export const sessionStorageKey = (blockId: number) => `studyfy.session.${blockId}`;

/** A session that is under way for this block (for Today's "Resume"). */
export function sessionInProgress(blockId: number): boolean {
  const s = restore(sessionStorage.getItem(sessionStorageKey(blockId)), blockId);
  return s !== null && (s.phase === 'focus' || s.phase === 'paused' || s.phase === 'break');
}
