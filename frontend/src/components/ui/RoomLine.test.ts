import { describe, expect, it } from 'vitest';
import { roomLineParts } from './RoomLine';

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
});
