import type { ReactNode } from 'react';
import { cn } from './cn';

type Tone = 'neutral' | 'sage' | 'amber' | 'accent';
const tones: Record<Tone, string> = {
  neutral: 'bg-sheet text-graphite',
  sage: 'bg-sage-wash text-sage',
  amber: 'bg-amber-wash text-amber',
  accent: 'bg-pencil-wash text-pencil',
};

/**
 * A short tag: a pill with a 1 px rule-strong outline; the tone sets the text and wash. Pass `wrap` for free text
 * (a goal title, say) so it wraps on narrow screens instead of overflowing.
 */
export function Chip({ children, tone = 'neutral', wrap = false }: { children: ReactNode; tone?: Tone; wrap?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-fit w-fit items-center rounded-full border border-rule-strong px-2.5 py-0.5 text-[13px] font-medium leading-snug',
        wrap ? 'max-w-full whitespace-normal break-words' : 'whitespace-nowrap',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
