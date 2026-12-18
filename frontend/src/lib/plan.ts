import { duration } from './format';
import type { DayLoad, PlanBlock } from './types';

/**
 * The date the Plan screen treats as today. In a running demo it is the simulated date (after "Next morning" the
 * plan starts on that morning, while the device's date stays behind); otherwise the device's own date.
 */
export function planToday(demo: { active: boolean; now: string | null } | undefined, deviceToday: string): string {
  return demo?.active && demo.now ? demo.now.slice(0, 10) : deviceToday;
}

/**
 * Phones and tablets: today and the next two days start open; the other days start folded to their heading and
 * room line. When today is not in the plan (an old plan), the plan's first three days.
 */
export function openByDefault(days: readonly DayLoad[], today: string): Set<string> {
  const i = days.findIndex((d) => d.date === today);
  const from = Math.max(0, i);
  return new Set(days.slice(from, from + 3).map((d) => d.date));
}

/** What the desktop week grid needs, and the room it has (CSS px, measured by the page). */
export interface WeekFitInput {
  /**
   * One entry per day. A day off is `null`. A study day gives the narrowest its column can be, with 13 px and with
   * 14 px titles, so that no word in it breaks: its widest title word plus the padding around it, or wider text.
   */
  columns: ReadonlyArray<{ px13: number; px14: number } | null>;
  /** A day off's column. */
  offColumn: number;
  /** The row the page shares with the Notes column, and the gap between the two. */
  row: number;
  gap: number;
  /**
   * The Notes column: whether it shows now; whether it can show in this view at this width; its usual width; and the
   * narrowest it may become to give the grid room.
   */
  notes: { open: boolean; possible: boolean; usual: number; min: number };
  /**
   * The root font size ÷ 16 (default 1): with larger text, the share from which titles are 14 px grows with it
   * (TITLE_14_FROM is in px at a 16 px root).
   */
  scale?: number;
}

export interface WeekFit {
  /** `rows` when, even beside the narrowest Notes column, seven columns can't keep every word whole. */
  layout: 'grid' | 'rows';
  /** 14 px titles when an even share gives every study column at least 104 px and the words fit; otherwise 13 px. */
  titlePx: 13 | 14;
  /** Each day's minimum column width at that title size (a day off: `offColumn`). */
  columns: number[];
  /** The Notes column's width when it has to narrow so the grid keeps its words whole; `null` keeps its usual width. */
  notesWidth: number | null;
}

/** From this even share of the week's width, grid titles are 14 px: a 96 px line inside the column's padding. */
export const TITLE_14_FROM = 104;

/**
 * Whether the week fits as seven columns with every title word whole, at which title size, and how wide the Notes
 * column may stay. Whether to use rows is decided as if the Notes column were open (at its narrowest), so picking a
 * block never swaps the grid for rows; the title size and the Notes width follow what shows now.
 */
export function weekFit({ columns, offColumn, row, gap, notes, scale = 1 }: WeekFitInput): WeekFit {
  const study = columns.filter((c) => c !== null);
  const off = (columns.length - study.length) * offColumn;
  const need = (px: 13 | 14) => off + study.reduce((sum, c) => sum + (px === 13 ? c.px13 : c.px14), 0);
  // The grid's width now (beside the Notes column at its usual width, if it shows), and at most.
  const now = notes.open ? row - gap - notes.usual : row;
  const most = notes.possible ? row - gap - notes.min : row;
  const share = study.length > 0 ? (now - off) / study.length : Infinity;
  const titlePx = share >= TITLE_14_FROM * scale && need(14) <= now ? 14 : 13;
  const widths = columns.map((c) => (c === null ? offColumn : titlePx === 13 ? c.px13 : c.px14));
  if (need(13) > most) return { layout: 'rows', titlePx, columns: widths, notesWidth: null };
  const notesWidth = notes.open && need(titlePx) > now ? Math.floor(row - gap - need(titlePx)) : null;
  return { layout: 'grid', titlePx, columns: widths, notesWidth };
}

/**
 * The block the Notes column explains before the student picks one (from 1440 px): the first study block still
 * planned, from today on, by date and start time. None when nothing is left to do.
 */
export function firstUpcoming(blocks: readonly PlanBlock[], today: string): PlanBlock | null {
  return (
    blocks
      .filter((b) => b.kind !== 'BREAK' && b.status === 'PLANNED' && b.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))[0] ?? null
  );
}

/** A study day is "near its limit" from this share of it: the only days whose load is drawn as a bar. */
export const NEAR_LIMIT = 0.95;

export interface DayLoadView {
  plannedMin: number;
  /** This day's limit when it differs from the usual one (a lighter day, today's time already gone); else `null`. */
  ownLimit: number | null;
  near: boolean;
  /** "2 h 20 min planned", "3 h planned · limit 2 h"; empty when nothing is planned (the day says "Free"). */
  words: string;
}

/**
 * The week's loads in words: the usual daily limit once (the most common limit among study days, ties going to the
 * larger), and for each study day what is planned, its own limit only when it differs, and whether it is near it.
 * `allNear`: two or more days have work and every one of them is near its limit (a full week), which the screen says
 * once instead of marking each day.
 */
export function dayLoads(days: readonly DayLoad[]): { usualLimit: number | null; allNear: boolean; byDate: Map<string, DayLoadView> } {
  const study = days.filter((d) => d.status === 'STUDY');
  const count = new Map<number, number>();
  for (const d of study) if (d.capacityMin > 0) count.set(d.capacityMin, (count.get(d.capacityMin) ?? 0) + 1);
  let usualLimit: number | null = null;
  for (const [limit, n] of count) {
    const best = usualLimit === null ? 0 : (count.get(usualLimit) ?? 0);
    if (n > best || (n === best && usualLimit !== null && limit > usualLimit)) usualLimit = limit;
  }
  const byDate = new Map<string, DayLoadView>();
  for (const d of study) {
    const planned = Math.max(0, d.plannedMin);
    const ownLimit = d.capacityMin > 0 && d.capacityMin !== usualLimit ? d.capacityMin : null;
    const near = d.capacityMin > 0 && planned >= NEAR_LIMIT * d.capacityMin;
    const words = planned > 0 ? `${duration(planned)} planned${ownLimit !== null ? ` · limit ${duration(ownLimit)}` : ''}` : '';
    byDate.set(d.date, { plannedMin: planned, ownLimit, near, words });
  }
  const busy = [...byDate.values()].filter((v) => v.plannedMin > 0);
  return { usualLimit, allNear: busy.length >= 2 && busy.every((v) => v.near), byDate };
}
