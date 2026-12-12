import type { ReactNode } from 'react';

/** "Now": a highlighter swipe behind the current step's title. One per screen. The swipe follows wrapped lines. */
export function Highlight({ children }: { children: ReactNode }) {
  return <span className="highlight-swipe [-webkit-box-decoration-break:clone] [box-decoration-break:clone]">{children}</span>;
}
