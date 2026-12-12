import { duration, hhmm, longDay, shortDay, titleCase } from './format';
import type { DayOfWeek, PlanChange, PlanLimits } from './types';

const slot = (date: string | null, start: string | null) => (date ? `${shortDay(date)}${start ? `, ${hhmm(start)}` : ''}` : '');

/**
 * One proposed change as words. `tracked` is a before → after pair (shown struck-through → new, and read out as
 * "was …, now …"), with an optional lead such as the slot of a block whose length changes. Other changes keep
 * their one sentence. `changeText` joins the parts back into the sentence the dialog has always shown.
 */
export type ChangeLine =
  | { tracked: true; lead: string | null; was: string; now: string }
  | { tracked: false; text: string };

export function changeLine(c: PlanChange): ChangeLine {
  switch (c.kind) {
    case 'MOVED': {
      const was = slot(c.fromDate, c.fromStart);
      const now = slot(c.toDate, c.toStart);
      return was ? { tracked: true, lead: null, was, now } : { tracked: false, text: ` → ${now}` };
    }
    case 'NEW_LENGTH': return c.fromMinutes != null
      ? { tracked: true, lead: slot(c.toDate, c.toStart), was: duration(c.fromMinutes), now: duration(c.minutes) }
      : { tracked: false, text: `${slot(c.toDate, c.toStart)}: now ${duration(c.minutes)}` };
    case 'MORE_TIME': return { tracked: false, text: `${duration(c.minutes)} more, starting ${slot(c.toDate, c.toStart)}` };
    case 'SHORTER_BLOCKS': return { tracked: false, text: `In shorter blocks, starting ${slot(c.toDate, c.toStart)}` };
    case 'STARTER_ADDED': return { tracked: false, text: `Begins with a 10-minute first step on ${slot(c.toDate, c.toStart)}` };
    case 'ADDED': return { tracked: false, text: `${duration(c.minutes)} planned, starting ${slot(c.toDate, c.toStart)}` };
    case 'DEFERRED': return {
      tracked: false,
      text: c.reasons.some((r) => r.code === 'ESTIMATE_USED_UP')
        ? 'No more time planned: its estimate is used up'
        : `${duration(c.minutes)} doesn't fit this week within your limits`,
    };
    case 'REMOVED': return { tracked: false, text: `${duration(c.minutes)} no longer needed` };
    case 'LIGHTER_DAY': return { tracked: false, text: `${c.toDate ? longDay(c.toDate) : 'Today'}: ${duration(c.minutes)} less planned` };
  }
}

/** The change as one line of text, exactly as before the tracked-change styling. */
export function changeText(c: PlanChange): string {
  const line = changeLine(c);
  if (!line.tracked) return line.text;
  return `${line.lead ? `${line.lead}: ` : ''}${line.was} → ${line.now}`;
}

/** What a screen reader hears for a tracked change: "was …, now …" (with the lead first, if there is one). */
export function changeSpoken(line: Extract<ChangeLine, { tracked: true }>): string {
  return `${line.lead ? `${line.lead}: ` : ''}was ${line.was}, now ${line.now}`;
}

const WEEK: DayOfWeek[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

/**
 * "Still true after this change": only limits the planner always keeps, read from the proposal's own limits.
 * The daily limit, the no-study-after time (if set) and the rest days (if any), in week order.
 */
export function stillTrue(limits: PlanLimits): string[] {
  const out: string[] = [];
  if (limits.maxMinutesPerDay > 0) out.push(`No day goes over ${duration(limits.maxMinutesPerDay)}`);
  if (limits.noStudyAfter) out.push(`Nothing after ${hhmm(limits.noStudyAfter)}`);
  const rest = WEEK.filter((d) => limits.restDays.includes(d)).map(titleCase);
  if (rest.length === 1) out.push(`${rest[0]} stays free`);
  else if (rest.length > 1) out.push(`${rest.slice(0, -1).join(', ')} and ${rest[rest.length - 1]} stay free`);
  return out;
}
