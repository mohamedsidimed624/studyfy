/**
 * Reasons shared by several items (Today's steps, a replan group's changes) are shown once, not on every item.
 * Pure functions on reason texts; the screens decide where the shared note sits.
 */

/**
 * The reason two or more items share: the one found in the most items (each item counted once), ties going to the
 * one that appears first. `null` when no reason is on two items.
 */
export function sharedReason(items: readonly (readonly string[])[]): string | null {
  const count = new Map<string, number>();
  const order: string[] = [];
  for (const reasons of items) {
    for (const r of new Set(reasons)) {
      if (!count.has(r)) order.push(r);
      count.set(r, (count.get(r) ?? 0) + 1);
    }
  }
  let best: string | null = null;
  for (const r of order) {
    if ((count.get(r) ?? 0) >= 2 && (best === null || (count.get(r) ?? 0) > (count.get(best) ?? 0))) best = r;
  }
  return best;
}

/** An item's reasons once the shared one is shown elsewhere: the same list, in order, without it. */
export function ownReasons(reasons: readonly string[], shared: string | null): string[] {
  return shared === null ? [...reasons] : reasons.filter((r) => r !== shared);
}

/**
 * The items a shared reason applies to, by title, in order: "Chemistry lab report, History essay draft (2 blocks)".
 * An item whose title comes again is counted, not repeated.
 */
export function appliesTo(items: readonly { title: string; reasons: readonly string[] }[], shared: string): string {
  const titles = new Map<string, number>();
  for (const i of items) if (i.reasons.includes(shared)) titles.set(i.title, (titles.get(i.title) ?? 0) + 1);
  return [...titles].map(([t, n]) => (n > 1 ? `${t} (${n} blocks)` : t)).join(', ');
}

/** True when every item carries the shared reason: the screen can say "all your steps" instead of listing them. */
export function appliesToAll(items: readonly { reasons: readonly string[] }[], shared: string): boolean {
  return items.length > 0 && items.every((i) => i.reasons.includes(shared));
}
