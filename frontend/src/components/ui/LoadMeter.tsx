import { duration } from '../../lib/format';
import { cn } from './cn';

interface Props {
  planned: number;
  capacity: number;
  label?: string;
  compact?: boolean;
}

/** Planned load against the student's own capacity. Never shows more than 100%: the planner never overbooks. */
export function LoadMeter({ planned, capacity, label = 'Planned load', compact }: Props) {
  const pct = capacity > 0 ? Math.min(100, Math.round((planned / capacity) * 100)) : 0;
  const text = capacity > 0 ? `${duration(planned)} of ${duration(capacity)}` : 'No study time';
  return (
    <div className="flex flex-col gap-1">
      {!compact && (
        <div className="flex items-baseline gap-2 text-sm">
          <span className="text-muted">{label}</span>
          <strong className="text-ink">{duration(planned)}</strong>
          <span className="text-muted">of {duration(capacity)} you have</span>
        </div>
      )}
      <div
        role="meter"
        aria-label={`${label}: ${text}`}
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={planned}
        aria-valuetext={text}
        className={cn('overflow-hidden rounded-full bg-line', compact ? 'h-1.5' : 'h-2.5')}
      >
        <div className="h-full rounded-full bg-sage" style={{ width: `${pct}%` }} />
      </div>
      {compact && <span className="text-xs text-muted">{text}</span>}
    </div>
  );
}
