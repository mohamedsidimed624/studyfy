import { useId, type ReactNode } from 'react';
import { cn } from './cn';

export interface Choice<T extends string | number> {
  value: T;
  label: ReactNode;
  description?: ReactNode;
}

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
}

/** Accessible pill choices built on native radio/checkbox inputs (keyboard and screen reader friendly). */
export function ChoiceGroup<T extends string | number>({ legend, hint, choices, value, onChange, multiple, max, compact }: Props<T>) {
  const name = useId();
  const selected = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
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
      <div className={cn('flex flex-wrap gap-2', !compact && 'gap-2.5')}>
        {choices.map((c) => {
          const on = selected(c.value);
          const atMax = multiple && !on && !!max && Array.isArray(value) && value.length >= max;
          return (
            <label
              key={String(c.value)}
              className={cn(
                'cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors',
                'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent',
                on ? 'border-ink bg-ink text-surface' : 'border-line-strong bg-surface text-ink hover:bg-paper',
                atMax && 'cursor-not-allowed opacity-50',
              )}
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={name}
                className="sr-only"
                checked={on}
                disabled={atMax}
                onChange={() => toggle(c.value)}
              />
              <span>{c.label}</span>
              {c.description && <span className={cn('ml-1', on ? 'text-surface/80' : 'text-muted')}>{c.description}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
