import type { Person } from '@/domain/people';
import { mineCount, mineTodos, type MineGroupResult } from './mine';
import { linkMap } from './links';
import { groupByDue, filterTodos, sortTodos, type TodoFilters } from './view';
import type { Tile } from './tiles';
import type { Todo } from './types';

/** Meine To-dos oder alle To-dos. */
export type ListScope = 'meine' | 'alle';

export interface ListInput {
  scope: ListScope;
  /** To-dos aus dem PSNG-Sheet. */
  psng: readonly Todo[];
  /** To-dos aus dem BPSA-Sheet. Leer ohne Rolle bpsa. Nur „Meine“ und „Alle“ zeigen sie. */
  bpsa: readonly Todo[];
  /** Angemeldete Person (für „Meine“). */
  person: Person;
  /** Team aus dem Tab Zugang (für den Personenfilter in „Alle“). */
  people: readonly Person[];
  koordinationHolders: readonly string[];
  filters: TodoFilters;
  /** Nur „Meine“: auch Status geparkt. */
  includeParked: boolean;
  tiles: readonly Tile[];
  /** Bleiben trotz Filtern sichtbar (gerade abgehakt oder noch am Speichern). */
  keepIds: ReadonlySet<string>;
}

export interface ListResult {
  /** Gruppen nach Fälligkeit, leere fehlen. Kinder sind verknüpfte BPSA-To-dos (nur „Meine“). */
  groups: MineGroupResult[];
  /** Zeilen insgesamt, Kinder eingerechnet. */
  shown: number;
  /** Offene To-dos der Ansicht ohne Filter: Basis für die Zahlen (Umschalter, Schnellfilter). */
  base: Todo[];
}

const flatten = (groups: MineGroupResult[]): Todo[] =>
  groups.flatMap((g) => g.items.flatMap((i) => [i.todo, ...i.children]));

/**
 * Die Liste der To-do-Ansicht. „Meine“: Auswahl über `belongsTo` (Owner-Prinzip), Standard offen und läuft,
 * BPSA-Zeilen als Kinder. „Alle“: alle PSNG-To-dos, Person-Filter über `belongsTo`.
 * Beide Ansichten teilen Suche, Schnellfilter, Bereich und Bearbeitet und gruppieren nach Fälligkeit.
 */
export function buildList(input: ListInput, today: Date): ListResult {
  const { filters: f, keepIds } = input;
  if (input.scope === 'alle') {
    // Wie in „Meine“: BPSA-Zeilen nur mit Rolle bpsa (dann ist `input.bpsa` gefüllt), nur lesen.
    const pool = [...input.psng, ...input.bpsa];
    const shown = filterTodos(pool, f, today, {
      tiles: input.tiles,
      people: input.people,
      koordinationHolders: input.koordinationHolders,
      keepIds,
    });
    const links = linkMap(pool);
    const parents = shown.filter((t) => t.source === 'psng');
    const childrenOf = new Map<Todo, Todo[]>();
    const nested = new Set<Todo>();
    for (const t of shown) {
      if (t.source !== 'bpsa') continue;
      const linked = links.get(t.id.trim().toUpperCase()) ?? [];
      const parent = [...parents]
        .sort(sortTodos)
        .find((p) => linked.includes(p.id.trim().toUpperCase()));
      if (!parent) continue;
      nested.add(t);
      childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), t]);
    }
    const groups = groupByDue(
      shown.filter((t) => !nested.has(t)),
      today,
    ).map((b) => ({
      group: b.key as MineGroupResult['group'],
      items: b.todos.map((todo) => ({ todo, children: childrenOf.get(todo) ?? [] })),
    }));
    return {
      groups,
      shown: shown.length,
      base: pool.filter((t) => !t.isDone),
    };
  }

  const all = [...input.psng, ...input.bpsa];
  const mine = {
    person: input.person,
    koordinationHolders: input.koordinationHolders,
    includeBpsa: input.bpsa.length > 0,
  };
  // Der Statusfilter (offen, läuft, geparkt) liegt in `mineTodos`, darum hier nichts über „Erledigte“ ausblenden.
  const filtered = filterTodos(all, { ...f, person: null, showDone: true }, today, {
    tiles: input.tiles,
    keepIds,
  });
  // Mit Suchbegriff zeigt „Meine“ auch eigene geparkte und erledigte Treffer.
  const searching = f.q.trim() !== '';
  const groups = mineTodos(filtered, today, {
    ...mine,
    includeParked: input.includeParked || searching,
    keepIds: searching ? new Set([...keepIds, ...filtered.map((t) => t.id)]) : keepIds,
  });
  return {
    groups,
    shown: groups.reduce((n, g) => n + mineCount(g), 0),
    base: flatten(mineTodos(all, today, mine)),
  };
}

/** Anzahl je Schnellfilter über der Basis (ohne Filter). */
export function tileCounts(base: readonly Todo[], tiles: readonly Tile[]): Record<string, number> {
  return Object.fromEntries(tiles.map((t) => [t.key, base.filter(t.test).length]));
}

/**
 * Zahlen am Umschalter „Meine | Alle“. Beide zählen dieselben Status (offen, läuft, wartet, ohne geparkt),
 * dieselben Zeilen (PSNG, dazu BPSA nur wenn die Liste „Meine“ sie auch enthält) und jede Zeile genau einmal.
 * „Meine“ ist damit immer eine Teilmenge von „Alle“, nie größer.
 */
export function scopeCounts(
  input: Pick<ListInput, 'psng' | 'bpsa' | 'person' | 'koordinationHolders'>,
  today: Date,
): Record<ListScope, number> {
  const includeBpsa = input.bpsa.length > 0;
  const all = [...input.psng, ...input.bpsa];
  const meine = flatten(
    mineTodos(all, today, {
      person: input.person,
      koordinationHolders: input.koordinationHolders,
      includeBpsa,
    }),
  ).length;
  // Wie die Alle-Liste ohne Filter: alles, was nicht erledigt, verworfen oder geparkt ist.
  const alle = all
    .filter((t) => t.source === 'psng' || includeBpsa)
    .filter((t) => !t.isDone).length;
  return { meine, alle };
}
