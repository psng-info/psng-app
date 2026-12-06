import { useEffect, useRef, useState } from 'react';
import { useIsTouch } from '@/ui/lib/useMediaQuery';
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

/**
 * Ein Segment je Schritt. `label` ist der Text für Screenreader, die Farben allein tragen nichts.
 * Der Name eines Schritts (`title`) erscheint am Desktop beim Darüberfahren, auf Touch beim Tippen
 * auf das Segment (erneutes Tippen, Tippen daneben oder Esc schließt). Der Bereich ist für Screenreader
 * ein Bild, die Namen stehen dort in den Listen unter dem Balken.
 */
export function ProgressSegments({
  segments,
  label,
  className,
  compact = false,
  tapReveal,
}: {
  segments: { kind: SegmentKind; title?: string }[];
  label: string;
  className?: string;
  /** Schmale Zeilen: 3 px hoch, 2 px Abstand, ohne Mindestbreite. */
  compact?: boolean;
  /**
   * Tippen auf ein Segment zeigt den Namen (nur Touch). Standard: bei großen Balken an, bei kompakten aus,
   * weil dort die ganze Zeile antippbar ist. Die Ziele schalten es ein.
   */
  tapReveal?: boolean;
}) {
  const touch = useIsTouch();
  const tappable = touch && (tapReveal ?? !compact);
  const [active, setActive] = useState<number | null>(null);
  const root = useRef<HTMLSpanElement>(null);

  // Tippen auf ein Segment (nur Touch). Im Ziel liegt der Balken in einem Knopf: der Tipp klappt dort
  // nichts auf, darum im Capture an der Wurzel abfangen. Ein Segment ist kein eigener Knopf, die Namen
  // stehen für Screenreader und Tastatur in den Listen.
  useEffect(() => {
    const el = root.current;
    if (!tappable || !el) return;
    const onClick = (e: MouseEvent): void => {
      const seg = (e.target as Element).closest<HTMLElement>('[data-segment]');
      if (!seg || !el.contains(seg)) return;
      e.preventDefault();
      e.stopPropagation();
      const i = Number(seg.dataset['segment']);
      setActive((cur) => (cur === i ? null : i));
    };
    el.addEventListener('click', onClick, true);
    return () => el.removeEventListener('click', onClick, true);
  }, [tappable]);

  // Offenes Segment schließen: Tippen außerhalb, Esc.
  useEffect(() => {
    if (active === null) return;
    const onDown = (e: PointerEvent): void => {
      if (!root.current?.contains(e.target as Node)) setActive(null);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setActive(null);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [active]);

  return (
    <span
      ref={root}
      role="img"
      aria-label={label}
      className={cn('flex w-full gap-0.5', !compact && 'min-w-24', className)}
    >
      {segments.map((s, i) => {
        const tip =
          s.title && (!compact || tappable) ? (
            <span
              aria-hidden="true"
              className={cn(
                'bg-fg text-bg pointer-events-none absolute bottom-full z-20 mb-0.5 w-max max-w-56 rounded-md px-2 py-1 text-xs leading-4 whitespace-normal shadow-sm',
                tappable ? (active === i ? 'block' : 'hidden') : 'hidden group-hover:block',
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
          ) : null;
        return (
          // Größere Fläche zum Treffen (Maus und Finger), der Strich selbst bleibt dünn.
          <span
            key={i}
            data-segment={tappable && s.title ? i : undefined}
            className={cn(
              'group relative flex-1',
              compact ? 'min-w-[2px]' : 'py-1.5',
              compact && tappable && '-my-[15px] py-[15px]',
            )}
          >
            <i
              title={compact && !tappable ? s.title : undefined}
              className={cn(
                'block rounded-[3px]',
                compact ? 'h-[3px] rounded-[1px]' : 'h-2',
                SEGMENT_STYLE[s.kind],
                tappable && active === i && 'ring-fg ring-2',
              )}
            />
            {tip}
          </span>
        );
      })}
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
