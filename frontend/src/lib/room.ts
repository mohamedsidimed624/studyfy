import type { TodayView } from './types';

export interface TodayRoom {
  /** Minutes planned today, done included: the room line's "planned". */
  planned: number;
  /** Minutes done today. */
  done: number;
  /** planned − done: "{left} left today". */
  left: number;
  /** The day's limit in minutes, or null when there is none (the room line then draws no tick). */
  limit: number | null;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Today's room line numbers, on one footing. The handoff's mapping (planned − done; limit = the plan day's
 * `capacityMin`, else the profile's daily limit) holds until a step is logged and the plan is updated during the day.
 * After that, two server numbers count differently:
 * - `plannedMin` counts steps logged on an earlier version of the plan at their planned length, although only the
 *   time actually spent was used (the update planned the rest elsewhere);
 * - a plan day's `capacityMin` is already net of the work done when that plan was made (`CapacityModel.capacity`),
 *   so on its own it is the room that was left, not the day's limit.
 * So earlier-version steps count by the time spent, and that same time is added back to the capacity. With nothing
 * logged before the current plan, both corrections are zero and the handoff's mapping is unchanged.
 */
export function todayRoom(
  t: Pick<TodayView, 'plannedMin' | 'doneMin' | 'doneEarlier'>,
  dayCapacityMin: number | null | undefined,
  profileMaxMin: number | null | undefined,
): TodayRoom {
  const earlierPlanned = sum(t.doneEarlier.map((e) => e.plannedMin));
  const earlierSpent = sum(t.doneEarlier.map((e) => e.actualMin));
  const planned = Math.max(0, t.plannedMin - earlierPlanned + earlierSpent);
  const done = Math.max(0, t.doneMin);
  const limit = dayCapacityMin != null ? dayCapacityMin + earlierSpent : (profileMaxMin ?? null);
  return { planned, done, left: Math.max(0, planned - done), limit: limit != null && limit > 0 ? limit : null };
}
