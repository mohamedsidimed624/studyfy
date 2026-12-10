import type { ReactNode } from 'react';
import { cn } from './cn';

/** Visual + textual marker for protected time (rest days, protected evenings). Colour is never the only signal. */
export function ProtectedBlock({ label, children, className }: { label: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('protected-hatch rounded-md border border-sage/30 px-3 py-2', className)}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-sage">
        <span aria-hidden="true">◐</span>
        {label}
      </p>
      {children && <div className="mt-1 text-sm text-ink">{children}</div>}
    </div>
  );
}
