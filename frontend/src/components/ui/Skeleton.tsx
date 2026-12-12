import { cn } from './cn';

/** Ruled lines (DESIGN_SYSTEM §2.3 skeleton ground #ECE8DF), 12 px tall every 26 px. Static: no pulse, no shimmer. */
const LINES = 'repeating-linear-gradient(to bottom, #ece8df 0 12px, transparent 12px 26px)';

export function Skeleton({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <div role="status" aria-label={label} className={cn('min-h-3 rounded-[2px]', className)} style={{ backgroundImage: LINES }}>
      <span className="sr-only">{label}…</span>
    </div>
  );
}
