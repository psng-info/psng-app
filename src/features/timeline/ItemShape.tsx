import type { TimelineItem } from '@/domain/timeline';
import { cn } from '@/ui/lib/utils';

const DIAMETER = { 1: 8, 2: 11, 3: 14 } as const;

/** Kantenlänge der Form in px (mit Rand für die BPSA-Markierung). */
export const SHAPE_BOX = 24;

/**
 * Form eines Punktes: umgesetzt = gefüllter Kreis, geplant = Ring, offen = gefüllte Raute (etwas
 * größer, fällt am meisten auf). BPSA-Talks bekommen einen zusätzlichen Ring.
 */
export function ItemShape({ item }: { item: Pick<TimelineItem, 'status' | 'size' | 'isBpsa'> }) {
  const d = DIAMETER[item.size];
  const c = SHAPE_BOX / 2;
  const half = (d + 4) / 2;
  return (
    <svg
      aria-hidden="true"
      width={`${SHAPE_BOX / 16}rem`}
      height={`${SHAPE_BOX / 16}rem`}
      viewBox={`0 0 ${SHAPE_BOX} ${SHAPE_BOX}`}
      className="shrink-0"
    >
      {item.status === 'offen' ? (
        <path
          d={`M${c} ${c - half}L${c + half} ${c}L${c} ${c + half}L${c - half} ${c}Z`}
          className="fill-crit"
        />
      ) : item.status === 'geplant' ? (
        <circle
          cx={c}
          cy={c}
          r={d / 2 - 1.25}
          strokeWidth={2.5}
          className="fill-surface stroke-accent"
        />
      ) : (
        <circle cx={c} cy={c} r={d / 2} className="fill-muted" />
      )}
      {item.isBpsa && (
        <circle cx={c} cy={c} r={11} strokeWidth={1.5} className="stroke-accent2 fill-none" />
      )}
    </svg>
  );
}

/** Balken eines Zeitraums, gestrichelt umrandet, solange er nicht umgesetzt ist. */
export function ItemBar({
  status,
  isBpsa = false,
  width,
}: {
  status: TimelineItem['status'];
  isBpsa?: boolean;
  width: number;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ width }}
      className={cn(
        'h-3 shrink-0 rounded-full',
        status === 'umgesetzt' && 'bg-muted',
        status === 'geplant' && 'border-accent bg-accent-soft border-2 border-dashed',
        status === 'offen' && 'border-crit bg-crit-soft border-2 border-dashed',
        isBpsa && 'ring-accent2 ring-2',
      )}
    />
  );
}
