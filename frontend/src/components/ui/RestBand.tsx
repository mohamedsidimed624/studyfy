import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * Protected time (rest days, protected evenings, breaks): a sage hatch inside a 1 px sage border. Its words sit on
 * small sheet chips, so text is never drawn on the stripes. Colour is never the only signal: the label says it.
 */
export function RestBand({ label, children, className }: { label: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('protected-hatch flex flex-col items-start gap-1 rounded-md border border-sage px-3 py-2.5', className)}>
      <p className="rounded-[3px] bg-sheet px-1.5 text-sm font-semibold text-sage">{label}</p>
      {children && <div className="rounded-[3px] bg-sheet px-1.5 text-sm text-ink">{children}</div>}
    </div>
  );
}
