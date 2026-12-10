import type { ReactNode } from 'react';
import { cn } from './cn';

export function Chip({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'sage' | 'amber' | 'accent' }) {
  return (
    <span
      className={cn(
        'inline-flex h-fit w-fit items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium',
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
