import { duration } from '../../lib/format';
import { cn } from './cn';

/** A planned-but-not-done stretch: a light ink hatch on the sheet. */
const HATCH = 'repeating-linear-gradient(90deg, #c9ceda 0 2px, var(--color-sheet) 2px 5px)';

export interface RoomLineParts {
  /** Width of the done stretch, in % of the bar. */
  donePct: number;
  /** Width of the planned-but-not-done stretch, in % of the bar. */
  restPct: number;
  /** The bar's full scale: the daily limit, or the planned time when there is no limit. */
  max: number;
  /** Minutes done, clamped to the scale. */
  now: number;
  /** Words for screen readers: "45 min done of 2 h 25 min planned; limit 3 h". */
  valueText: string;
  hasLimit: boolean;
}

/** Pure arithmetic for the room line (unit-tested). The planner never overbooks, but out-of-range input is clamped. */
export function roomLineParts(done: number, planned: number, limit?: number | null): RoomLineParts {
  const p = Math.max(0, planned);
  const d = Math.min(Math.max(0, done), p);
  const hasLimit = limit != null && limit > 0;
  const max = hasLimit ? limit : p;
  const pct = (m: number) => (max > 0 ? Math.min(100, (m / max) * 100) : 0);
  const donePct = pct(d);
  const restPct = Math.max(0, pct(p) - donePct);
  const base = `${duration(d)} done of ${duration(p)} planned`;
  return { donePct, restPct, max, now: Math.min(d, max), valueText: hasLimit ? `${base}; limit ${duration(limit)}` : base, hasLimit };
}

/** The bar itself, decorative: the meter's role and words sit on the element that uses it. */
export function RoomBar({ donePct, restPct, hasLimit, size = 'full' }: { donePct: number; restPct: number; hasLimit: boolean; size?: 'full' | 'compact' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex w-full overflow-hidden rounded-[2px] border border-rule-strong bg-sheet',
        size === 'full' ? 'h-3' : 'h-2',
        // The limit: a 2 px ink tick at the right end.
        hasLimit && 'border-r-2 border-r-ink',
      )}
    >
      <span className="h-full bg-ink" style={{ width: `${donePct}%` }} />
      <span className="h-full" style={{ width: `${restPct}%`, backgroundImage: HATCH }} />
    </span>
  );
}

interface Props {
  /** Minutes done today (or on this day). */
  done: number;
  /** Minutes planned, done included. */
  planned: number;
  /** The daily limit in minutes. Without one, the bar's scale is the planned time and no tick is drawn. */
  limit?: number | null;
  /** Accessible name, e.g. "Today's time". */
  label: string;
  /** `full` for Today, `compact` for a Plan day. */
  size?: 'full' | 'compact';
  /** Show the line of words under the bar (on by default). */
  showText?: boolean;
  className?: string;
}

/**
 * The room line (Margin's Vessel line): a bar whose full width is the daily limit. Done is ink, the rest of the
 * planned time a light hatch, the room left is the sheet, and a 2 px ink tick marks the limit. It is a `meter`
 * whose value is the time done, with the whole picture in words.
 */
export function RoomLine({ done, planned, limit, label, size = 'full', showText = true, className }: Props) {
  const parts = roomLineParts(done, planned, limit);
  const p = duration(Math.max(0, planned));
  const lim = parts.hasLimit ? ` · limit ${duration(parts.max)}` : '';
  const text = size === 'full' ? `${duration(Math.min(Math.max(0, done), Math.max(0, planned)))} done · ${p} planned${lim}` : `${p} planned${lim}`;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={parts.max}
        aria-valuenow={parts.now}
        aria-valuetext={parts.valueText}
      >
        <RoomBar donePct={parts.donePct} restPct={parts.restPct} hasLimit={parts.hasLimit} size={size} />
      </div>
      {showText && <p className={cn('text-graphite tabular-nums', size === 'full' ? 'text-[13px] sm:text-sm' : 'text-xs')}>{text}</p>}
    </div>
  );
}
