import type { Todo } from './types';

/** Ein aufgelöster Verweis: Titel und Status der Zeile, oder „nicht gefunden“. */
export type LinkTarget =
  { id: string; found: true; title: string; status: string } | { id: string; found: false };

const key = (id: string): string => id.trim().toUpperCase();

/**
 * Verknüpfungen in beide Richtungen. Gepflegt wird nur die Spalte „Verknüpft“ im BPSA-Sheet,
 * die Rückrichtung (z. B. T52 → B01) erzeugt die App. Ergebnis: ID → verknüpfte IDs, ohne Doppelte
 * und ohne Selbstverweis, in der Reihenfolge des Auftretens. IDs, die es nicht gibt, bleiben drin.
 */
export function linkMap(todos: readonly Todo[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const add = (from: string, to: string): void => {
    if (!from || !to || from === to) return;
    const list = map.get(from) ?? [];
    if (!list.includes(to)) list.push(to);
    map.set(from, list);
  };
  for (const t of todos) {
    const id = key(t.id);
    for (const other of t.linked) {
      add(id, key(other));
      add(key(other), id);
    }
  }
  return map;
}

/** IDs → Titel und Status aus den geladenen To-dos (PSNG und BPSA). Nicht gefundene IDs: `found: false`. */
export function resolveLinks(ids: readonly string[], todos: readonly Todo[]): LinkTarget[] {
  return resolveIn(ids, byIdOf(todos));
}

const byIdOf = (todos: readonly Todo[]): Map<string, Todo> =>
  new Map(todos.map((t) => [key(t.id), t]));

function resolveIn(ids: readonly string[], byId: Map<string, Todo>): LinkTarget[] {
  return ids.map((id): LinkTarget => {
    const hit = byId.get(key(id));
    return hit
      ? { id: hit.id, found: true, title: hit.title, status: hit.status }
      : { id, found: false };
  });
}

/** Für jedes To-do mit Verknüpfungen: ID → aufgelöste Verweise (beide Richtungen). Schlüssel sind groß geschrieben. */
export function linkTargets(todos: readonly Todo[]): Map<string, LinkTarget[]> {
  const byId = byIdOf(todos);
  return new Map([...linkMap(todos)].map(([id, ids]) => [id, resolveIn(ids, byId)]));
}
