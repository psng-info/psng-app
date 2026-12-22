import { addDays } from '@/domain/dates';
import { monthIndex, monthStart } from './axis';
import { LANES } from './types';
import type { Axis, Lane, LaneLayout, PlacedItem, TimelineItem } from './types';

const RADIUS = 8;
const GAP = 6;
const CLEARANCE = 6;
const MIN_BAR = 12;
/** So viel Text soll mindestens stehen bleiben, wenn eine Beschriftung gekürzt wird. */
const MIN_LABEL = 110;

type Span = [from: number, to: number];

const visible = (item: TimelineItem, axis: Axis): boolean =>
  item.start < axis.end && (item.end ?? item.start) >= axis.start;

/**
 * Seite und Breite der Beschriftung. Vergangenes bleibt möglichst links der Heute-Linie, Kommendes
 * rechts davon, damit kein Titel über die Linie läuft.
 */
function labelOf(
  item: TimelineItem,
  axis: Axis,
  today: Date | null,
  from: number,
  to: number,
): Pick<PlacedItem, 'side' | 'labelWidth'> {
  const labelWidth = Math.min(220, item.title.length * 7 + 8);
  const leftEdge = from - GAP - labelWidth;
  const rightEdge = to + GAP + labelWidth;
  const line = today ? axis.x(today) : 0;
  if (today && item.start <= today) {
    const right = rightEdge <= line || leftEdge < 0;
    return { side: right && rightEdge <= axis.width ? 'right' : 'left', labelWidth };
  }
  if (rightEdge <= axis.width) return { side: 'right', labelWidth };
  const room = axis.width - to - GAP;
  if (leftEdge < line && room >= MIN_LABEL) return { side: 'right', labelWidth: room };
  return { side: 'left', labelWidth };
}

/** Position, Beschriftung und belegter Platz eines Punkts, noch ohne Ebene. */
function measure(
  item: TimelineItem,
  axis: Axis,
  today: Date | null,
): { placed: PlacedItem; span: Span } {
  let x = axis.x(item.start);
  let barWidth = 0;
  if (item.end) {
    const end = item.precision === 'Monat' ? addDays(item.end, 1) : item.end;
    barWidth = Math.max(MIN_BAR, axis.x(end) - x);
  } else if (item.precision === 'Monat') {
    const index = monthIndex(item.start);
    x = (axis.x(monthStart(index)) + axis.x(monthStart(index + 1))) / 2;
  }

  const from = item.end ? x : x - RADIUS;
  const to = item.end ? x + barWidth : x + RADIUS;
  const { side, labelWidth } = labelOf(item, axis, today, from, to);
  const span: Span =
    side === 'right' ? [from, to + GAP + labelWidth] : [from - GAP - labelWidth, to];

  return { placed: { item, x, barWidth, level: 0, side, labelWidth }, span };
}

const collides = (a: Span, b: Span): boolean => a[0] < b[1] + CLEARANCE && b[0] < a[1] + CLEARANCE;

/** Verteilt die Punkte auf Ebenen, sodass sich nichts überdeckt. */
export function stackItems(
  items: TimelineItem[],
  axis: Axis,
  today: Date | null,
): { placed: PlacedItem[]; levels: number } {
  const measured = items
    .filter((i) => visible(i, axis))
    .map((i) => measure(i, axis, today))
    .sort((a, b) => a.placed.x - b.placed.x);

  const levels: Span[][] = [];
  const placed = measured.map(({ placed: p, span }) => {
    let level = levels.findIndex((spans) => !spans.some((s) => collides(s, span)));
    if (level < 0) level = levels.push([]) - 1;
    levels[level]?.push(span);
    return { ...p, level };
  });
  return { placed, levels: levels.length };
}

/** Eine Zeile je Bereich mit Punkten. */
export function layoutLanes(
  items: TimelineItem[],
  axis: Axis,
  lanes: ReadonlySet<Lane>,
  today: Date | null = null,
): LaneLayout[] {
  return LANES.filter((lane) => lanes.has(lane)).flatMap((lane): LaneLayout[] => {
    const stacked = stackItems(
      items.filter((i) => i.lane === lane),
      axis,
      today,
    );
    return stacked.placed.length ? [{ lane, ...stacked }] : [];
  });
}
