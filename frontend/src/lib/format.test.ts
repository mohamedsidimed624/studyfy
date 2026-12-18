import { describe, expect, it } from 'vitest';
import { duration, hhmm, parseDate, ratioWords, shortDay, todayIso, titleCase } from './format';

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

describe('ratioWords', () => {
  it('says a ratio as a share longer or shorter, to the nearest 5%', () => {
    expect(ratioWords(1.38, 'you estimated')).toBe('about 40% longer than you estimated');
    expect(ratioWords(1.15, 'your estimate')).toBe('about 15% longer than your estimate');
    expect(ratioWords(0.9, 'your estimate')).toBe('about 10% shorter than your estimate');
    expect(ratioWords(1.08, 'you estimated')).toBe('about 10% longer than you estimated');
  });
  it('is "close to" the estimate within 2.5%', () => {
    expect(ratioWords(1.02, 'your estimate')).toBe('close to your estimate');
    expect(ratioWords(1, 'you estimated')).toBe('close to what you estimated');
    expect(ratioWords(0.98, 'you estimated')).toBe('close to what you estimated');
  });
  it('counts times from about twice as long', () => {
    expect(ratioWords(2.04, 'you estimated')).toBe('about twice as long as you estimated');
    expect(ratioWords(2.6, 'your estimate')).toBe('about 2.5 times as long as your estimate');
    expect(ratioWords(1.9, 'your estimate')).toBe('about 90% longer than your estimate');
  });
  it('says nothing for a ratio that cannot be one', () => {
    expect(ratioWords(0, 'your estimate')).toBe('');
    expect(ratioWords(Number.NaN, 'your estimate')).toBe('');
  });
});
