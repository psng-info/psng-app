import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useUndo } from '@/app/undo';
import { useSheets } from '@/data/AdapterContext';
import {
  clearCreatedTodo,
  revertNote,
  revertOwner,
  revertStatus,
  TODOS_KEY,
  type NoteChange,
} from '@/data/repos/todos';
import { invalidateWhenIdle } from '@/data/sheets/write';
import { startOfDay } from '@/domain/dates';
import type { Person } from '@/domain/people';
import { tokensOf, type PreviousState } from '@/domain/todos';

/** Vornamen wie in der Oberfläche, sonst das Kürzel. Leer: „ohne Owner“. */
export function ownerPhrase(team: readonly Person[], kuerzel: string): string {
  const tokens = tokensOf(kuerzel);
  if (tokens.length === 0) return 'ohne Owner';
  return tokens
    .map((t) => {
      const p = team.find((x) => x.kuerzel.toLowerCase() === t.toLowerCase());
      return p?.aliases[0] ?? p?.name ?? t;
    })
    .join(', ');
}

/**
 * Legt die To-do-Aktionen auf den globalen Rückgängig-Stapel. Jeder Eintrag schreibt per Konfliktprüfung zurück
 * (siehe `revert*` in repos/todos.ts) und lädt danach die To-dos neu, auch wenn es einen Konflikt gab.
 */
export function useTodoUndo(team: readonly Person[]) {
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
            invalidateWhenIdle(qc, ['todos'], TODOS_KEY);
          }
        },
      });

    return {
      /** Nach dem Abhaken: `prev` ist der Stand davor. */
      completed: (id: string, prev: PreviousState, onUndone?: () => void): void =>
        entry(`${id} erledigt`, `${id} wieder offen`, async () => {
          await revertStatus(sheets, id, 'erledigt', prev, startOfDay(new Date()));
          onUndone?.();
        }),
      /** Nach „Wieder öffnen“: `before` ist der geschlossene Stand davor, `now` der neue Status. */
      reopened: (id: string, before: PreviousState, now: string): void =>
        entry(`${id} wieder offen`, `${id} wieder erledigt`, () =>
          revertStatus(sheets, id, now.trim() || 'offen', before, startOfDay(new Date())),
        ),
      ownerChanged: (id: string, now: string, before: string): void =>
        entry(
          now.trim() ? `${id}: Owner ${ownerPhrase(team, now)}` : `${id}: Owner entfernt`,
          before.trim()
            ? `${id}: Owner wieder ${ownerPhrase(team, before)}`
            : `${id}: wieder ohne Owner`,
          () => revertOwner(sheets, id, now, before),
        ),
      noteAdded: (id: string, change: NoteChange): void =>
        entry(`Notiz zu ${id} gespeichert`, `Notiz zu ${id} entfernt`, () =>
          revertNote(sheets, id, change),
        ),
      /** Nach dem Anlegen. `onUndone` läuft, wenn die Zeile wieder geleert ist (z. B. offenes Detail schließen). */
      created: (id: string, title: string, onUndone?: () => void): void =>
        entry(`${id} angelegt`, `${id} wieder entfernt`, async () => {
          await clearCreatedTodo(sheets, id, title);
          onUndone?.();
        }),
    };
  }, [push, sheets, qc, team]);
}
