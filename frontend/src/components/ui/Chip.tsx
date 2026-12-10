import type { ReactNode } from 'react';
import { cn } from './cn';

/** A short tag. Pass `wrap` for free text (a goal title, say) so it wraps on narrow screens instead of overflowing. */
export function Chip({ children, tone = 'neutral', wrap = false }: { children: ReactNode; tone?: 'neutral' | 'sage' | 'amber' | 'accent'; wrap?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-fit w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        wrap ? 'max-w-full whitespace-normal break-words' : 'whitespace-nowrap',
        tone === 'neutral' && 'border border-line bg-surface text-muted',
        tone === 'sage' && 'bg-sage-soft text-sage',
        tone === 'amber' && 'bg-amber-soft text-amber',
        tone === 'accent' && 'bg-accent-soft text-accent',
      )}
    >
      {children}
    </span>
  );
}
