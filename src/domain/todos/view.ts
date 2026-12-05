import { daysFrom } from '@/domain/dates';
import type { Person } from '@/domain/people';
import { norm } from '@/domain/text';
import { belongsTo } from './belongs';
import { DUE_GROUPS, dueGroupOf } from './due';
import { TILES, type Tile } from './tiles';
import type { Todo } from './types';

/* ---------- Sortierung ---------- */

const prioRank = (p: string): number => ({ A: 0, B: 1, C: 2 })[p] ?? 3;

/** Offene vor erledigten, überfällige zuerst, dann Prio, Deadline (ohne zuletzt), ID. */
export function sortTodos(a: Todo, b: Todo): number {
  return (
    Number(a.isDone) - Number(b.isDone) ||
    Number(b.late) - Number(a.late) ||
    prioRank(a.prio) - prioRank(b.prio) ||
    (a.deadline?.getTime() ?? Infinity) - (b.deadline?.getTime() ?? Infinity) ||
    a.id.localeCompare(b.id, 'de', { numeric: true })
  );
}

/* ---------- Filter ---------- */

export type SinceKey = '' | '0' | '7' | '30' | 'old';

export const SINCE_LABELS: Record<SinceKey, string> = {
  '': 'egal wann',
  '0': 'heute',
  '7': 'letzte 7 Tage',
  '30': 'letzte 30 Tage',
  old: 'vor über 14 Tagen',
};

export interface TodoFilters {
  q: string;
  person: string | null;
  area: string | null;
  since: SinceKey;
  showDone: boolean;
  tile: string | null;
}

export const EMPTY_FILTERS: TodoFilters = {
  q: '',
  person: null,
  area: null,
  since: '',
  showDone: false,
  tile: null,
};

export function sinceOk(t: Todo, since: SinceKey, today: Date): boolean {
  if (!since) return true;
  if (!t.touched) return since === 'old';
  const ago = -daysFrom(t.touched, today);
  return since === 'old' ? ago > 14 : ago <= Number(since);
}

export interface FilterOptions {
  tiles?: readonly Tile[];
  /** Team aus dem Tab Zugang. Der Personenfilter sucht darin die Person und prüft mit `belongsTo`. */
  people?: readonly Person[];
  /** Vornamen der Koordination-Inhaber (für die Übergangsregel in `belongsTo`). */
  koordinationHolders?: readonly string[];
  /** Diese IDs bleiben trotz Erledigt-Filter und Kachel sichtbar (gerade abgehakt, noch am Speichern). */
  keepIds?: ReadonlySet<string>;
}

/** Text aller Zellen einer Zeile für die Suche. */
const haystack = (t: Todo): string =>
  norm(
    Object.values(t.raw)
      .filter((v): v is string => typeof v === 'string')
      .join(' '),
  );

export function filterTodos(
  todos: Todo[],
  f: TodoFilters,
  today: Date,
  opts: FilterOptions = {},
): Todo[] {
  const tile = f.tile ? (opts.tiles ?? TILES).find((x) => x.key === f.tile) : undefined;
  const words = norm(f.q).split(' ').filter(Boolean);
  const holders = opts.koordinationHolders ?? [];
  const person = f.person ? opts.people?.find((p) => p.name === f.person) : undefined;
  // Unbekannte Person (nicht im Team): nichts passt.
  if (f.person && !person) return [];
  return todos.filter((t) => {
    if (person && !belongsTo(t, person, holders)) return false;
    if (f.area && t.area !== f.area) return false;
    if (!sinceOk(t, f.since, today)) return false;
    if (words.length > 0) {
      // Jedes Wort muss irgendwo in der Zeile stehen, Reihenfolge egal. Suche findet auch Erledigtes.
      const hay = haystack(t);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    if (opts.keepIds?.has(t.id)) return true;
    if (!(f.showDone || !t.isDone || f.since || words.length > 0)) return false;
    return !tile || tile.test(t);
  });
}

export interface CountedOption {
  value: string;
  label: string;
  count: number;
}

/** Personen des Teams mit Zahl ihrer offenen To-dos (über `belongsTo`), meiste zuerst. Ohne offene To-dos fallen sie weg. */
export function personOptions(
  todos: Todo[],
  people: readonly Person[],
  koordinationHolders: readonly string[] = [],
): CountedOption[] {
  return people
    .map((p) => ({
      value: p.name,
      label: p.name,
      count: todos.filter((t) => !t.isDone && belongsTo(t, p, koordinationHolders)).length,
    }))
    .filter((o) => o.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'de'));
}

/** Alle Bereiche (auch ohne offene To-dos), alphabetisch, mit Zahl offener. */
export function areaOptions(todos: Todo[]): CountedOption[] {
  const names = [...new Set(todos.map((t) => t.area).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'de'),
  );
  return names.map((value) => ({
    value,
    label: value,
    count: todos.filter((t) => !t.isDone && t.area === value).length,
  }));
}

/* ---------- Gruppen ---------- */

export interface Bucket {
  key: string;
  label: string;
  todos: Todo[];
}

/**
 * Gruppen nach Fälligkeit (Überfällig, Diese Woche, Später, Ohne Deadline), leere fehlen.
 * Innerhalb einer Gruppe nach `sortTodos` sortiert. Dieselbe Einteilung wie „Meine To-dos“.
 */
export function groupByDue(todos: Todo[], today: Date): Bucket[] {
  return DUE_GROUPS.map((group) => ({
    key: group,
    label: group,
    todos: todos.filter((t) => dueGroupOf(t, today) === group).sort(sortTodos),
  })).filter((b) => b.todos.length > 0);
}
