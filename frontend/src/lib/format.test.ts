import { describe, expect, it } from 'vitest';
import { duration, hhmm, parseDate, shortDay, todayIso, titleCase } from './format';

describe('duration', () => {
  it('formats minutes, hours and mixed values', () => {
    expect(duration(45)).toBe('45 min');
    expect(duration(60)).toBe('1 h');
    expect(duration(150)).toBe('2 h 30 min');
    expect(duration(0)).toBe('0 min');
  });
  it('never shows negative or fractional minutes', () => {
    expect(duration(-10)).toBe('0 min');
    expect(duration(89.6)).toBe('1 h 30 min');
  });
});

describe('dates', () => {
  it('parses ISO dates as local calendar days, not UTC midnight', () => {
    const d = parseDate('2026-12-14');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 14]);
  });
  it('round-trips through todayIso', () => {
    expect(todayIso(parseDate('2026-01-05'))).toBe('2026-01-05');
  });
  it('labels days in English short form', () => {
    expect(shortDay('2026-12-14')).toBe('Mon 14 Dec');
  });
  it('trims server times to hh:mm', () => {
    expect(hhmm('21:00:00')).toBe('21:00');
  });
  it('title-cases enum names', () => {
    expect(titleCase('READING')).toBe('Reading');
  });
});
