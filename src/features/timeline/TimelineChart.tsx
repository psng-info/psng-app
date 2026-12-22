import { useEffect, useRef, useState } from 'react';
import {
  buildAxis,
  dateLabel,
  layoutLanes,
  type Axis,
  type Lane,
  type MonthLoad,
  type Period,
  type PlacedItem,
  type TimelineItem,
} from '@/domain/timeline';
import { cn } from '@/ui/lib/utils';
import { ItemBar, ItemShape, SHAPE_BOX } from './ItemShape';

const NAME_WIDTH = 120;
const MIN_TRACK = 760;
const ROW = 26;
const GAP = 4;
/** Rand links und rechts, damit Formen an den Enden nicht abgeschnitten werden. */
const PAD = 14;
/** Ab dieser Breite passen die Monatsinitialen, darunter nur Quartale. */
const MONTH_MIN = 26;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function tickLabel(month: Axis['months'][number]): string {
  if (month.width >= MONTH_MIN) {
    return month.date.toLocaleDateString('de-DE', { month: 'narrow' });
  }
  const m = month.date.getMonth();
  return m % 3 === 0 && month.width * 3 >= MONTH_MIN ? `Q${m / 3 + 1}` : '';
}

function yearSpans(axis: Axis): { year: number; x: number; width: number }[] {
  const spans: { year: number; x: number; width: number }[] = [];
  for (const m of axis.months) {
    const year = m.date.getFullYear();
    const last = spans.at(-1);
    if (last?.year === year) last.width += m.width;
    else spans.push({ year, x: m.x, width: m.width });
  }
  return spans;
}

function Entry({
  placed,
  selected,
  onOpen,
}: {
  placed: PlacedItem;
  selected: boolean;
  onOpen: (item: TimelineItem) => void;
}) {
  const { item, x, barWidth, level, side, labelWidth } = placed;
  const isBar = item.end !== null;
  const shapeWidth = isBar ? barWidth : SHAPE_BOX;
  const start = isBar ? x : x - SHAPE_BOX / 2;
  const left = side === 'right' ? start : start - labelWidth - GAP;
  const label = `${item.title}, ${dateLabel(item)}, ${item.status}, ${item.lane}${item.isBpsa ? ', BPSA' : ''}`;
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      title={item.title}
      aria-label={label}
      aria-pressed={selected}
      style={{ left, top: level * ROW + 1, width: shapeWidth + GAP + labelWidth }}
      className={cn(
        'hover:bg-surface-2 aria-pressed:bg-accent-soft absolute flex h-6 items-center gap-1 rounded-sm text-left',
        side === 'left' && 'flex-row-reverse',
      )}
    >
      {isBar ? (
        <ItemBar status={item.status} isBpsa={item.isBpsa} width={shapeWidth} />
      ) : (
        <ItemShape item={item} />
      )}
      <span
        style={{ width: labelWidth }}
        className={cn('truncate text-[13px]', side === 'left' && 'text-right')}
      >
        {item.title}
      </span>
    </button>
  );
}

/** Zeitstrahl ab 1024 px: eine Zeile je Bereich, Engpässe als Band mit Summe, Heute-Linie. */
export function TimelineChart({
  items,
  lanes,
  loads,
  today,
  period,
  selectedId,
  onOpen,
}: {
  items: TimelineItem[];
  lanes: ReadonlySet<Lane>;
  loads: MonthLoad[];
  today: Date;
  period: Period;
  selectedId: string | null;
  onOpen: (item: TimelineItem) => void;
}) {
  const [ref, measured] = useWidth();
  const axis = buildAxis(
    items,
    today,
    period,
    Math.max(measured - NAME_WIDTH - 2 * PAD, MIN_TRACK),
  );
  const layout = layoutLanes(items, axis, lanes, today);
  const todayX = axis.x(today);
  const todayShown = today >= axis.start && today < axis.end;
  const bands = loads.flatMap((l) => {
    const month = l.tight ? axis.months.find((m) => m.key === l.key) : undefined;
    return month ? [{ ...month, total: l.total }] : [];
  });

  return (
    <div ref={ref} className="border-line bg-surface overflow-x-auto rounded-lg border">
      <div className="relative" style={{ width: NAME_WIDTH + axis.width + 2 * PAD }}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0"
          style={{ left: NAME_WIDTH + PAD, width: axis.width }}
        >
          <div
            className="bg-surface-2/50 absolute inset-y-0"
            style={{ left: todayX, width: Math.max(axis.width - todayX, 0) }}
          />
          {bands.map((b) => (
            <div
              key={b.key}
              className="bg-warn-soft absolute inset-y-0"
              style={{ left: b.x, width: b.width }}
            />
          ))}
          {todayShown && (
            <div className="bg-accent-brand absolute inset-y-0 w-0.5" style={{ left: todayX }} />
          )}
        </div>

        <div className="border-line relative flex h-20 border-b">
          <div className="bg-surface sticky left-0 z-10 shrink-0" style={{ width: NAME_WIDTH }} />
          <div
            className="relative font-mono text-[12px]"
            style={{ width: axis.width, marginInline: PAD }}
          >
            {yearSpans(axis).map((y) => (
              <span
                key={y.year}
                className="border-line-strong absolute top-0 border-l pl-1 font-semibold"
                style={{ left: y.x, width: y.width }}
              >
                {y.year}
              </span>
            ))}
            {axis.months.map((m) => (
              <span
                key={m.key}
                className="text-muted absolute top-5 text-center"
                style={{ left: m.x, width: m.width }}
              >
                {tickLabel(m)}
              </span>
            ))}
            {bands.map((b) => (
              <span
                key={b.key}
                className="text-warn absolute top-10 text-center font-semibold whitespace-nowrap"
                style={{ left: b.x, width: b.width }}
                title={`Engpass, Summe ${b.total}`}
              >
                <span className="sr-only">
                  Engpass {b.date.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })},
                  Summe{' '}
                </span>
                {b.total}
              </span>
            ))}
            {todayShown && (
              <span
                className="text-accent absolute bottom-0 -translate-x-1/2 font-semibold"
                style={{ left: todayX }}
              >
                Heute
              </span>
            )}
          </div>
        </div>

        {layout.map(({ lane, placed, levels }) => (
          <section
            key={lane}
            aria-label={lane}
            className="border-line relative flex border-b last:border-b-0"
          >
            <h3
              className="bg-surface sticky left-0 z-10 shrink-0 px-2 py-1 text-[13px] leading-6 font-semibold"
              style={{ width: NAME_WIDTH }}
            >
              {lane}
            </h3>
            <div
              className="relative"
              style={{ width: axis.width, marginInline: PAD, height: Math.max(levels, 1) * ROW }}
            >
              {placed.map((p) => (
                <Entry
                  key={p.item.id}
                  placed={p}
                  selected={selectedId === p.item.id}
                  onOpen={onOpen}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Legende zu den Formen. */
export function TimelineLegend() {
  return (
    <ul
      aria-label="Legende"
      className="text-muted flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]"
    >
      {(['umgesetzt', 'geplant', 'offen'] as const).map((status) => (
        <li key={status} className="flex items-center gap-1">
          <ItemShape item={{ status, size: 2, isBpsa: false }} />
          {status}
        </li>
      ))}
      <li className="flex items-center gap-1">
        <ItemShape item={{ status: 'geplant', size: 2, isBpsa: true }} />
        BPSA-Talk
      </li>
      <li className="flex items-center gap-1">
        <ItemBar status="geplant" width={24} />
        Zeitraum
      </li>
    </ul>
  );
}
