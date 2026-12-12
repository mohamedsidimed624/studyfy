import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * Studyfy's voice: a pencil italic serif note that starts with ‸. One line by default, two at most (the text stays
 * whole in the DOM for screen readers; "Why here?" / "Why now?" hold the longer explanation). An optional action,
 * such as the existing "Why now?" button, sits after the note and is never clipped.
 */
export function MarginNote({ children, action, clamp = true, className }: {
  children: ReactNode;
  action?: ReactNode;
  /** Clamp the note to two lines (default). Pass false for a note that must always show in full. */
  clamp?: boolean;
  className?: string;
}) {
  const note = (
    <p className={cn('margin-note text-[15px] sm:text-base', clamp && 'line-clamp-2', !action && className)}>
      <span aria-hidden="true">‸ </span>
      {children}
    </p>
  );
  if (!action) return note;
  return (
    <div className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-1', className)}>
      {note}
      {action}
    </div>
  );
}
