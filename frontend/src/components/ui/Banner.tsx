import type { ReactNode } from 'react';
import { cn } from './cn';

type Tone = 'info' | 'positive' | 'tight' | 'over' | 'error';
const tones: Record<Tone, string> = {
  info: 'bg-accent-soft text-ink border-accent/30',
  positive: 'bg-sage-soft text-ink border-sage/30',
  tight: 'bg-amber-soft text-ink border-amber/30',
  over: 'bg-amber-soft text-ink border-amber',
  error: 'bg-danger-soft text-ink border-danger/40',
};

export function Banner({ tone = 'info', title, children, className, role }: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  role?: 'status' | 'alert';
}) {
  return (
    <div role={role} className={cn('rounded-md border px-4 py-3', tones[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn('text-sm', title ? 'mt-1' : '')}>{children}</div>}
    </div>
  );
}
