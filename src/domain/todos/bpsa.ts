import { norm } from '@/domain/text';
import { STATUSES, type Todo } from './types';
import { sortTodos, type CountedOption } from './view';

/** Status-Filter: „aktiv“ = offen und läuft (Standard), „alle“, oder ein einzelner Status. */
export type BpsaStatus = 'aktiv' | 'alle' | (typeof STATUSES)[number];

export interface BpsaFilters {
  q: string;
  status: BpsaStatus;
  prio: string | null;
  context: string | null;
  area: string | null;
}

export const EMPTY_BPSA_FILTERS: BpsaFilters = {
  q: '',
  status: 'aktiv',
  prio: null,
  context: null,
  area: null,
};

export const BPSA_STATUS_LABELS: Record<BpsaStatus, string> = {
  aktiv: 'offen und läuft',
  alle: 'alle',
  offen: 'offen',
  läuft: 'läuft',
  wartet: 'wartet',
  geparkt: 'geparkt',
  erledigt: 'erledigt',
  verworfen: 'verworfen',
};

export function isBpsaStatus(v: string): v is BpsaStatus {
  return v === 'aktiv' || v === 'alle' || (STATUSES as readonly string[]).includes(v);
}

/** Text aller Zellen einer Zeile für die Suche. */
const haystack = (t: Todo): string =>
  norm(
    Object.entries(t.raw)
      .filter((e): e is [string, string] => e[0] !== '_row' && typeof e[1] === 'string')
      .map((e) => e[1])
      .join(' '),
  );

/** Filtert und sortiert BPSA-To-dos (nach `sortTodos`). */
export function filterBpsa(todos: Todo[], f: BpsaFilters): Todo[] {
  const words = norm(f.q).split(' ').filter(Boolean);
  return todos
    .filter((t) => {
      if (f.status === 'aktiv' ? t.status !== 'offen' && t.status !== 'läuft' : false) return false;
      if (f.status !== 'aktiv' && f.status !== 'alle' && t.status !== f.status) return false;
      if (f.prio && t.prio !== f.prio) return false;
      if (f.context && t.context !== f.context) return false;
      if (f.area && t.area !== f.area) return false;
      return words.every((w) => haystack(t).includes(w));
    })
    .sort(sortTodos);
}

/** Werte der Spalte Kontext mit Zahl der To-dos (alle Status), alphabetisch. */
export function contextOptions(todos: Todo[]): CountedOption[] {
  const names = [...new Set(todos.map((t) => t.context).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'de'),
  );
  return names.map((value) => ({
    value,
    label: value,
    count: todos.filter((t) => t.context === value).length,
  }));
}
