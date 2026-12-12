import { describe, expect, it } from 'vitest';
import { todayRoom } from './room';
import type { EarlierLog } from './types';

const day = (plannedMin: number, doneMin: number, doneEarlier: EarlierLog[] = []) => ({ plannedMin, doneMin, doneEarlier });

describe('todayRoom', () => {
  it('before anything is logged: planned − done left, the plan day capacity is the limit', () => {
    expect(todayRoom(day(135, 0), 140, 180)).toEqual({ planned: 135, done: 0, left: 135, limit: 140 });
  });

  it('steps logged on the current plan change done and left, not the limit', () => {
    expect(todayRoom(day(145, 45), 180, 240)).toEqual({ planned: 145, done: 45, left: 100, limit: 180 });
  });

  it('after a mid-day update: earlier steps count by the time spent, and that time is added back to the limit', () => {
    // 40-min block logged "partly, 20 min", then the update planned 120 min more into the 120 min of room left.
    const r = todayRoom(day(160, 20, [{ title: 'Statistics problem set 5', outcome: 'PARTIAL', plannedMin: 40, actualMin: 20 }]), 120, 180);
    expect(r).toEqual({ planned: 140, done: 20, left: 120, limit: 140 });
  });

  it('a block that did not happen, then an update, no longer counts as planned', () => {
    const r = todayRoom(day(100, 0, [{ title: 'Chemistry lab report', outcome: 'MISSED', plannedMin: 25, actualMin: 0 }]), 75, 180);
    expect(r).toEqual({ planned: 75, done: 0, left: 75, limit: 75 });
  });

  it('without a plan day, the profile limit is used; without either, there is no limit', () => {
    expect(todayRoom(day(60, 30), undefined, 180).limit).toBe(180);
    expect(todayRoom(day(60, 30), null, null).limit).toBeNull();
    expect(todayRoom(day(60, 30), 0, 180).limit).toBeNull();
  });

  it('never reports negative time left', () => {
    expect(todayRoom(day(60, 75), 120, 180).left).toBe(0);
  });
});
