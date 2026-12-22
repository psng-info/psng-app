import { describe, expect, it } from 'vitest';
import { buildAxis } from './axis';
import { day, item, TODAY } from './test-helpers';

const items = [
  item({ start: day(2026, 3, 1) }),
  item({ start: day(2027, 2, 1), end: day(2027, 9, 30) }),
];
const keys = (a: ReturnType<typeof buildAxis>) => [a.months[0]?.key, a.months.at(-1)?.key];

describe('buildAxis', () => {
  it('wählt die Monate je Zeitraum', () => {
    expect(keys(buildAxis(items, TODAY, 'alles', 1000))).toEqual(['2026-03', '2027-09']);
    expect(keys(buildAxis(items, TODAY, 'rueckblick', 1000))).toEqual(['2026-03', '2026-12']);
    expect(keys(buildAxis(items, TODAY, 'ausblick', 1000))).toEqual(['2026-12', '2027-09']);
    expect(keys(buildAxis([], TODAY, 'alles', 1000))).toEqual(['2026-12', '2027-06']);
    expect(keys(buildAxis([], TODAY, 'rueckblick', 1000))).toEqual(['2026-12', '2026-12']);
  });

  it('gewichtet alte Monate halb und füllt die Breite', () => {
    const axis = buildAxis(items, TODAY, 'alles', 1000);
    const [old] = axis.months;
    const recent = axis.months.at(-1);
    expect((recent?.width ?? 0) / (old?.width ?? 1)).toBeCloseTo(2);
    expect(axis.months.reduce((s, m) => s + m.width, 0)).toBeCloseTo(1000, 8);
  });

  it('rechnet linear im Monat und begrenzt', () => {
    const axis = buildAxis([], TODAY, 'ausblick', 700);
    expect(axis.x(day(2027, 1, 1))).toBeCloseTo(100);
    expect(axis.x(day(2027, 4, 16))).toBeCloseTo(450);
    expect(axis.x(day(2020, 1, 1))).toBe(0);
    expect(axis.x(day(2030, 1, 1))).toBe(700);
    expect(axis.end).toEqual(day(2027, 7, 1));
  });
});
