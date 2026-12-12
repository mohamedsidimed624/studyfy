import { useId, type ReactNode } from 'react';
import { cn } from './cn';

export interface Choice<T extends string | number> {
  value: T;
  label: ReactNode;
  description?: ReactNode;
  /** Optional decorative icon before the label (for example a reason glyph); it is never the only label. */
  icon?: ReactNode;
}

/** `pills` wrap (the default); `segments` share one row equally; `columns` is a 2-column grid of left-aligned tiles. */
export type ChoiceLayout = 'pills' | 'segments' | 'columns';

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
  segments: 'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-md px-1.5 py-1.5 text-center text-[15px] font-semibold',
  columns: 'flex min-h-12 items-center gap-2 rounded-md px-3 py-2 text-left text-[15px] font-medium',
};
const rows: Record<ChoiceLayout, string> = {
  pills: 'flex flex-wrap',
  segments: 'flex',
  columns: 'grid grid-cols-1 min-[360px]:grid-cols-2',
};

/**
 * Accessible choices built on native radio/checkbox inputs inside a fieldset with a visible legend (keyboard and
 * screen reader friendly). Selected = ink fill, never colour alone: the input's checked state is announced.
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
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-ink">{legend}</legend>
      {hint && <p className="-mt-1 text-sm text-muted">{hint}</p>}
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
                on ? 'border-ink bg-ink text-sheet' : 'border-rule-strong bg-sheet text-ink hover:bg-paper',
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
              <span>{c.label}</span>
              {c.description && <span className={cn(on ? 'text-sheet/80' : 'text-muted')}>{c.description}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
