import { describe, expect, it } from 'vitest';
import { roomLineParts, roomLineWords } from './RoomLine';

describe('roomLineParts', () => {
  it('scales done and planned to the daily limit and says it in words', () => {
    const p = roomLineParts(45, 145, 180);
    expect(p.max).toBe(180);
    expect(p.now).toBe(45);
    expect(p.donePct).toBeCloseTo(25);
    expect(p.restPct).toBeCloseTo((100 * 100) / 180);
    expect(p.hasLimit).toBe(true);
    expect(p.valueText).toBe('45 min done of 2 h 25 min planned; limit 3 h');
  });

  it('without a limit, the planned time is the scale and no limit is mentioned', () => {
    for (const limit of [undefined, null, 0]) {
      const p = roomLineParts(30, 60, limit);
      expect(p.max).toBe(60);
      expect(p.hasLimit).toBe(false);
      expect(p.donePct).toBeCloseTo(50);
      expect(p.restPct).toBeCloseTo(50);
      expect(p.valueText).toBe('30 min done of 1 h planned');
    }
  });

  it('an empty day draws nothing and divides by nothing', () => {
    const p = roomLineParts(0, 0, null);
    expect([p.donePct, p.restPct, p.max, p.now]).toEqual([0, 0, 0, 0]);
    expect(p.valueText).toBe('0 min done of 0 min planned');
  });

  it('clamps out-of-range input instead of drawing past the limit', () => {
    const over = roomLineParts(90, 60, 120); // more done than planned
    expect(over.now).toBe(60);
    expect(over.donePct).toBeCloseTo(50);
    expect(over.restPct).toBe(0);

    const overbooked = roomLineParts(0, 200, 180); // the planner never does this; the bar still stops at the tick
    expect(overbooked.donePct + overbooked.restPct).toBeCloseTo(100);

    const negative = roomLineParts(-10, -5, 60);
    expect([negative.donePct, negative.restPct, negative.now]).toEqual([0, 0, 0]);
  });

  it('a Plan day measures the planned time against its limit, unclamped, in words', () => {
    const p = roomLineParts(0, 140, 140, 'planned');
    expect([p.now, p.max, p.hasLimit]).toEqual([140, 140, true]);
    expect(p.donePct).toBe(0);
    expect(p.restPct).toBeCloseTo(100);
    expect(p.valueText).toBe('2 h 20 min planned; limit 2 h 20 min');

    const light = roomLineParts(0, 95, 180, 'planned');
    expect(light.now).toBe(95);
    expect(light.restPct).toBeCloseTo((95 * 100) / 180);

    // Never produced by the planner: the bar stops at the tick, but the value says the day is over its limit.
    const overbooked = roomLineParts(0, 200, 180, 'planned');
    expect(overbooked.now).toBe(200);
    expect(overbooked.now > overbooked.max).toBe(true);
    expect(overbooked.donePct + overbooked.restPct).toBeCloseTo(100);
  });

  it('a Plan day with no time at all says so, like the meter it replaces', () => {
    const none = roomLineParts(0, 0, 0, 'planned');
    expect([none.now, none.max, none.hasLimit]).toEqual([0, 0, false]);
    expect(none.valueText).toBe('No study time');
    // A day with no time but something planned on it (never planned so) reads as over its limit.
    const noTime = roomLineParts(0, 30, 0, 'planned');
    expect(noTime.valueText).toBe('30 min planned');
    expect([noTime.now, noTime.max]).toEqual([30, 0]);
    expect(noTime.restPct).toBeCloseTo(100);
    // Without any limit given, the planned time is the scale.
    expect(roomLineParts(0, 30, undefined, 'planned').max).toBe(30);
  });
});

describe('roomLineWords', () => {
  it('Today: done, planned and the limit', () => {
    expect(roomLineWords(45, 145, 180)).toBe('45 min done · 2 h 25 min planned · limit 3 h');
    expect(roomLineWords(30, 90, null)).toBe('30 min done · 1 h 30 min planned');
    expect(roomLineWords(200, 90, 180)).toBe('1 h 30 min done · 1 h 30 min planned · limit 3 h');
  });

  it('a compact or Plan day: planned and the limit ("{planned} planned · limit {capacity}")', () => {
    expect(roomLineWords(0, 95, 120, 'done', 'compact')).toBe('1 h 35 min planned · limit 2 h');
    expect(roomLineWords(0, 140, 140, 'planned')).toBe('2 h 20 min planned · limit 2 h 20 min');
    expect(roomLineWords(0, 0, 140, 'planned')).toBe('0 min planned · limit 2 h 20 min');
    expect(roomLineWords(0, 0, 0, 'planned')).toBe('No study time');
  });
});
