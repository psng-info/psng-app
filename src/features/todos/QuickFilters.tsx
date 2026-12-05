import { CircleAlert } from 'lucide-react';
import { Fragment } from 'react';
import type { Tile } from '@/domain/todos';
import { cn } from '@/ui/lib/utils';

/** Kurze Beschriftung je Schnellfilter, so wie sie in der Zahlenzeile steht. */
const LABEL: Record<string, string> = {
  late: 'überfällig',
  week: 'diese Woche',
  wait: 'wartet',
  noowner: 'ohne Owner',
  a: 'Prio A',
  hr: 'Widerspruch HR',
};

/**
 * Eine ruhige Zahlenzeile: „8 überfällig · 1 diese Woche · 7 wartet“. Jede Zahl ist ein Schalter für die Liste.
 * Aktiv = Fläche, Unterstreichung und fette Schrift (nicht nur Farbe). Nur „überfällig“ trägt Rot, mit Symbol.
 */
export function QuickFilters({
  tiles,
  counts,
  active,
  onToggle,
}: {
  tiles: readonly Tile[];
  counts: Record<string, number>;
  active: string | null;
  onToggle: (key: string) => void;
}) {
  return (
    <div role="group" aria-label="Schnellfilter" className="flex flex-wrap items-center gap-y-1">
      {tiles.map((t, i) => {
        const n = counts[t.key] ?? 0;
        const pressed = active === t.key;
        const crit = (t.key === 'late' || t.key === 'hr') && n > 0;
        return (
          <Fragment key={t.key}>
            {i > 0 && (
              <span aria-hidden="true" className="text-line-strong hidden px-0.5 sm:inline">
                ·
              </span>
            )}
            <button
              type="button"
              aria-pressed={pressed}
              onClick={() => onToggle(t.key)}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-[15px] transition-colors md:min-h-9',
                pressed
                  ? 'bg-accent-soft text-fg font-bold underline decoration-2 underline-offset-4'
                  : 'hover:bg-surface-2 text-muted',
                !pressed && n > 0 && 'text-fg',
              )}
            >
              {crit && <CircleAlert className="text-crit size-4" aria-hidden="true" />}
              <span
                className={cn(
                  'font-mono tabular-nums',
                  crit && !pressed && 'text-crit font-medium',
                )}
              >
                {n}
              </span>{' '}
              {LABEL[t.key] ?? t.label}
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}
