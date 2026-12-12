import type { Goal, Task } from './types';

/**
 * The goal a step serves, as words for "For: ‹goal›". Uses only data the page already reads: `/api/tasks` (split
 * steps carry their parent's goal) and `/api/goals`. A goal counts only while it isn't archived, the same rule the
 * planner uses. Returns null for breaks (no task), unlinked tasks, archived or missing goals, and while either list
 * is still loading or failed to load, so the page then simply shows no goal line.
 */
export function goalTitleFor(
  taskId: number | null | undefined,
  tasks: readonly Task[] | undefined,
  goals: readonly Goal[] | undefined,
): string | null {
  if (taskId == null || !tasks || !goals) return null;
  const goalId = tasks.find((t) => t.id === taskId)?.goalId;
  if (goalId == null) return null;
  const goal = goals.find((g) => g.id === goalId);
  return goal && !goal.archived ? goal.title : null;
}
