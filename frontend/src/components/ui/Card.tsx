import type { HTMLAttributes } from 'react';
import { cn } from './cn';

/**
 * The raised sheet: sheet background inside a 1 px rule, no shadow. Margin keeps it for one current thing at a time
 * (the current step, the check-in, the verdict, a suggestion); lists elsewhere become ruled rows as pages are restyled.
 */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-md border border-rule bg-sheet p-4', className)} {...rest} />;
}
