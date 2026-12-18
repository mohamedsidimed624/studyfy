import { describe, expect, it } from 'vitest';
import { appliesTo, appliesToAll, ownReasons, sharedReason } from './notes';

const AGAIN = "Placed again because an earlier block didn't go as planned — within your limits, nothing doubled up.";
const DUE_THU = 'Due Thu 17 Dec — this leaves 2 days of margin.';
const DUE_SAT = 'Due Sat 19 Dec — this leaves 5 days of margin.';

describe('shared reasons', () => {
  it('finds the reason that several items give (the demo: "placed again" on three steps)', () => {
    expect(sharedReason([[DUE_THU], [AGAIN, DUE_THU], [AGAIN, DUE_SAT], [AGAIN]])).toBe(AGAIN);
  });

  it('is null when every reason is an item’s own', () => {
    expect(sharedReason([[DUE_THU], [DUE_SAT], []])).toBeNull();
  });

  it('counts an item once even if its list repeats a reason', () => {
    expect(sharedReason([[AGAIN, AGAIN], [DUE_THU]])).toBeNull();
  });

  it('prefers the reason on most items, then the one seen first', () => {
    expect(sharedReason([[DUE_THU, AGAIN], [DUE_THU, AGAIN], [AGAIN]])).toBe(AGAIN);
    expect(sharedReason([[DUE_THU, AGAIN], [DUE_THU, AGAIN]])).toBe(DUE_THU);
  });

  it('leaves each item its own reasons, in order, so none is lost', () => {
    expect(ownReasons([AGAIN, DUE_THU], AGAIN)).toEqual([DUE_THU]);
    expect(ownReasons([DUE_SAT], AGAIN)).toEqual([DUE_SAT]);
    expect(ownReasons([AGAIN, DUE_THU], null)).toEqual([AGAIN, DUE_THU]);
  });

  it('names the items a shared reason applies to, counting repeated titles', () => {
    const items = [
      { title: 'Statistics problem set 5', reasons: [DUE_THU] },
      { title: 'Chemistry lab report', reasons: [AGAIN] },
      { title: 'History essay draft', reasons: [AGAIN] },
      { title: 'History essay draft', reasons: [AGAIN, DUE_SAT] },
    ];
    expect(appliesTo(items, AGAIN)).toBe('Chemistry lab report, History essay draft (2 blocks)');
    expect(appliesToAll(items, AGAIN)).toBe(false);
  });

  it('says when a shared reason is on every item, and never for no items', () => {
    const items = [
      { title: 'Chemistry lab report', reasons: [AGAIN] },
      { title: 'History essay draft', reasons: [DUE_SAT, AGAIN] },
    ];
    expect(appliesToAll(items, AGAIN)).toBe(true);
    expect(appliesToAll(items, DUE_SAT)).toBe(false);
    expect(appliesToAll([], AGAIN)).toBe(false);
  });
});
