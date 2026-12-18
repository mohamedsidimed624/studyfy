import * as RD from '@radix-ui/react-dialog';
import { useRef, type ReactNode } from 'react';
import { cn } from './cn';
import { CloseIcon } from './icons';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/** The page's h1 inside the shell's main region, made focusable from script only (it is not a Tab stop). */
function pageHeading(): HTMLElement | null {
  const h = document.querySelector<HTMLElement>('#main h1');
  if (h && !h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
  return h;
}

/**
 * Radix dialog: focus trap, Escape to close, labelled by its title. Our dialogs open from state, not from a Radix
 * Trigger, so Radix would drop focus on the page body when one closes; instead focus goes back to whatever opened it,
 * or to the page's heading when that control is gone.
 *
 * Below 640 px it is a full-height sheet (12 px top radius) with the footer pinned to the bottom; from 640 px a
 * centred dialog. The dialog itself scrolls, with the footer sticky inside it, so the buttons are always in reach.
 */
export function Dialog({ open, onOpenChange, title, description, children, footer, wide }: Props) {
  const returnTo = useRef<HTMLElement | null>(null);
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-40 bg-ink/45" />
        <RD.Content
          onOpenAutoFocus={() => {
            // Runs before focus moves into the dialog, so this is the control that opened it.
            const el = document.activeElement;
            returnTo.current = el instanceof HTMLElement && el !== document.body ? el : null;
          }}
          onCloseAutoFocus={(e) => {
            const el = returnTo.current;
            returnTo.current = null;
            // The opener may be gone by now (after "Use the updated plan", "See the update" disappears): then the page's
            // own heading takes focus, never the page body (5.9 finding 1, WCAG 2.4.3).
            const target = el?.isConnected ? el : pageHeading();
            if (target) {
              e.preventDefault();
              target.focus();
            }
          }}
          // No description: no aria-describedby at all, rather than a hidden placeholder for screen readers to read.
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'fixed z-50 flex flex-col overflow-y-auto overscroll-contain border border-rule bg-sheet',
            // Phones: a full-height sheet.
            'inset-x-0 bottom-0 top-3 rounded-t-xl border-b-0',
            // From 640 px: a centred dialog.
            'sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:max-h-[85vh] sm:w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border-b',
            wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
          )}
        >
          <div className="px-5 pr-14 pt-5 sm:px-6 sm:pr-14 sm:pt-6">
            <RD.Title className="font-serif text-2xl font-medium leading-tight">{title}</RD.Title>
            {description && <RD.Description className="mt-1 text-ui text-graphite">{description}</RD.Description>}
          </div>
          <div className="flex-1 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">{children}</div>
          {footer && (
            <div className="sticky bottom-0 mt-auto flex flex-wrap justify-end gap-2 border-t border-rule bg-sheet px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
              {footer}
            </div>
          )}
          <RD.Close
            className="absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-md text-graphite hover:bg-paper hover:text-ink sm:right-3 sm:top-3"
            aria-label="Close"
          >
            <CloseIcon size={18} />
          </RD.Close>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}
