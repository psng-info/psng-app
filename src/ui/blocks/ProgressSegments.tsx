import { cn } from '@/ui/lib/utils';
import { SEGMENT_LABEL, type SegmentKind } from './segments';

const SEGMENT_STYLE: Record<SegmentKind, string> = {
  done: 'bg-accent',
  implied: 'bg-accent/35',
  late: 'bg-crit',
  soon: 'bg-warn',
  open: 'border border-line bg-surface',
  unk: 'bg-[repeating-linear-gradient(45deg,var(--line)_0_2px,transparent_2px_4px)] border border-line',
};

/** Ein Segment je Schritt. `label` ist der Text für Screenreader, die Farben allein tragen nichts. */
export function ProgressSegments({
  segments,
  label,
  className,
  compact = false,
}: {
  segments: { kind: SegmentKind; title?: string }[];
  label: string;
  className?: string;
  /** Schmale Zeilen: 3 px hoch, 2 px Abstand, ohne Mindestbreite. */
  compact?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cn('flex w-full gap-0.5', !compact && 'min-w-24', className)}
    >
      {segments.map((s, i) =>
        compact ? (
          <i
            key={i}
            title={s.title}
            className={cn('block h-[3px] min-w-[2px] flex-1 rounded-[1px]', SEGMENT_STYLE[s.kind])}
          />
        ) : (
          // Größere Fläche zum Hovern, Schrittname als Tooltip (nur Maus, Screenreader liest `label`).
          <span key={i} className="group relative flex-1 py-1.5">
            <i className={cn('block h-2 rounded-[3px]', SEGMENT_STYLE[s.kind])} />
            {s.title && (
              <span
                aria-hidden="true"
                className={cn(
                  'bg-fg text-bg pointer-events-none absolute bottom-full z-20 mb-1 hidden w-max max-w-56 rounded-md px-2 py-1 text-xs shadow-sm group-hover:block',
                  // Am Rand nach innen ausrichten, damit nichts abgeschnitten wird.
                  i < segments.length / 3
                    ? 'left-0'
                    : i >= (segments.length * 2) / 3
                      ? 'right-0'
                      : 'left-1/2 -translate-x-1/2',
                )}
              >
                {s.title}
              </span>
            )}
          </span>
        ),
      )}
    </span>
  );
}

/** Legende zu den Farben, mit Text und Muster. */
export function SegmentLegend({ kinds }: { kinds?: SegmentKind[] }) {
  const list = kinds ?? ['done', 'implied', 'soon', 'late', 'open', 'unk'];
  return (
    <ul className="text-muted flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label="Legende">
      {list.map((k) => (
        <li key={k} className="inline-flex items-center gap-1.5">
          <i className={cn('block h-2 w-4 rounded-[3px]', SEGMENT_STYLE[k])} aria-hidden="true" />
          {SEGMENT_LABEL[k]}
        </li>
      ))}
    </ul>
  );
}
