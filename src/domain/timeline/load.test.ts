import { describe, expect, it } from 'vitest';
import { monthLoads } from './load';
import { day, item, TODAY } from './test-helpers';

const month = (m: number, size: 1 | 2 | 3) => item({ start: day(2027, m, 10), size });
const many = (m: number, total: number) => [
  ...Array.from({ length: Math.floor(total / 3) }, () => month(m, 3)),
  ...(total % 3 ? [month(m, (total % 3) as 1 | 2)] : []),
];

describe('monthLoads', () => {
  it('markiert volle Monate als Engpass', () => {
    const loads = monthLoads(
      [...many(1, 11), ...many(2, 5), ...many(3, 5), ...many(4, 3), ...many(5, 6)],
      TODAY,
    );
    expect(loads.map((l) => l.total)).toEqual([0, 11, 5, 5, 3, 6]);
    expect(loads.map((l) => l.tight)).toEqual([false, true, true, true, true, true]);
  });

  it('zählt Zeiträume je Monat und ignoriert Lectures und Umgesetztes', () => {
    const loads = monthLoads(
      [
        item({ start: day(2026, 10, 1), end: day(2027, 1, 5), status: 'offen', size: 2 }),
        item({ lane: 'Lectures', start: day(2027, 8, 1) }),
        item({ status: 'umgesetzt', start: day(2027, 8, 1) }),
      ],
      TODAY,
    );
    expect(loads.map((l) => [l.key, l.total, l.count])).toEqual([
      ['2026-12', 2, 1],
      ['2027-01', 2, 1],
    ]);
    expect(monthLoads([], TODAY)).toEqual([]);
  });
});
