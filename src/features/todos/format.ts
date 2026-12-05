import { formatShort } from '@/domain/dates';
import type { Person } from '@/domain/people';
import { tokensOf, type ConflictFn, type Todo } from '@/domain/todos';
import { initialsOf } from '@/ui/blocks/initials';

/** „31.12. · in 35 T.“, „20.11. · 6 T. drüber“, „26.11. · heute“. */
export function dueLabel(t: Todo, today: Date): string {
  if (!t.deadline || t.dd === null) return '';
  const rel = t.dd === 0 ? 'heute' : t.dd > 0 ? `in ${t.dd} T.` : `${-t.dd} T. drüber`;
  return `${formatShort(t.deadline, today)} · ${rel}`;
}

/**
 * Fälligkeit für die Zeilenliste: überfällig „14 T. drüber“, sonst „heute“, „morgen“ oder das Datum.
 * `late` ist wahr nur für offene, überfällige To-dos. Leer ohne Deadline.
 */
export function dueShort(t: Todo, today: Date): { text: string; late: boolean } {
  if (!t.deadline || t.dd === null) return { text: '', late: false };
  if (t.late) return { text: `${-t.dd} T. drüber`, late: true };
  if (t.dd === 0) return { text: 'heute', late: false };
  if (t.dd === 1) return { text: 'morgen', late: false };
  return { text: formatShort(t.deadline, today), late: false };
}

/** Owner für die Meta-Zeile: Kürzel aus der Spalte Owner, sonst Initialen der Verantwortlichen, sonst „Ohne Owner“. */
export function ownerLabel(t: Todo): string {
  const tokens = tokensOf(t.owner);
  if (tokens.length) return tokens.join(', ');
  if (t.owners.length) return t.owners.map(initialsOf).join(', ');
  return 'Ohne Owner';
}

/** Auswahl für Owner: eine Option je Kürzel („Anna Beispiel (AB)“), nach Name sortiert. */
export function ownerOptions(team: readonly Person[]): { value: string; label: string }[] {
  return [...new Map(team.map((p) => [p.kuerzel.toLowerCase(), p])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
    .map((p) => ({ value: p.kuerzel, label: `${p.name} (${p.kuerzel})` }));
}

/** Erledigt oder verworfen: das Häkchen ist gesetzt und lässt sich wieder lösen. */
export const isClosedDone = (t: Todo): boolean =>
  t.status === 'erledigt' || t.status === 'verworfen';

/** Nur https-Links werden Links, alles andere bleibt Text. */
export const isSafeLink = (s: string): boolean => /^https:\/\//.test(s);

export type { ConflictFn };
