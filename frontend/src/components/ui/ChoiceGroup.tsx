import { useId, type ReactNode } from 'react';
import { cn } from './cn';
import { TickIcon } from './icons';

export interface Choice<T extends string | number> {
  value: T;
  label: ReactNode;
  description?: ReactNode;
  /** Optional decorative icon before the label (for example a reason glyph); it is never the only label. */
  icon?: ReactNode;
}

/**
 * `pills` wrap (the default); `segments` share one row equally (and wrap when large text leaves no room); `columns` is
 * a 2-column grid of left-aligned tiles; `grid3` is an even grid of pills, 3 across when the group is 20rem wide or
 * more, 2 below (six choices make 3 × 2 or 2 × 3, never a row of 4 and a row of 2).
 */
export type ChoiceLayout = 'pills' | 'segments' | 'columns' | 'grid3';

interface Props<T extends string | number> {
  legend: ReactNode;
  hint?: ReactNode;
  choices: Choice<T>[];
  /** Single choice: value; multiple choice: values. */
  value: T | T[] | null;
  onChange: (value: T | T[]) => void;
  multiple?: boolean;
  max?: number;
  compact?: boolean;
  layout?: ChoiceLayout;
}

const shapes: Record<ChoiceLayout, string> = {
  pills: 'inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium sm:min-h-10',
  segments: 'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-md px-1.5 py-1.5 text-center text-ui font-semibold',
  columns: 'flex min-h-12 items-center gap-2 rounded-md px-3 py-2 text-left text-ui font-medium',
  grid3: 'flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-center text-sm font-medium sm:min-h-10',
};
const rows: Record<ChoiceLayout, string> = {
  pills: 'flex flex-wrap',
  segments: 'flex flex-wrap',
  // 2 columns from 19.875rem of group width: from a 360 px phone at the usual text size (the Log dialog's group is the
  // window less 42 px), and later as the text grows, so a word like "Something" never runs out of its tile (5.10).
  columns: 'grid grid-cols-1 @min-[19.875rem]:grid-cols-2',
  grid3: 'grid grid-cols-2 @min-[20rem]:grid-cols-3',
};

/**
 * Chosen: the pencil wash with an ink border (1 px border plus a 0.5 px inset ring) and a tick. Never the ink fill,
 * which belongs to actions (Save, Start), so a chosen answer can't be taken for a button that still has to be pressed.
 */
const CHOSEN = 'border-ink bg-pencil-wash text-ink shadow-[inset_0_0_0_0.5px_var(--color-ink)]';

/**
 * Accessible choices built on native radio/checkbox inputs inside a fieldset with a visible legend (keyboard and
 * screen reader friendly). Selected = pencil wash, ink border and a tick, never colour alone: the input's checked
 * state is announced.
 *
 * Once a radio is chosen, the others leave the Tab order (arrow keys still reach them). That is what the browser does
 * on its own; it is spelled out so a dialog's focus trap, which reads tabIndex, also treats the chosen radio as the
 * group's one stop. Otherwise Shift+Tab from a chosen first group stays put, and Tab from the last control lands on
 * the group's first radio instead of the chosen one.
 */
export function ChoiceGroup<T extends string | number>({ legend, hint, choices, value, onChange, multiple, max, compact, layout = 'pills' }: Props<T>) {
  const name = useId();
  const selected = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  const chosen = !multiple && choices.some((c) => selected(c.value));
  const toggle = (v: T) => {
    if (!multiple) return onChange(v);
    const current = Array.isArray(value) ? value : [];
    if (current.includes(v)) return onChange(current.filter((x) => x !== v));
    if (max && current.length >= max) return;
    onChange([...current, v]);
  };
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-ink">{legend}</legend>
      {hint && <p className="-mt-1 text-sm text-graphite">{hint}</p>}
      {/* The query container for `grid3` and `columns` (their column count follows the group's own width, in rem). */}
      <div className="@container">
        <div className={cn(rows[layout], compact ? 'gap-2' : 'gap-2.5')}>
          {choices.map((c) => {
            const on = selected(c.value);
            const atMax = multiple && !on && !!max && Array.isArray(value) && value.length >= max;
            return (
              <label
                key={String(c.value)}
                className={cn(
                  'cursor-pointer border transition-[color,background-color,border-color] duration-100 ease-out',
                  'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-pencil',
                  shapes[layout],
                  on ? CHOSEN : 'border-rule-strong bg-sheet text-ink hover:bg-paper',
                  atMax && 'cursor-not-allowed opacity-50',
                )}
              >
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={name}
                  className="sr-only"
                  checked={on}
                  tabIndex={chosen && !on ? -1 : undefined}
                  disabled={atMax}
                  onChange={() => toggle(c.value)}
                />
                {c.icon && <span className="flex shrink-0">{c.icon}</span>}
                <span className="min-w-0">{c.label}</span>
                {c.description && <span className="text-graphite">{c.description}</span>}
                {on && <TickIcon size={14} className={cn('shrink-0', layout === 'columns' && 'ml-auto')} />}
              </label>
            );
          })}
        </div>
      </div>
    </fieldset>
  );
}
