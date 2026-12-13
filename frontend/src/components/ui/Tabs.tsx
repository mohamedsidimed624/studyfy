import * as RT from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';

export const TabsRoot = RT.Root;
export const TabsContent = RT.Content;

export function TabsList({ label, tabs }: { label: string; tabs: { value: string; label: ReactNode }[] }) {
  return (
    <RT.List aria-label={label} className="inline-flex w-fit gap-1 rounded-full border border-rule-strong bg-sheet p-1">
      {tabs.map((t) => (
        <RT.Trigger
          key={t.value}
          value={t.value}
          className="inline-flex min-h-11 min-w-16 items-center justify-center rounded-full px-4 text-sm text-muted data-[state=active]:bg-ink data-[state=active]:font-semibold data-[state=active]:text-surface sm:min-h-9"
        >
          {t.label}
        </RT.Trigger>
      ))}
    </RT.List>
  );
}
