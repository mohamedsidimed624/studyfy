import { describe, expect, it } from 'vitest';
import { clearCheckInSkip, isCheckInSkipped, rememberCheckInSkip } from './checkinSkip';

function memoryStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  };
}

describe('check-in skip', () => {
  it('holds for the same account and day (a reload or another page reads it back)', () => {
    const s = memoryStore();
    rememberCheckInSkip(s, 7, '2026-12-14');
    expect(isCheckInSkipped(s, 7, '2026-12-14')).toBe(true);
  });

  it('ends on the next day, real or simulated (the day is Today’s own date)', () => {
    const s = memoryStore();
    rememberCheckInSkip(s, 7, '2026-12-14');
    expect(isCheckInSkipped(s, 7, '2026-12-15')).toBe(false);
  });

  it('never applies to another account in the same browser', () => {
    const s = memoryStore();
    rememberCheckInSkip(s, 7, '2026-12-14');
    expect(isCheckInSkipped(s, 8, '2026-12-14')).toBe(false);
  });

  it('keeps one day only: a new skip replaces the old one', () => {
    const s = memoryStore();
    rememberCheckInSkip(s, 7, '2026-12-14');
    rememberCheckInSkip(s, 7, '2026-12-15');
    expect(s.raw.size).toBe(1);
    expect(isCheckInSkipped(s, 7, '2026-12-14')).toBe(false);
    expect(isCheckInSkipped(s, 7, '2026-12-15')).toBe(true);
  });

  it('stores only the account id and the day', () => {
    const s = memoryStore();
    rememberCheckInSkip(s, 7, '2026-12-14');
    expect(JSON.parse([...s.raw.values()][0]!)).toEqual({ user: 7, day: '2026-12-14' });
  });

  it('treats a damaged or foreign value as not skipped', () => {
    const s = memoryStore();
    s.setItem('studyfy.checkinSkip', '{not json');
    expect(isCheckInSkipped(s, 7, '2026-12-14')).toBe(false);
    s.setItem('studyfy.checkinSkip', JSON.stringify({ user: '7', day: '2026-12-14' }));
    expect(isCheckInSkipped(s, 7, '2026-12-14')).toBe(false);
    s.setItem('studyfy.checkinSkip', 'null');
    expect(isCheckInSkipped(s, 7, '2026-12-14')).toBe(false);
  });

  it('is cleared on sign-out or a demo start-over', () => {
    const s = memoryStore();
    rememberCheckInSkip(s, 7, '2026-12-14');
    clearCheckInSkip(s);
    expect(isCheckInSkipped(s, 7, '2026-12-14')).toBe(false);
  });

  it('does nothing without storage or before the account is known', () => {
    expect(isCheckInSkipped(null, 7, '2026-12-14')).toBe(false);
    const s = memoryStore();
    rememberCheckInSkip(s, undefined, '2026-12-14');
    expect(s.raw.size).toBe(0);
    expect(() => rememberCheckInSkip(null, 7, '2026-12-14')).not.toThrow();
    expect(() => clearCheckInSkip(null)).not.toThrow();
  });

  it('survives a storage that refuses to write', () => {
    const s = { ...memoryStore(), setItem: () => { throw new Error('QuotaExceeded'); } };
    expect(() => rememberCheckInSkip(s, 7, '2026-12-14')).not.toThrow();
  });
});
