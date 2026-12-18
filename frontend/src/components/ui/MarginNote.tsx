import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * Studyfy's voice: a note in pencil italic serif, set off by a thin pencil rule at its left, as a note written in a
 * margin. One line by default, two at most (the text stays whole in the DOM for screen readers; "Why here?" /
 * "Why now?" hold the longer explanation). An optional action, such as the existing "Why now?" button, sits after the
 * note and is never clipped.
 *
 * `tone="plain"`: a second note under the first, in roman graphite text on a lighter rule, so a list of reasons has
 * one italic voice and not a wall of italics.
 */
export function MarginNote({ children, action, clamp = true, tone = 'voice', className }: {
  children: ReactNode;
  action?: ReactNode;
  /** Clamp the note to two lines (default). Pass false for a note that must always show in full. */
  clamp?: boolean;
  tone?: 'voice' | 'plain';
  className?: string;
}) {
  const note = (
    <p
      className={cn(
        'border-l-[1.5px] pl-2.5',
        tone === 'voice' ? 'margin-note border-pencil/45 text-ui sm:text-base' : 'border-rule-strong/60 text-sm leading-snug text-graphite',
        clamp && 'line-clamp-2',
        !action && className,
      )}
    >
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
