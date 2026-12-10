import * as RD from '@radix-ui/react-dialog';
import { useRef, type ReactNode } from 'react';
import { cn } from './cn';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/**
 * Radix dialog: focus trap, Escape to close, labelled by its title. Our dialogs open from state, not from a Radix
 * Trigger, so Radix would drop focus on the page body when one closes; instead focus goes back to whatever opened it.
 */
export function Dialog({ open, onOpenChange, title, description, children, footer, wide }: Props) {
  const returnTo = useRef<HTMLElement | null>(null);
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-40 bg-ink/30" />
        <RD.Content
          onOpenAutoFocus={() => {
            // Runs before focus moves into the dialog, so this is the control that opened it.
            const el = document.activeElement;
            returnTo.current = el instanceof HTMLElement && el !== document.body ? el : null;
          }}
          onCloseAutoFocus={(e) => {
            const el = returnTo.current;
            returnTo.current = null;
            if (el?.isConnected) {
              e.preventDefault();
              el.focus();
            }
          }}
          className={cn(
            'fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto',
            'rounded-lg border border-line bg-surface p-5 shadow-card',
            wide ? 'max-w-2xl' : 'max-w-md',
          )}
        >
          <RD.Title className="font-serif text-xl font-semibold">{title}</RD.Title>
          {description ? (
            <RD.Description className="mt-1 text-sm text-muted">{description}</RD.Description>
          ) : (
            <RD.Description className="sr-only">Dialog</RD.Description>
          )}
          <div className="mt-4">{children}</div>
          {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
          <RD.Close
            className="absolute right-3 top-3 rounded-full px-2 text-lg leading-none text-muted hover:bg-paper"
            aria-label="Close"
          >
            ×
          </RD.Close>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}
