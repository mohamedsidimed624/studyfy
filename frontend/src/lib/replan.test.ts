import { describe, expect, it } from 'vitest';
import { duration, hhmm, longDay, shortDay } from './format';
import { changeLine, changeSpoken, changeText, stillTrue } from './replan';
import type { ChangeKind, PlanChange, PlanLimits } from './types';

const change = (kind: ChangeKind, over: Partial<PlanChange> = {}): PlanChange => ({
  kind, taskId: 1, title: 'Statistics problem set 5',
  fromDate: '2026-12-14', fromStart: '09:45:00', toDate: '2026-12-14', toStart: '09:00:00',
  fromMinutes: null, minutes: 40, reasons: [], ...over,
});

// The dialog's one-line text before the tracked-change styling (ReplanDialog at c6d61b2), kept here as the reference.
const slot = (date: string | null, start: string | null) => (date ? `${shortDay(date)}${start ? `, ${hhmm(start)}` : ''}` : '');
function before(c: PlanChange): string {
  switch (c.kind) {
    case 'MOVED': return `${slot(c.fromDate, c.fromStart)} → ${slot(c.toDate, c.toStart)}`;
    case 'NEW_LENGTH': return `${slot(c.toDate, c.toStart)}: ${c.fromMinutes != null ? `${duration(c.fromMinutes)} → ` : 'now '}${duration(c.minutes)}`;
    case 'MORE_TIME': return `${duration(c.minutes)} more, starting ${slot(c.toDate, c.toStart)}`;
    case 'SHORTER_BLOCKS': return `In shorter blocks, starting ${slot(c.toDate, c.toStart)}`;
    case 'STARTER_ADDED': return `Begins with a 10-minute first step on ${slot(c.toDate, c.toStart)}`;
    case 'ADDED': return `${duration(c.minutes)} planned, starting ${slot(c.toDate, c.toStart)}`;
    case 'DEFERRED': return c.reasons.some((r) => r.code === 'ESTIMATE_USED_UP')
      ? 'No more time planned: its estimate is used up'
      : `${duration(c.minutes)} doesn't fit this week within your limits`;
    case 'REMOVED': return `${duration(c.minutes)} no longer needed`;
    case 'LIGHTER_DAY': return `${c.toDate ? longDay(c.toDate) : 'Today'}: ${duration(c.minutes)} less planned`;
  }
}

describe('changeLine / changeText', () => {
  const cases: PlanChange[] = [
    change('MOVED'),
    change('MOVED', { fromDate: null, fromStart: null }),
    change('NEW_LENGTH', { fromMinutes: 25, minutes: 15 }),
    change('NEW_LENGTH', { fromMinutes: null, minutes: 15 }),
    change('MORE_TIME'), change('SHORTER_BLOCKS', { minutes: 80 }), change('STARTER_ADDED'), change('ADDED', { fromDate: null, fromStart: null }),
    change('DEFERRED', { fromDate: null, fromStart: null, toDate: null, toStart: null, minutes: 45 }),
    change('DEFERRED', { reasons: [{ code: 'ESTIMATE_USED_UP', text: '…' }] }),
    change('REMOVED'), change('LIGHTER_DAY', { title: 'A lighter day', toStart: null, minutes: 45 }),
    change('LIGHTER_DAY', { toDate: null, toStart: null }),
  ];

  it('joins back into exactly the sentence the dialog showed before, for every kind', () => {
    for (const c of cases) expect(changeText(c)).toBe(before(c));
  });

  it('MOVED is a tracked change from the old slot to the new one', () => {
    expect(changeLine(change('MOVED'))).toEqual({ tracked: true, lead: null, was: 'Mon 14 Dec, 09:45', now: 'Mon 14 Dec, 09:00' });
  });

  it('NEW_LENGTH keeps the slot as a lead and tracks the length; without an old length it stays a sentence', () => {
    expect(changeLine(change('NEW_LENGTH', { fromMinutes: 25, minutes: 15 })))
      .toEqual({ tracked: true, lead: 'Mon 14 Dec, 09:00', was: '25 min', now: '15 min' });
    expect(changeLine(change('NEW_LENGTH', { fromMinutes: null, minutes: 15 }))).toEqual({ tracked: false, text: 'Mon 14 Dec, 09:00: now 15 min' });
  });

  it('every other kind keeps its sentence', () => {
    for (const k of ['MORE_TIME', 'SHORTER_BLOCKS', 'STARTER_ADDED', 'ADDED', 'DEFERRED', 'REMOVED', 'LIGHTER_DAY'] as ChangeKind[]) {
      expect(changeLine(change(k)).tracked).toBe(false);
    }
  });

  it('a screen reader hears "was …, now …"', () => {
    const moved = changeLine(change('MOVED'));
    const length = changeLine(change('NEW_LENGTH', { fromMinutes: 25, minutes: 15 }));
    if (!moved.tracked || !length.tracked) throw new Error('expected tracked changes');
    expect(changeSpoken(moved)).toBe('was Mon 14 Dec, 09:45, now Mon 14 Dec, 09:00');
    expect(changeSpoken(length)).toBe('Mon 14 Dec, 09:00: was 25 min, now 15 min');
  });
});

describe('stillTrue', () => {
  const limits = (over: Partial<PlanLimits> = {}): PlanLimits => ({
    studyDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'], restDays: ['SUNDAY'],
    weeklyMinutes: 840, maxMinutesPerDay: 180, sessionLengthMin: 50, preferredWindow: 'MORNING', noStudyAfter: '21:00:00', ...over,
  });

  it('the demo week: the daily limit, the cut-off and the rest day', () => {
    expect(stillTrue(limits())).toEqual(['No day goes over 3 h', 'Nothing after 21:00', 'Sunday stays free']);
  });

  it('rest days in week order, joined with "and"', () => {
    expect(stillTrue(limits({ restDays: ['SUNDAY', 'SATURDAY'] }))[2]).toBe('Saturday and Sunday stay free');
    expect(stillTrue(limits({ restDays: ['SUNDAY', 'WEDNESDAY', 'SATURDAY'] }))[2]).toBe('Wednesday, Saturday and Sunday stay free');
  });

  it('leaves out what is not set', () => {
    expect(stillTrue(limits({ noStudyAfter: null, restDays: [] }))).toEqual(['No day goes over 3 h']);
    expect(stillTrue(limits({ maxMinutesPerDay: 150, noStudyAfter: null, restDays: [] }))).toEqual(['No day goes over 2 h 30 min']);
    expect(stillTrue(limits({ maxMinutesPerDay: 0, noStudyAfter: null, restDays: [] }))).toEqual([]);
  });
});
