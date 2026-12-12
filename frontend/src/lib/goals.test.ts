import { describe, expect, it } from 'vitest';
import { goalTitleFor } from './goals';
import type { Goal, Task } from './types';

const goal = (id: number, title: string, archived = false): Goal =>
  ({ id, title, horizon: 'TERM', importance: 3, reason: null, parentGoalId: null, archived });
const task = (id: number, goalId: number | null, parentTaskId: number | null = null): Task => ({
  id, title: `Task ${id}`, type: 'OTHER', dueDate: null, importance: 3, estimateMin: 60, status: 'TODO',
  goalId, parentTaskId, firstStep: null, ifThenCue: null, position: 0,
});

const goals = [goal(1, 'Pass Statistics 201 with a B+'), goal(2, 'An old goal', true)];
const tasks = [
  task(10, 1),
  // A split step: the server copies the parent's goal onto it.
  task(11, 1, 10),
  task(12, null),
  task(13, 2),
  task(14, 99),
];

describe('goalTitleFor', () => {
  it('names the goal of a linked task', () => {
    expect(goalTitleFor(10, tasks, goals)).toBe('Pass Statistics 201 with a B+');
  });

  it('names the goal of a split step', () => {
    expect(goalTitleFor(11, tasks, goals)).toBe('Pass Statistics 201 with a B+');
  });

  it('returns null for a task with no goal', () => {
    expect(goalTitleFor(12, tasks, goals)).toBeNull();
  });

  it('returns null when the goal is archived', () => {
    expect(goalTitleFor(13, tasks, goals)).toBeNull();
  });

  it('returns null when the goal or the task is missing', () => {
    expect(goalTitleFor(14, tasks, goals)).toBeNull();
    expect(goalTitleFor(404, tasks, goals)).toBeNull();
  });

  it('returns null without a task id (a break)', () => {
    expect(goalTitleFor(null, tasks, goals)).toBeNull();
    expect(goalTitleFor(undefined, tasks, goals)).toBeNull();
  });

  it('returns null while either list is loading or failed', () => {
    expect(goalTitleFor(10, undefined, goals)).toBeNull();
    expect(goalTitleFor(10, tasks, undefined)).toBeNull();
  });
});
