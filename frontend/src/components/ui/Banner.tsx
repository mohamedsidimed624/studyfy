import type { ReactNode } from 'react';
import { cn } from './cn';

/** `tight` and `over` are the feasibility tones used by the screens; both are the amber warning. */
type Tone = 'info' | 'positive' | 'warning' | 'tight' | 'over' | 'error';
const tones: Record<Tone, string> = {
  info: 'border-l-pencil',
  positive: 'border-l-sage',
  warning: 'border-l-amber',
  tight: 'border-l-amber',
  over: 'border-l-amber',
  error: 'border-l-danger',
};

/** A message on the sheet with a 3 px rule on its left; the tone colours the rule, the words carry the meaning. */
export function Banner({ tone = 'info', title, children, className, role }: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  role?: 'status' | 'alert';
}) {
  return (
    <div role={role} className={cn('rounded-r-md border-l-[3px] bg-sheet px-4 py-3 text-ink', tones[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn('text-sm', title ? 'mt-1' : '')}>{children}</div>}
    </div>
  );
}
