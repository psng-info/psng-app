import { monthIndex, monthKey, monthStart } from './axis';
import { TIGHT_FROM } from './types';
import type { MonthLoad, TimelineItem } from './types';

/** Last je Monat ab heute: offene und geplante Punkte ohne Lectures. */
export function monthLoads(items: TimelineItem[], today: Date): MonthLoad[] {
  const now = monthIndex(today);
  const spans = items
    .filter((i) => i.lane !== 'Lectures' && (i.status === 'geplant' || i.status === 'offen'))
    .map((i) => ({ from: monthIndex(i.start), to: monthIndex(i.end ?? i.start), size: i.size }))
    .filter((s) => s.to >= now);
  if (!spans.length) return [];

  const last = spans.reduce((max, s) => Math.max(max, s.to), now);
  return Array.from({ length: last - now + 1 }, (_, offset) => {
    const index = now + offset;
    const hits = spans.filter((s) => s.from <= index && index <= s.to);
    const total = hits.reduce((sum, s) => sum + s.size, 0);
    const date = monthStart(index);
    return { key: monthKey(date), date, total, count: hits.length, tight: total >= TIGHT_FROM };
  });
}
