import { CircleAlert, TriangleAlert } from 'lucide-react';
import { Fragment } from 'react';
import { cn } from '@/ui/lib/utils';

export interface StatEntry {
  key: string;
  label: string;
  count: number;
  /** crit = rot, warn = gelb, sonst neutral. Die Stufe zeigt sich nur bei Zahl > 0, immer mit Symbol. */
  level?: 'crit' | 'warn' | undefined;
  /** Längerer Text für Maus und Screenreader, z. B. „Talks mit überfälligen Schritten“. */
  title?: string | undefined;
}

/**
 * Eine ruhige Zahlenzeile: „8 überfällig · 1 diese Woche · 7 wartet“.
 * Mit `onToggle` ist jede Zahl ein Schalter (aria-pressed), sonst reiner Text.
 * Aktiv = Fläche, Unterstreichung und fette Schrift (nicht nur Farbe). Nur Stufen tragen Farbe, immer mit Symbol.
 */
export function StatFilters({
  entries,
  active = null,
  onToggle,
  label = 'Schnellfilter',
}: {
  entries: readonly StatEntry[];
  active?: string | null;
  onToggle?: (key: string) => void;
  /** Beschriftung der Gruppe für Screenreader. */
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap items-center gap-y-1 max-md:gap-2"
    >
      {entries.map((e) => {
        const pressed = active === e.key;
        const marked = !!e.level && e.count > 0;
        const Icon = e.level === 'warn' ? TriangleAlert : CircleAlert;
        const tone = e.level === 'crit' ? 'text-crit' : 'text-warn';
        const inner = (
          <>
            {marked && <Icon className={cn('size-4', tone)} aria-hidden="true" />}
            <span
              className={cn(
                'font-mono tabular-nums',
                marked && !pressed && cn(tone, 'font-medium'),
              )}
            >
              {e.count}
            </span>{' '}
            {e.label}
          </>
        );
        const base =
          'inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-[15px] transition-colors md:min-h-9';
        return (
          <Fragment key={e.key}>
            {onToggle ? (
              <button
                type="button"
                aria-pressed={pressed}
                title={e.title}
                onClick={() => onToggle(e.key)}
                className={cn(
                  base,
                  // Mobil mit Rand, damit erkennbar ist, dass die Zahlen antippbar sind.
                  'max-md:border-line max-md:border',
                  pressed
                    ? 'bg-accent-soft text-fg font-bold underline decoration-2 underline-offset-4'
                    : 'hover:bg-surface-2 text-muted',
                  !pressed && e.count > 0 && 'text-fg',
                )}
              >
                {inner}
              </button>
            ) : (
              <span title={e.title} className={cn(base, e.count > 0 ? 'text-fg' : 'text-muted')}>
                {inner}
              </span>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
