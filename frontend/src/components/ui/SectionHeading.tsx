import type { ReactNode } from 'react';
import { cn } from './cn';

/** Small capitals above a title or a section ("Monday 14 December", "Your plan", "Why here?"). Not a heading. */
export const EYEBROW = 'text-xs font-semibold uppercase tracking-[0.06em]';

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn(EYEBROW, 'text-graphite', className)}>{children}</p>;
}

/**
 * Margin's section title: a real heading on a 1.5 px ink rule. Two looks, one per kind of page:
 * - `eyebrow`: small capitals (Today's "Your steps", a list that the title above already introduces);
 * - `serif`: the serif section title (Plan and Review's sections, "How your profile shaped this plan").
 */
export function SectionHeading({ id, variant, level = 2, className, children }: {
  id?: string;
  variant: 'eyebrow' | 'serif';
  level?: 2 | 3;
  className?: string;
  children: ReactNode;
}) {
  const Tag = level === 2 ? 'h2' : 'h3';
  return (
    <Tag
      id={id}
      className={cn(
        'border-b-[1.5px] border-ink pb-1.5',
        variant === 'eyebrow' ? cn(EYEBROW, 'font-sans leading-normal text-ink') : 'text-section leading-tight sm:text-2xl',
        className,
      )}
    >
      {children}
    </Tag>
  );
}
