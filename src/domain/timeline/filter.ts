import { formatDate, monthLabel, startOfDay } from '@/domain/dates';
import { monthIndex, monthKey, monthStart } from './axis';
import { HIDDEN_LANES, LANES, TIMELINE_STATUS } from './types';
import type { TimelineFilters, TimelineItem } from './types';

export const DEFAULT_FILTERS: TimelineFilters = {
  lanes: new Set(LANES.filter((l) => !HIDDEN_LANES.includes(l))),
  status: new Set(TIMELINE_STATUS),
  period: 'alles',
};

export function filterTimeline(
  items: TimelineItem[],
  filters: TimelineFilters,
  today: Date,
): TimelineItem[] {
  const day = startOfDay(today);
  const month = monthStart(monthIndex(today));
  return items.filter((i) => {
    if (!filters.lanes.has(i.lane) || !filters.status.has(i.status)) return false;
    if (filters.period === 'rueckblick') return i.start <= day;
    if (filters.period === 'ausblick') return (i.end ?? i.start) >= month;
    return true;
  });
}

export interface MonthGroup {
  key: string;
  date: Date;
  items: TimelineItem[];
}

/** Nach Monat des Beginns, darin nach Beginn und Reihenfolge der Bereiche. */
export function groupByMonth(items: TimelineItem[]): MonthGroup[] {
  const sorted = [...items].sort(
    (a, b) =>
      a.start.getTime() - b.start.getTime() || LANES.indexOf(a.lane) - LANES.indexOf(b.lane),
  );
  const groups: MonthGroup[] = [];
  for (const item of sorted) {
    const key = monthKey(item.start);
    const current = groups[groups.length - 1];
    if (current?.key === key) current.items.push(item);
    else groups.push({ key, date: monthStart(monthIndex(item.start)), items: [item] });
  }
  return groups;
}

/** Datum oder Zeitraum als Text, bei Genauigkeit Monat ohne Tag. */
export function dateLabel(item: TimelineItem): string {
  const { start, end } = item;
  if (item.precision === 'Tag') {
    return end ? `${formatDate(start)} bis ${formatDate(end)}` : formatDate(start);
  }
  if (!end || monthIndex(end) === monthIndex(start)) return monthLabel(start);
  const from =
    start.getFullYear() === end.getFullYear()
      ? monthLabel(start).replace(/ \d+$/, '')
      : monthLabel(start);
  return `${from} bis ${monthLabel(end)}`;
}
