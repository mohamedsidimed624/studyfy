import * as RT from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';

export const TabsRoot = RT.Root;
export const TabsContent = RT.Content;

export function TabsList({ label, tabs }: { label: string; tabs: { value: string; label: ReactNode }[] }) {
  return (
    <RT.List aria-label={label} className="inline-flex w-fit gap-1 rounded-full border border-line bg-surface p-1">
      {tabs.map((t) => (
        <RT.Trigger
          key={t.value}
          value={t.value}
          className="rounded-full px-3.5 py-1 text-sm text-muted data-[state=active]:bg-ink data-[state=active]:text-surface"
        >
          {t.label}
        </RT.Trigger>
      ))}
    </RT.List>
  );
}
