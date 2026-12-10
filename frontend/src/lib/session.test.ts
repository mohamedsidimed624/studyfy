import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  breakRemainingMs, clock, finish, focusElapsedMs, focusMinutes, focusRemainingMs, newSession, pause, restore, resume, sessionInProgress, sessionStorageKey, start, tick, toBreak,
} from './session';

const MIN = 60_000;
const T0 = 1_000_000;

describe('study session', () => {
  it('counts focus time from the start and nothing before it', () => {
    const s = newSession(7, 25, 5);
    expect(focusElapsedMs(s, T0)).toBe(0);
    const running = start(s, T0);
    expect(running.phase).toBe('focus');
    expect(focusElapsedMs(running, T0 + 10 * MIN)).toBe(10 * MIN);
    expect(focusRemainingMs(running, T0 + 10 * MIN)).toBe(15 * MIN);
  });

  it('a pause stops the clock and resuming carries on from there', () => {
    let s = start(newSession(7, 25, 5), T0);
    s = pause(s, T0 + 5 * MIN);
    expect(s.phase).toBe('paused');
    expect(focusElapsedMs(s, T0 + 60 * MIN)).toBe(5 * MIN);
    s = resume(s, T0 + 60 * MIN);
    expect(focusElapsedMs(s, T0 + 62 * MIN)).toBe(7 * MIN);
  });

  it('when focus time is up, the break starts at that moment, then the session finishes', () => {
    let s = start(newSession(7, 25, 5), T0);
    s = tick(s, T0 + 25 * MIN + 30_000);
    expect(s.phase).toBe('break');
    expect(s.breakStartedAt).toBe(T0 + 25 * MIN);
    expect(breakRemainingMs(s, T0 + 25 * MIN + 30_000)).toBe(4 * MIN + 30_000);
    expect(tick(s, T0 + 30 * MIN).phase).toBe('finished');
  });

  it('a tab that wakes up long after both ends goes straight to finished', () => {
    const s = tick(start(newSession(7, 25, 5), T0), T0 + 3 * 60 * MIN);
    expect(s.phase).toBe('finished');
    expect(focusMinutes(s, T0 + 3 * 60 * MIN)).toBe(25);
  });

  it('finishing early keeps the minutes actually done and starts the break', () => {
    let s = start(newSession(7, 45, 10), T0);
    s = toBreak(s, T0 + 18 * MIN + 20_000);
    expect(s.phase).toBe('break');
    expect(focusMinutes(s, T0 + 40 * MIN)).toBe(18);
    expect(breakRemainingMs(s, T0 + 18 * MIN + 20_000)).toBe(10 * MIN);
    expect(finish(s).phase).toBe('finished');
  });

  it('suggests at least one minute once started, none before', () => {
    expect(focusMinutes(newSession(7, 25, 5), T0)).toBe(0);
    expect(focusMinutes(start(newSession(7, 25, 5), T0), T0 + 10_000)).toBe(1);
  });

  it('ignores actions that make no sense in the current phase', () => {
    const ready = newSession(7, 25, 5);
    expect(pause(ready, T0)).toBe(ready);
    expect(toBreak(ready, T0)).toBe(ready);
    expect(finish(ready)).toBe(ready);
    const brk = toBreak(start(ready, T0), T0 + MIN);
    expect(start(brk, T0 + 2 * MIN)).toBe(brk);
  });

  it('formats the clock', () => {
    expect(clock(25 * MIN)).toBe('25:00');
    expect(clock(61_500)).toBe('01:02');
    expect(clock(0)).toBe('00:00');
    expect(clock(90 * MIN)).toBe('1:30:00');
  });

  it('restores only a valid session for the same block', () => {
    const s = start(newSession(7, 25, 5), T0);
    expect(restore(JSON.stringify(s), 7)).toEqual(s);
    expect(restore(JSON.stringify(s), 8)).toBeNull();
    expect(restore('{not json', 7)).toBeNull();
    expect(restore(JSON.stringify({ ...s, phase: 'nap' }), 7)).toBeNull();
    expect(restore(JSON.stringify({ ...s, focusMin: 0 }), 7)).toBeNull();
    expect(restore(null, 7)).toBeNull();
  });
});

describe('a session in progress (Today\'s "Resume")', () => {
  afterEach(() => vi.unstubAllGlobals());
  const store = (entries: Record<string, string>) => {
    const m = new Map(Object.entries(entries));
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => m.get(k) ?? null });
  };

  it('is a started, paused or break session for that block, and nothing else', () => {
    const running = start(newSession(3, 25, 5), T0);
    store({
      [sessionStorageKey(3)]: JSON.stringify(running),
      [sessionStorageKey(4)]: JSON.stringify(pause(start(newSession(4, 25, 5), T0), T0 + MIN)),
      [sessionStorageKey(5)]: JSON.stringify(toBreak(start(newSession(5, 25, 5), T0), T0 + MIN)),
      [sessionStorageKey(6)]: JSON.stringify(finish(toBreak(start(newSession(6, 25, 5), T0), T0 + MIN))),
      [sessionStorageKey(7)]: JSON.stringify(newSession(7, 25, 5)),
      [sessionStorageKey(8)]: JSON.stringify(running), // stored under the wrong block
      [sessionStorageKey(9)]: '{not json',
    });
    expect([3, 4, 5, 6, 7, 8, 9, 10].map(sessionInProgress)).toEqual([true, true, true, false, false, false, false, false]);
  });
});
