import type { Axis, AxisMonth, Period, TimelineItem } from './types';

/** Fortlaufende Monatsnummer, zum Rechnen mit ganzen Monaten. */
export const monthIndex = (d: Date): number => d.getFullYear() * 12 + d.getMonth();

/** Erster Tag des Monats mit dieser Nummer. */
export const monthStart = (index: number): Date =>
  new Date(Math.floor(index / 12), ((index % 12) + 12) % 12, 1);

/** `2027-01` */
export const monthKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Zeitachse aus ganzen Monaten. Länger zurückliegende Monate sind halb so breit. */
export function buildAxis(items: TimelineItem[], today: Date, period: Period, width: number): Axis {
  const now = monthIndex(today);
  const starts = items.map((i) => monthIndex(i.start));
  const ends = items.map((i) => monthIndex(i.end ?? i.start));
  const first = period === 'ausblick' ? now : starts.reduce((a, b) => Math.min(a, b), now);
  const last = period === 'rueckblick' ? now : ends.reduce((a, b) => Math.max(a, b), now + 6);

  const weight = (index: number): number => (now - index > 6 ? 1 : 2);
  return monthAxis(first, last, width, weight);
}

/** Achse über ganze Monate (Monatsnummern), `weight` bestimmt die relative Breite. */
export function monthAxis(
  first: number,
  last: number,
  width: number,
  weight: (index: number) => number = () => 1,
): Axis {
  const indices = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const total = indices.reduce((sum, i) => sum + weight(i), 0);

  let before = 0;
  const months: AxisMonth[] = indices.map((index) => {
    const x = (before / total) * width;
    before += weight(index);
    const date = monthStart(index);
    return { key: monthKey(date), date, x, width: (before / total) * width - x };
  });

  const x = (d: Date): number => {
    const index = monthIndex(d);
    if (index < first) return 0;
    const month = months[index - first];
    if (!month) return width;
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return Math.min(width, Math.max(0, month.x + ((d.getDate() - 1) / days) * month.width));
  };

  return { start: monthStart(first), end: monthStart(last + 1), width, months, x };
}
