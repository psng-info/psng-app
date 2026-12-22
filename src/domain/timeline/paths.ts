import { norm } from '@/domain/text';
import { monthAxis, monthIndex } from './axis';
import { stackItems } from './layout';
import type { PathLayout, PlacedPath, TimelineItem, TimelinePath } from './types';

/** Höhen in px: Überschrift je Weg, eine Ebene mit Punkten, Abstand zum nächsten Weg. */
export const PATH_HEAD = 24;
export const PATH_ROW = 26;
const PATH_GAP = 16;
const MIN_MONTHS = 6;

/**
 * Trennt Schritte möglicher Wege von der Planung. Wege sind Alternativen und zählen deshalb weder
 * in Liste, Filtern noch Engpässen. Reihenfolge wie im Sheet, die erste Schreibweise gilt.
 */
export function splitPaths(all: TimelineItem[]): {
  items: TimelineItem[];
  paths: TimelinePath[];
} {
  const items: TimelineItem[] = [];
  const paths = new Map<string, TimelinePath>();
  for (const item of all) {
    if (!item.path) {
      items.push(item);
      continue;
    }
    const key = norm(item.path);
    const path = paths.get(key) ?? { name: item.path, items: [] };
    path.items.push(item);
    paths.set(key, path);
  }
  for (const path of paths.values()) {
    path.items.sort((a, b) => a.start.getTime() - b.start.getTime());
  }
  return { items, paths: [...paths.values()] };
}

/** Gemeinsame Achse aller Wege und je Weg eine Zeile. Erwartet mindestens einen Schritt. */
export function layoutPaths(paths: TimelinePath[], width: number): PathLayout {
  const steps = paths.flatMap((p) => p.items);
  const first = Math.min(...steps.map((i) => monthIndex(i.start)));
  const last = Math.max(first + MIN_MONTHS - 1, ...steps.map((i) => monthIndex(i.end ?? i.start)));
  const axis = monthAxis(first, last, width);
  let height = 0;
  const lanes = paths.map((path): PlacedPath => {
    const stacked = stackItems(path.items, axis, null);
    const lane = {
      name: path.name,
      ...stacked,
      y: height,
      height: PATH_HEAD + Math.max(stacked.levels, 1) * PATH_ROW + PATH_GAP,
    };
    height += lane.height;
    return lane;
  });
  return { axis, lanes, height };
}
