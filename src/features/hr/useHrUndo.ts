import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useUndo } from '@/app/undo';
import { useSheets } from '@/data/AdapterContext';
import {
  clearCandidateNote,
  HR_QUERY_KEY,
  revertCandidate,
  type CandidateChange,
} from '@/data/repos/hr';
import { invalidateWhenIdle } from '@/data/sheets/write';
import { HR_BOOL } from '@/domain/hr';

/** Vorname aus dem vollen Namen. Nur der Vorname kommt in Hinweise, nie Kontaktdaten. */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/** Was die Änderung bewirkt hat, in Worten: „Status Review“, „Formular gesendet abgehakt“, „Buddy Eric“. */
export function changeText(change: CandidateChange): string {
  const [only, ...rest] = change.cells;
  if (!only || rest.length > 0) return 'geändert';
  if (only.col === 'Pipeline-Status') return `Status ${String(only.after)}`;
  if (HR_BOOL.has(only.col)) return `${only.col} ${only.after === true ? 'abgehakt' : 'abgewählt'}`;
  if (only.col === 'Buddy') return only.after ? `Buddy ${String(only.after)}` : 'Buddy entfernt';
  return `${only.col} geändert`;
}

/**
 * Legt die HR-Aktionen auf den globalen Rückgängig-Stapel. Jeder Eintrag schreibt per Konfliktprüfung zurück
 * (siehe `revertCandidate`, `clearCandidateNote` in repos/hr.ts) und lädt danach die HR-Daten neu.
 * Die Hinweise nennen nur den Vornamen.
 */
export function useHrUndo() {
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
            invalidateWhenIdle(qc, ['hr'], HR_QUERY_KEY);
          }
        },
      });

    return {
      candidateChanged: (name: string, change: CandidateChange): void => {
        const first = firstName(name);
        entry(`${first}: ${changeText(change)}`, `${first}: wie vorher`, () =>
          revertCandidate(sheets, change),
        );
      },
      noteAdded: (name: string, written: string[]): void => {
        const first = firstName(name);
        entry(`Notiz zu ${first} gespeichert`, `Notiz zu ${first} entfernt`, () =>
          clearCandidateNote(sheets, written),
        );
      },
    };
  }, [push, sheets, qc]);
}
