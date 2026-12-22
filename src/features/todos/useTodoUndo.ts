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

/** Titel in Anführungszeichen, lange werden gekürzt. Ohne Titel die ID. */
export function todoName(id: string, title: string | undefined): string {
  const t = title?.trim();
  if (!t) return id;
  return `„${t.length > 40 ? `${t.slice(0, 39).trimEnd()}…` : t}“`;
}

/**
 * Legt die To-do-Aktionen auf den globalen Rückgängig-Stapel. Jeder Eintrag schreibt per Konfliktprüfung zurück
 * (siehe `revert*` in repos/todos.ts) und lädt danach die To-dos neu, auch wenn es einen Konflikt gab.
 * Meldungen nennen den Titel (`titles`: ID → Titel), die ID steht nur im Detail.
 */
export function useTodoUndo(team: readonly Person[], titles: ReadonlyMap<string, string>) {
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

    const name = (id: string): string => todoName(id, titles.get(id));

    return {
      /** Nach dem Abhaken: `prev` ist der Stand davor. */
      completed: (id: string, prev: PreviousState, onUndone?: () => void): void =>
        entry(`${name(id)} erledigt`, `${name(id)} wieder offen`, async () => {
          await revertStatus(sheets, id, 'erledigt', prev, startOfDay(new Date()));
          onUndone?.();
        }),
      /** Nach „Wieder öffnen“: `before` ist der geschlossene Stand davor, `now` der neue Status. */
      reopened: (id: string, before: PreviousState, now: string): void =>
        entry(`${name(id)} wieder offen`, `${name(id)} wieder erledigt`, () =>
          revertStatus(sheets, id, now.trim() || 'offen', before, startOfDay(new Date())),
        ),
      ownerChanged: (id: string, now: string, before: string): void =>
        entry(
          now.trim()
            ? `${name(id)}: Owner ${ownerPhrase(team, now)}`
            : `${name(id)}: Owner entfernt`,
          before.trim()
            ? `${name(id)}: Owner wieder ${ownerPhrase(team, before)}`
            : `${name(id)}: wieder ohne Owner`,
          () => revertOwner(sheets, id, now, before),
        ),
      noteAdded: (id: string, change: NoteChange): void =>
        entry(`Notiz zu ${name(id)} gespeichert`, `Notiz zu ${name(id)} entfernt`, () =>
          revertNote(sheets, id, change),
        ),
      /** Nach dem Anlegen. `onUndone` läuft, wenn die Zeile wieder geleert ist (z. B. offenes Detail schließen). */
      created: (id: string, title: string, onUndone?: () => void): void =>
        entry(
          `${todoName(id, title)} angelegt`,
          `${todoName(id, title)} wieder entfernt`,
          async () => {
            await clearCreatedTodo(sheets, id, title);
            onUndone?.();
          },
        ),
    };
  }, [push, sheets, qc, team, titles]);
}
