import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

type Variant = 'primary' | 'positive' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const variants: Record<Variant, string> = {
  primary: 'bg-ink text-sheet hover:bg-ink/90',
  positive: 'bg-sage text-white hover:bg-sage/90',
  secondary: 'border-[1.5px] border-ink bg-sheet text-ink hover:bg-paper',
  ghost: 'bg-transparent text-pencil hover:bg-pencil-wash',
  danger: 'border-[1.5px] border-danger bg-sheet text-danger hover:bg-danger-soft',
};
// Phones get 44 / 48 px targets; from 640 px the denser desktop sizes. min-h (not h) lets a label wrap at 200% text.
const sizes: Record<Size, string> = {
  sm: 'min-h-11 px-3 text-[15px] sm:min-h-8 sm:text-sm',
  md: 'min-h-12 px-4 text-base sm:min-h-10 sm:text-[15px]',
};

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
        'disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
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
