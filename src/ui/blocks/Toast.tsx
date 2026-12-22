import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Kleiner Hinweis unten, z. B. „Flyer drucken“ erledigt · Rückgängig. */
export interface ToastData {
  /** Neuer Wert = neuer Hinweis (startet die Zeit neu). */
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Zeigt höchstens einen Hinweis und blendet ihn nach `durationMs` aus. Mit Maus oder Fokus darauf pausiert die Zeit.
 * Der Bereich ist immer da (aria-live=polite), damit Screenreader neue Hinweise melden.
 */
export function ToastRegion({
  toast,
  onDismiss,
  durationMs = 6000,
}: {
  toast: ToastData | null;
  onDismiss: () => void;
  durationMs?: number;
}) {
  const [paused, setPaused] = useState(false);
  const id = toast?.id;

  useEffect(() => {
    if (id === undefined || paused) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [id, paused, durationMs, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+var(--toast-lift,0px)+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 lg:bottom-6"
    >
      {toast && (
        <div
          key={toast.id}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          className="reveal bg-fg text-bg pointer-events-auto flex max-w-md items-center gap-1 rounded-lg py-1 pr-1 pl-4 shadow-lg"
        >
          <span className="py-2 text-[15px]">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                onDismiss();
              }}
              className="hover:bg-bg/15 min-h-11 rounded-md px-3 font-bold underline underline-offset-2"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hinweis schließen"
            className="hover:bg-bg/15 inline-flex size-11 items-center justify-center rounded-md"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
