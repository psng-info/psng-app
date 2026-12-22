import { createContext, useContext } from 'react';

/** Eine rückgängig zu machende Änderung. `run` schreibt den Stand davor zurück und wirft bei Fehlern (`SheetsError`). */
export interface UndoEntry {
  /** Was getan wurde, z. B. „Flyer drucken“ erledigt. */
  label: string;
  /** Wie es nach dem Rückgängig aussieht, z. B. „T104 wieder offen“. */
  undoneLabel: string;
  run: () => Promise<void>;
}

export interface UndoApi {
  /** Legt eine Änderung auf den Stapel (höchstens 20) und zeigt den Hinweis „<label>“ mit dem Knopf „Rückgängig“. */
  push: (entry: UndoEntry) => void;
  /** Nimmt die jüngste Änderung zurück. Läuft schon ein Rückgängig, passiert nichts. */
  undoLast: () => Promise<void>;
  canUndo: boolean;
  /** Die jüngste Änderung, für Beschriftungen. */
  last: UndoEntry | null;
  /** Allgemeiner Hinweis unten (ersetzt den vorigen), optional mit einem Knopf. */
  notify: (message: string, action?: { label: string; run: () => void }) => void;
}

export const UndoContext = createContext<UndoApi | null>(null);

export function useUndo(): UndoApi {
  const ctx = useContext(UndoContext);
  if (!ctx) throw new Error('useUndo braucht UndoProvider');
  return ctx;
}
