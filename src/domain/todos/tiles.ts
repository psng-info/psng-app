import type { ConflictFn, Todo } from './types';

export interface Tile {
  key: string;
  label: string;
  /** crit = rot, warn = gelb, sonst neutral. Die Bedeutung steht immer auch im Text. */
  level?: 'crit' | 'warn';
  test: (t: Todo) => boolean;
}

/**
 * Lage-Kacheln. Mit `conflict` (vom HR-Feature) kommt „Widerspruch HR“ am Ende dazu, sonst fehlt die Kachel.
 * Erledigte haben keine Kachel, sie kommen über den Filter „Erledigte anzeigen“.
 */
export function tilesFor(conflict?: ConflictFn): Tile[] {
  const tiles: Tile[] = [
    { key: 'late', label: 'Überfällig', level: 'crit', test: (t) => t.late },
    { key: 'week', label: 'Diese Woche', level: 'warn', test: (t) => t.week },
    { key: 'wait', label: 'Wartet', level: 'warn', test: (t) => t.waiting },
    { key: 'noowner', label: 'Ohne Owner', test: (t) => !t.isDone && t.owners.length === 0 },
    { key: 'a', label: 'Prio A', level: 'crit', test: (t) => !t.isDone && t.prio === 'A' },
  ];
  if (conflict) {
    tiles.push({
      key: 'hr',
      label: 'Widerspruch HR',
      level: 'crit',
      test: (t) => !t.isDone && conflict(t) !== null,
    });
  }
  return tiles;
}

/** Kacheln ohne HR. */
export const TILES: readonly Tile[] = tilesFor();
