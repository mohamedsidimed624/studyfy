import * as RT from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';
import { TickIcon } from './icons';

export const TabsRoot = RT.Root;
export const TabsContent = RT.Content;

/**
 * A pill switch between views (Week / Day). The chosen view looks like a chosen answer in ChoiceGroup: pencil wash,
 * ink border and a tick, never the ink fill that belongs to actions. Radix announces the selected tab.
 */
export function TabsList({ label, tabs }: { label: string; tabs: { value: string; label: ReactNode }[] }) {
  return (
    <RT.List aria-label={label} className="inline-flex w-fit flex-wrap gap-1 rounded-full border border-rule-strong bg-sheet p-1">
      {tabs.map((t) => (
        <RT.Trigger
          key={t.value}
          value={t.value}
          className="group inline-flex min-h-11 min-w-16 items-center justify-center gap-1.5 rounded-full border border-transparent px-4 text-sm text-graphite hover:text-ink data-[state=active]:border-ink data-[state=active]:bg-pencil-wash data-[state=active]:font-semibold data-[state=active]:text-ink data-[state=active]:shadow-[inset_0_0_0_0.5px_var(--color-ink)] sm:min-h-9"
        >
          <TickIcon size={14} className="hidden shrink-0 group-data-[state=active]:block" />
          {t.label}
        </RT.Trigger>
      ))}
    </RT.List>
  );
}
