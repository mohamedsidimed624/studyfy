import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

type Tone = 'info' | 'positive' | 'error';
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
}

const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

/** Polite live region: messages are announced to screen readers without stealing focus. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, tone: Tone = 'info') => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs, { id, message, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        role="status"
        // Above the shell's bottom tab bar, whose height the bar publishes as --tab-bar-h (unset outside the shell).
        className="pointer-events-none fixed bottom-[calc(var(--tab-bar-h,0px)+1rem)] left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-2 lg:bottom-6"
      >
        {/* Margin: every toast is ink on sheet text, whatever its tone; the words say what happened. No Undo. */}
        {items.map((t) => (
          <div key={t.id} data-tone={t.tone} className="pointer-events-auto rounded-md bg-ink px-4 py-3 text-[15px] text-sheet">
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
