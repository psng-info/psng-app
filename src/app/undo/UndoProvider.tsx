import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { ToastRegion, type ToastData } from '@/ui/blocks/Toast';
import { UndoContext, type UndoApi, type UndoEntry } from './UndoContext';

/** So viele Änderungen merkt sich „Rückgängig“ in einer Sitzung. */
export const UNDO_LIMIT = 20;

const TYPING = /^(INPUT|TEXTAREA|SELECT)$/;

/** Fehler, nach denen ein erneuter Versuch nichts bringt: der Eintrag fliegt raus. Bei Netzfehlern bleibt er. */
const FINAL_KINDS = new Set(['conflict', 'row_missing']);

/**
 * Globaler Verlauf für „Rückgängig“ (nur Speicher, nur diese Sitzung) und der eine Hinweisbereich der App.
 * Beim Abmelden verschwindet der Provider mit dem Rest der App, der Stapel ist dann weg.
 * Strg/Cmd+Z macht die jüngste Änderung rückgängig, außer der Fokus liegt in einem Eingabefeld.
 */
export function UndoProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<UndoEntry[]>([]);
  const stackRef = useRef<UndoEntry[]>([]);
  const busy = useRef(false);
  const seq = useRef(0);
  const [toast, setToast] = useState<ToastData | null>(null);

  const commit = useCallback((next: UndoEntry[]): void => {
    stackRef.current = next;
    setStack(next);
  }, []);

  const notify = useCallback<UndoApi['notify']>((message, action) => {
    seq.current += 1;
    setToast({
      id: seq.current,
      message,
      ...(action ? { actionLabel: action.label, onAction: action.run } : {}),
    });
  }, []);
  const dismiss = useCallback(() => setToast(null), []);

  const undoEntry = useCallback(
    async (entry: UndoEntry): Promise<void> => {
      if (busy.current) return;
      busy.current = true;
      try {
        await entry.run();
        commit(stackRef.current.filter((e) => e !== entry));
        notify(`Rückgängig: ${entry.undoneLabel}`);
      } catch (e) {
        // SheetsError-Texte enthalten keine Zellinhalte und sind für Menschen gedacht.
        const err = e instanceof SheetsError ? e : null;
        if (err && FINAL_KINDS.has(err.kind)) commit(stackRef.current.filter((x) => x !== entry));
        notify(err?.message ?? 'Rückgängig ist fehlgeschlagen.');
      } finally {
        busy.current = false;
      }
    },
    [commit, notify],
  );

  const push = useCallback<UndoApi['push']>(
    (entry) => {
      commit([...stackRef.current, entry].slice(-UNDO_LIMIT));
      notify(entry.label, { label: 'Rückgängig', run: () => void undoEntry(entry) });
    },
    [commit, notify, undoEntry],
  );

  const undoLast = useCallback(async (): Promise<void> => {
    const entry = stackRef.current[stackRef.current.length - 1];
    if (entry) await undoEntry(entry);
  }, [undoEntry]);

  const undoRef = useRef(undoLast);
  useEffect(() => {
    undoRef.current = undoLast;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.altKey || e.shiftKey || !(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() !== 'z') return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && (TYPING.test(el.tagName) || el.isContentEditable)) return;
      e.preventDefault();
      void undoRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const last = stack[stack.length - 1] ?? null;
  const api = useMemo<UndoApi>(
    () => ({ push, undoLast, canUndo: last !== null, last, notify }),
    [push, undoLast, last, notify],
  );

  return (
    <UndoContext.Provider value={api}>
      {children}
      <ToastRegion toast={toast} onDismiss={dismiss} />
    </UndoContext.Provider>
  );
}
