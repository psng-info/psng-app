import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useUndo } from '@/app/undo';
import { useSheets } from '@/data/AdapterContext';
import {
  clearReport,
  clearStepLog,
  revertLecture,
  TALKS_KEY,
  type LectureChange,
} from '@/data/repos/talks';
import { invalidateWhenIdle } from '@/data/sheets/write';
import type { StepLogInput } from '@/domain/talks/write';

/** Was die Schritt-Änderung bewirkt hat, in Worten für den Hinweis („erledigt“, „Owner Eric“, „Notiz“). */
export function stepChangeText(v: Pick<StepLogInput, 'status' | 'owner' | 'note'>): string {
  const status = v.status.trim();
  if (status === 'erledigt') return 'erledigt';
  if (status === 'offen') return 'offen';
  if (status === 'nicht nötig') return 'nicht nötig';
  if (v.owner.trim()) return `Owner ${v.owner.trim()}`;
  return 'Notiz';
}

/**
 * Legt die Talk-Aktionen auf den globalen Rückgängig-Stapel. Jeder Eintrag schreibt per Konfliktprüfung zurück
 * (siehe `clearStepLog`, `clearReport`, `revertLecture` in repos/talks.ts) und lädt danach die Talks neu.
 */
export function useTalkUndo() {
  const { push } = useUndo();
  const sheets = useSheets();
  const qc = useQueryClient();

  return useMemo(() => {
    const entry = (label: string, undoneLabel: string, write: () => Promise<void>) =>
      push({
        label,
        undoneLabel,
        run: async () => {
          try {
            await write();
          } finally {
            invalidateWhenIdle(qc, ['talks'], TALKS_KEY);
          }
        },
      });

    return {
      /** Nach einer Schritt-Änderung: `talk` ist der Talk-Schlüssel, `step` der Schrittname, `written` die angehängte Zeile. */
      stepLogged: (
        talk: string,
        step: string,
        v: Pick<StepLogInput, 'status' | 'owner' | 'note'>,
        written: string[],
      ): void =>
        entry(`${talk}: ${step} ${stepChangeText(v)}`, `${talk}: ${step} wie vorher`, () =>
          clearStepLog(sheets, written),
        ),
      reportSaved: (talk: string, written: string[]): void =>
        entry(`Bericht zu ${talk} gespeichert`, `Bericht zu ${talk} entfernt`, () =>
          clearReport(sheets, written),
        ),
      /** `onUndone` läuft nach dem Zurückschreiben (z. B. Detail unter dem alten Schlüssel öffnen). */
      lectureChanged: (talk: string, change: LectureChange, onUndone?: () => void): void =>
        entry(`Eckdaten von ${talk} geändert`, `Eckdaten von ${talk} wie vorher`, async () => {
          await revertLecture(sheets, change);
          onUndone?.();
        }),
    };
  }, [push, sheets, qc]);
}
