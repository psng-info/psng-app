import type { Person } from '@/domain/people';
import { belongsTo } from './belongs';
import { DUE_GROUPS, dueGroupOf, type DueGroup } from './due';
import { linkMap } from './links';
import type { Todo } from './types';

/** Gruppen von „Meine To-dos“: dieselben wie in der Liste aller To-dos (siehe `due.ts`). */
export const MINE_GROUPS = DUE_GROUPS;
export type MineGroup = DueGroup;

/** Eine Zeile der Ansicht: das To-do und darunter verknüpfte BPSA-To-dos (nur unter PSNG-Zeilen). */
export interface MineItem {
  todo: Todo;
  children: Todo[];
}

export interface MineGroupResult {
  group: MineGroup;
  items: MineItem[];
}

export interface MineOptions {
  /** Die betrachtete Person. */
  person: Person;
  koordinationHolders?: readonly string[];
  /** BPSA-Zeilen einbeziehen. Der Aufrufer setzt es nur, wenn die betrachtete Person UND die Anmeldung Rolle bpsa haben. */
  includeBpsa: boolean;
  /** Auch Status „geparkt“. */
  includeParked?: boolean;
  /** Diese IDs bleiben trotz Statusfilter sichtbar (gerade abgehakt, dann in „Erledigt“). */
  keepIds?: ReadonlySet<string>;
}

const key = (id: string): string => id.trim().toUpperCase();

/** Standard: offen (auch leer), läuft und wartet (eigene To-dos, die auf andere warten, gehören zu mir). Mit `includeParked` zusätzlich geparkt. */
export function statusShown(todo: Todo, includeParked: boolean): boolean {
  const s = todo.status.trim().toLowerCase();
  return (
    s === '' ||
    s === 'offen' ||
    s === 'läuft' ||
    s === 'wartet' ||
    (includeParked && s === 'geparkt')
  );
}

const PRIO_RANK: Record<string, number> = { A: 0, B: 1, C: 2 };
const prioRank = (t: Todo): number => PRIO_RANK[t.prio.trim().toUpperCase()] ?? 3;

/** Prio A, B, C, ohne Prio zuletzt, dann Deadline aufsteigend (ohne zuletzt), dann ID (Zahlen als Zahlen). */
export function compareMine(a: Todo, b: Todo): number {
  const byPrio = prioRank(a) - prioRank(b);
  if (byPrio) return byPrio;
  const da = a.deadline?.getTime() ?? Infinity;
  const db = b.deadline?.getTime() ?? Infinity;
  if (da !== db) return da < db ? -1 : 1;
  return a.id.localeCompare(b.id, 'de', { numeric: true });
}

export const mineGroupOf = dueGroupOf;

/**
 * „Meine To-dos“: Auswahl über `belongsTo`, Statusfilter, Gruppen nach Deadline, Sortierung.
 * Ist eine BPSA-Zeile mit einer ausgewählten PSNG-Zeile verknüpft (beide Richtungen), steht sie als Kind
 * direkt darunter und nicht noch einmal separat. Mehrere Eltern: das erste in der Sortierung. Nichts wird zusammengeführt.
 * Leere Gruppen fehlen im Ergebnis.
 */
export function mineTodos(all: readonly Todo[], today: Date, opts: MineOptions): MineGroupResult[] {
  const holders = opts.koordinationHolders ?? [];
  const selected = all
    .filter((t) => t.source === 'psng' || opts.includeBpsa)
    .filter((t) => statusShown(t, opts.includeParked ?? false) || opts.keepIds?.has(t.id))
    .filter((t) => belongsTo(t, opts.person, holders))
    .sort(compareMine);

  const parents = selected.filter((t) => t.source === 'psng');
  const links = linkMap(all);
  const childrenOf = new Map<Todo, Todo[]>();
  const nested = new Set<Todo>();
  for (const t of selected) {
    if (t.source !== 'bpsa') continue;
    const linked = links.get(key(t.id)) ?? [];
    const parent = parents.find((p) => linked.includes(key(p.id)));
    if (!parent) continue;
    nested.add(t);
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), t]);
  }

  return MINE_GROUPS.map((group) => ({
    group,
    items: selected
      .filter((t) => !nested.has(t) && mineGroupOf(t, today) === group)
      .map((todo) => ({ todo, children: childrenOf.get(todo) ?? [] })),
  })).filter((g) => g.items.length > 0);
}

/** Anzahl Karten einer Gruppe, Kinder eingerechnet. */
export const mineCount = (g: MineGroupResult): number =>
  g.items.reduce((n, i) => n + 1 + i.children.length, 0);
