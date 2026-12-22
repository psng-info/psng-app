import { describe, expect, it } from 'vitest';
import { monthLoads } from './load';
import { parseTimeline } from './parse';
import { layoutPaths, splitPaths } from './paths';
import { day, item, TODAY } from './test-helpers';

const steps = [
  item({ id: 'a', size: 3 }),
  item({ id: 'b', path: 'Weg B', start: day(2027, 9, 1), size: 3 }),
  item({ id: 'c', path: 'Weg A', start: day(2027, 8, 1) }),
  item({ id: 'd', path: 'weg b', start: day(2027, 7, 15) }),
];

describe('splitPaths', () => {
  it('trennt Wege ab, Reihenfolge wie im Sheet, Schritte nach Beginn', () => {
    const { items, paths } = splitPaths(steps);
    expect(items.map((i) => i.id)).toEqual(['a']);
    expect(paths.map((p) => p.name)).toEqual(['Weg B', 'Weg A']);
    expect(paths[0]?.items.map((i) => i.id)).toEqual(['d', 'b']);
  });

  it('Wege zählen nicht in die Last', () => {
    const loads = monthLoads(splitPaths(steps).items, TODAY);
    expect(loads.map((l) => l.key)).toEqual(['2026-12', '2027-01']);
  });

  it('die Spalte Weg ist optional', () => {
    const head = ['ID', 'Start', 'Titel', 'Zeile', 'Status'];
    const row = ['TL01', '15.01.2027', 'Beispiel', 'Events', 'offen'];
    expect(parseTimeline([head, row]).items[0]?.path).toBe('');
    const parsed = parseTimeline([
      [...head, 'Weg'],
      [...row, ' Weg A '],
    ]);
    expect(parsed.items[0]?.path).toBe('Weg A');
  });
});

describe('layoutPaths', () => {
  it('ganze gleich breite Monate, mindestens sechs, Wege untereinander', () => {
    const { axis, lanes, height } = layoutPaths(splitPaths(steps).paths, 600);
    expect(axis.months.map((m) => m.key)).toEqual([
      '2027-07',
      '2027-08',
      '2027-09',
      '2027-10',
      '2027-11',
      '2027-12',
    ]);
    expect(axis.months.every((m) => Math.round(m.width) === 100)).toBe(true);
    expect(lanes.map((l) => l.placed.length)).toEqual([2, 1]);
    expect(lanes[1]?.y).toBe(lanes[0]?.height);
    expect(height).toBe((lanes[0]?.height ?? 0) + (lanes[1]?.height ?? 0));
  });

  it('reicht bis zum Ende des spätesten Zeitraums', () => {
    const long = item({ path: 'A', start: day(2027, 7, 1), end: day(2028, 6, 30) });
    expect(layoutPaths(splitPaths([long]).paths, 600).axis.months).toHaveLength(12);
  });
});
