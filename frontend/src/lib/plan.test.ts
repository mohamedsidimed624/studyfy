import { describe, expect, it } from 'vitest';
import { dayLoads, firstUpcoming, openByDefault, planToday, weekFit } from './plan';
import type { DayLoad, PlanBlock } from './types';

const day = (date: string): DayLoad => ({ date, capacityMin: 140, plannedMin: 140, status: 'STUDY', lowEnergy: false });
const week = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'].map(day);

let nextId = 1;
const block = (date: string, start: string, over: Partial<PlanBlock> = {}): PlanBlock => ({
  id: nextId++, taskId: 1, title: 'Task', date, start, end: start, minutes: 40, kind: 'WORK', status: 'PLANNED', reasons: [], ...over,
});

describe('planToday', () => {
  it('uses the simulated date while a demo runs', () => {
    expect(planToday({ active: true, now: '2026-12-14T09:00:00' }, '2026-12-12')).toBe('2026-12-14');
  });

  it("uses the device's date otherwise", () => {
    expect(planToday({ active: false, now: '2026-12-14T09:00:00' }, '2026-12-12')).toBe('2026-12-12');
    expect(planToday({ active: true, now: null }, '2026-12-12')).toBe('2026-12-12');
    expect(planToday(undefined, '2026-12-12')).toBe('2026-12-12');
  });
});

describe('openByDefault', () => {
  it('opens today and the next two days', () => {
    expect([...openByDefault(week, '2026-12-14')]).toEqual(['2026-12-14', '2026-12-15', '2026-12-16']);
  });

  it('near the end of the plan, opens what is left', () => {
    expect([...openByDefault(week, '2026-12-18')]).toEqual(['2026-12-18']);
  });

  it('when today is not in the plan, opens its first three days', () => {
    expect([...openByDefault(week, '2026-12-20')]).toEqual(['2026-12-12', '2026-12-13', '2026-12-14']);
    expect([...openByDefault([], '2026-12-20')]).toEqual([]);
  });
});

describe('weekFit', () => {
  // The long-word test week: Sunday off, Monday–Friday with "Thermodynamics", "Microeconomics", "Microeconomics",
  // "Mathematics" and "Thermodynamics" as their widest words, Saturday off (column widths measured in Source Sans 3).
  const longWeek = [null, { px13: 117, px14: 125 }, { px13: 110, px14: 117 }, { px13: 110, px14: 117 }, { px13: 91, px14: 97 }, { px13: 117, px14: 125 }, null];
  const notes = (open: boolean, usual: number) => ({ open, possible: true, usual, min: 184 });

  it('keeps 14 px titles and the usual Notes width when the week has room (1440 px)', () => {
    expect(weekFit({ columns: longWeek, offColumn: 44, row: 1144, gap: 40, notes: notes(true, 346) })).toEqual({
      layout: 'grid', titlePx: 14, columns: [44, 125, 117, 117, 97, 125, 44], notesWidth: null,
    });
  });

  it('narrows the open Notes column just enough to keep every word whole (1180 px)', () => {
    const fit = weekFit({ columns: longWeek, offColumn: 44, row: 884, gap: 40, notes: notes(true, 283) });
    expect(fit).toEqual({ layout: 'grid', titlePx: 13, columns: [44, 117, 110, 110, 91, 117, 44], notesWidth: 211 });
    // With a 15 px classic scrollbar (Chromium on Windows) the row is 869 px: still the grid, beside a 196 px Notes column.
    expect(weekFit({ columns: longWeek, offColumn: 44, row: 869, gap: 40, notes: notes(true, 283) }).notesWidth).toBe(196);
  });

  it('leaves a closed Notes column alone and uses the room it leaves (1180 px before a pick)', () => {
    expect(weekFit({ columns: longWeek, offColumn: 44, row: 884, gap: 40, notes: notes(false, 283) })).toMatchObject({
      layout: 'grid', titlePx: 14, notesWidth: null,
    });
  });

  it('keeps the usual Notes width and 13 px titles in narrow columns when short words fit', () => {
    const shortWeek = [{ px13: 77, px14: 81 }, { px13: 77, px14: 81 }, { px13: 77, px14: 81 }, { px13: 70, px14: 74 }, { px13: 70, px14: 74 }, { px13: 70, px14: 74 }, null];
    expect(weekFit({ columns: shortWeek, offColumn: 44, row: 884, gap: 40, notes: notes(true, 283) })).toMatchObject({
      layout: 'grid', titlePx: 13, notesWidth: null,
    });
  });

  it('uses the day rows when seven columns cannot keep the words whole', () => {
    const sevenLong = Array.from({ length: 7 }, () => ({ px13: 117, px14: 125 }));
    // Beside even the narrowest Notes column (1180 px): decided as if it were open, so a pick never swaps layouts.
    expect(weekFit({ columns: sevenLong, offColumn: 44, row: 884, gap: 40, notes: notes(false, 283) })).toMatchObject({ layout: 'rows', notesWidth: null });
    // Without a Notes column (1024 px).
    expect(weekFit({ columns: sevenLong, offColumn: 44, row: 728, gap: 0, notes: { open: false, possible: false, usual: 0, min: 0 } }).layout).toBe('rows');
    // The long-word week still fits there, at 14 px.
    expect(weekFit({ columns: longWeek, offColumn: 44, row: 728, gap: 0, notes: { open: false, possible: false, usual: 0, min: 0 } })).toMatchObject({ layout: 'grid', titlePx: 14 });
  });
});

describe('firstUpcoming', () => {
  it('is the first planned study block from today on, by date and start', () => {
    const later = block('2026-12-15', '09:00:00');
    const first = block('2026-12-14', '10:30:00');
    const earlierSameDay = block('2026-12-14', '09:00:00', { status: 'DONE' });
    const past = block('2026-12-12', '09:00:00');
    const brk = block('2026-12-14', '09:40:00', { kind: 'BREAK' });
    expect(firstUpcoming([later, past, brk, earlierSameDay, first], '2026-12-14')).toBe(first);
  });

  it('skips breaks and logged blocks, and is null when nothing is left', () => {
    expect(firstUpcoming([block('2026-12-14', '09:00:00', { status: 'MISSED' }), block('2026-12-14', '09:40:00', { kind: 'BREAK' })], '2026-12-14')).toBeNull();
    expect(firstUpcoming([], '2026-12-14')).toBeNull();
  });
});

describe('weekFit with larger text', () => {
  it('needs a wider share for 14 px titles as the root font grows', () => {
    const columns = Array.from({ length: 7 }, () => ({ px13: 80, px14: 86 }));
    const input = { columns, offColumn: 44, row: 7 * 110, gap: 40, notes: { open: false, possible: false, usual: 0, min: 0 } };
    expect(weekFit(input).titlePx).toBe(14);
    expect(weekFit({ ...input, scale: 1.25 }).titlePx).toBe(13);
  });
});

describe('dayLoads', () => {
  const day = (date: string, plannedMin: number, capacityMin: number, status: DayLoad['status'] = 'STUDY'): DayLoad =>
    ({ date, plannedMin, capacityMin, status, lowEnergy: false });

  it('states the usual limit once and only the days that differ', () => {
    const { usualLimit, allNear, byDate } = dayLoads([
      day('2026-12-14', 140, 140), day('2026-12-15', 120, 180), day('2026-12-16', 180, 180),
      day('2026-12-17', 0, 180), day('2026-12-18', 60, 180), day('2026-12-19', 0, 0, 'REST_DAY'),
    ]);
    expect(usualLimit).toBe(180);
    expect(byDate.get('2026-12-14')).toEqual({ plannedMin: 140, ownLimit: 140, near: true, words: '2 h 20 min planned · limit 2 h 20 min' });
    expect(byDate.get('2026-12-15')).toEqual({ plannedMin: 120, ownLimit: null, near: false, words: '2 h planned' });
    expect(byDate.get('2026-12-16')?.near).toBe(true);
    expect(byDate.get('2026-12-17')?.words).toBe('');
    expect(byDate.has('2026-12-19')).toBe(false);
    expect(allNear).toBe(false);
  });

  it('says a week is full when every day with work is near its limit (two days at least)', () => {
    expect(dayLoads([day('a', 140, 140), day('b', 180, 180), day('c', 0, 180), day('d', 0, 0, 'REST_DAY')]).allNear).toBe(true);
    expect(dayLoads([day('a', 140, 140), day('b', 0, 180)]).allNear).toBe(false);
  });

  it('marks a day near its limit from 95 %, and over it too', () => {
    const { byDate } = dayLoads([day('a', 171, 180), day('b', 170, 180), day('c', 200, 180)]);
    expect([byDate.get('a')?.near, byDate.get('b')?.near, byDate.get('c')?.near]).toEqual([true, false, true]);
  });

  it('breaks a tie between limits towards the larger, and has none without study days', () => {
    expect(dayLoads([day('a', 0, 120), day('b', 0, 180)]).usualLimit).toBe(180);
    expect(dayLoads([day('a', 0, 0, 'REST_DAY')]).usualLimit).toBeNull();
  });
});
