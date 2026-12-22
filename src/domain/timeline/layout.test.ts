import { describe, expect, it } from 'vitest';
import { buildAxis } from './axis';
import { layoutLanes } from './layout';
import { day, item, TODAY } from './test-helpers';
import { LANES } from './types';

// Sieben Monate zu je 100 px, ab Dezember 2026.
const axis = buildAxis([], TODAY, 'ausblick', 700);
const all = new Set(LANES);

describe('layoutLanes', () => {
  it('hält die Reihenfolge der Bereiche und lässt leere weg', () => {
    const result = layoutLanes(
      [item({ lane: 'HR' }), item(), item({ lane: 'Verein', start: day(2025, 1, 1) })],
      axis,
      all,
    );
    expect(result.map((l) => l.lane)).toEqual(['Events', 'HR']);
    expect(layoutLanes([item()], axis, new Set())).toEqual([]);
  });

  it('stapelt überlappende Punkte', () => {
    const [lane] = layoutLanes(
      [item(), item({ start: day(2027, 1, 16) }), item({ start: day(2027, 5, 1) })],
      axis,
      all,
    );
    expect(lane?.placed.map((p) => p.level)).toEqual([0, 1, 0]);
    expect(lane?.levels).toBe(2);
  });

  it('setzt Monatspunkte in die Mitte und Balken mit Mindestbreite', () => {
    const [lane] = layoutLanes(
      [
        item({ precision: 'Monat', start: day(2027, 1, 1) }),
        item({ start: day(2027, 3, 1), end: day(2027, 3, 1) }),
        item({ precision: 'Monat', start: day(2027, 4, 1), end: day(2027, 4, 30) }),
      ],
      axis,
      all,
    );
    expect(lane?.placed[0]?.x).toBeCloseTo(150);
    expect(lane?.placed[1]?.barWidth).toBe(12);
    expect(lane?.placed[2]?.barWidth).toBeCloseTo(100);
  });

  it('beschriftet am rechten Rand links und begrenzt die Breite', () => {
    const [lane] = layoutLanes(
      [item({ start: day(2027, 6, 28), title: 'x'.repeat(100) })],
      axis,
      all,
    );
    expect(lane?.placed[0]).toMatchObject({ side: 'left', labelWidth: 220 });
  });

  it('lässt keinen Titel über die Heute-Linie laufen', () => {
    const today = day(2027, 3, 1);
    const title = 'x'.repeat(28);
    const [lane] = layoutLanes(
      [
        item({ start: day(2027, 2, 25), title }),
        item({ start: day(2027, 3, 5), title }),
        item({ start: day(2027, 5, 5), title }),
      ],
      axis,
      all,
      today,
    );
    expect(lane?.placed.map((p) => p.side)).toEqual(['left', 'right', 'right']);
    const last = lane?.placed[2];
    expect((last?.x ?? 0) + 14 + (last?.labelWidth ?? 0)).toBeCloseTo(axis.width);
  });
});
