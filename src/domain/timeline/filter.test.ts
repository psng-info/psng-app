import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, dateLabel, filterTimeline, groupByMonth } from './filter';
import { day, item, TODAY } from './test-helpers';

const past = item({ id: 'a', start: day(2026, 5, 1), status: 'umgesetzt' });
const running = item({ id: 'b', start: day(2026, 11, 1), end: day(2026, 12, 2) });
const future = item({ id: 'c', start: day(2027, 2, 1) });
const hidden = item({ id: 'd', lane: 'Team Dynamics' });
const ids = (list: { id: string }[]) => list.map((i) => i.id);

describe('filterTimeline', () => {
  const all = [past, running, future, hidden];

  it('filtert Bereich, Status und Zeitraum', () => {
    expect(ids(filterTimeline(all, DEFAULT_FILTERS, TODAY))).toEqual(['a', 'b', 'c']);
    expect(ids(filterTimeline(all, { ...DEFAULT_FILTERS, period: 'rueckblick' }, TODAY))).toEqual([
      'a',
      'b',
    ]);
    expect(ids(filterTimeline(all, { ...DEFAULT_FILTERS, period: 'ausblick' }, TODAY))).toEqual([
      'b',
      'c',
    ]);
    expect(
      ids(filterTimeline(all, { ...DEFAULT_FILTERS, status: new Set(['umgesetzt']) }, TODAY)),
    ).toEqual(['a']);
  });
});

describe('groupByMonth', () => {
  it('sortiert nach Monat, Beginn und Bereich', () => {
    const groups = groupByMonth([
      future,
      item({ id: 'hr', lane: 'HR', start: day(2027, 1, 5) }),
      item({ id: 'ev', start: day(2027, 1, 5) }),
    ]);
    expect(groups.map((g) => g.key)).toEqual(['2027-01', '2027-02']);
    expect(ids(groups[0]?.items ?? [])).toEqual(['ev', 'hr']);
  });
});

describe('dateLabel', () => {
  it.each([
    [{ start: day(2027, 1, 5) }, '05.01.2027'],
    [{ start: day(2027, 1, 5), end: day(2027, 2, 6) }, '05.01.2027 bis 06.02.2027'],
    [{ precision: 'Monat' as const, start: day(2027, 1, 1) }, 'Januar 2027'],
    [
      { precision: 'Monat' as const, start: day(2027, 1, 1), end: day(2027, 3, 1) },
      'Januar bis März 2027',
    ],
    [
      { precision: 'Monat' as const, start: day(2026, 11, 1), end: day(2027, 2, 1) },
      'November 2026 bis Februar 2027',
    ],
  ])('%o', (over, label) => {
    expect(dateLabel(item(over))).toBe(label);
  });
});
