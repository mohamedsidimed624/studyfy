import type { ReactNode } from 'react';
import { MarginNote } from './MarginNote';

/** A serif one-liner, the existing explanation, one action and an optional margin note. No box, no illustration. */
export function EmptyState({ title, children, action, note }: { title: ReactNode; children?: ReactNode; action?: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 py-4">
      <p className="font-serif text-2xl font-medium leading-tight">{title}</p>
      {children && <div className="max-w-prose text-[15px] text-muted">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
      {note && <MarginNote className="mt-2">{note}</MarginNote>}
    </div>
  );
}
