import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

type Variant = 'primary' | 'positive' | 'secondary' | 'quiet' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

/**
 * - `primary`: the one action of an area (ink fill). A selected choice never uses the ink fill (ChoiceGroup, Tabs).
 * - `secondary`: an ink outline, beside a primary (Cancel, Keep…) or for an action that stands alone.
 * - `quiet`: a light outline, for actions repeated down a list (Start and Log on the steps that aren't current).
 */
const variants: Record<Variant, string> = {
  primary: 'bg-ink text-sheet hover:bg-ink/90',
  positive: 'bg-sage text-sheet hover:bg-sage/90',
  secondary: 'border-[1.5px] border-ink bg-sheet text-ink hover:bg-paper',
  quiet: 'border-[1.5px] border-rule-strong bg-sheet text-ink hover:border-ink hover:bg-paper',
  ghost: 'bg-transparent text-pencil hover:bg-pencil-wash',
  danger: 'border-[1.5px] border-danger bg-sheet text-danger hover:bg-danger-soft',
};
// Phones get 44 / 48 px targets; from 640 px the denser desktop sizes. min-h (not h) lets a label wrap at large text.
const sizes: Record<Size, string> = {
  sm: 'min-h-11 px-3 text-ui sm:min-h-8 sm:text-sm',
  md: 'min-h-12 px-4 text-base sm:min-h-10 sm:text-ui',
};

/**
 * Not available, whatever the variant: a paper ground, graphite text and a dashed outline drawn inside the button
 * (an outline, so no variant changes size; a disabled button never takes focus, so it can't meet the focus ring). It
 * reads as "not now" instead of a different, grey button (it used to be the variant at 60 % opacity).
 */
const DISABLED =
  'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-paper disabled:text-graphite disabled:hover:bg-paper ' +
  'disabled:outline disabled:outline-[1.5px] disabled:outline-dashed disabled:-outline-offset-[1.5px] disabled:outline-rule-strong';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, disabled, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        // Colour transitions only; the focus ring (outline) is left out so it appears at once, in pencil.
        'inline-flex items-center justify-center gap-2 rounded-md py-1 font-semibold leading-tight transition-[color,background-color,border-color] duration-150 ease-out',
        variants[variant],
        // While saving, a button keeps its look (the still ellipsis and aria-busy say it is busy).
        loading ? 'disabled:cursor-wait' : DISABLED,
        sizes[size],
        className,
      )}
      {...rest}
    >
      {children}
      {/* Busy: a still ellipsis, not a spinner (nothing loops); aria-busy and disabled carry the state. */}
      {loading && <span aria-hidden="true">…</span>}
    </button>
  );
});
