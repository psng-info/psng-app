import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { formatShort } from '@/domain/dates';
import type { Goal, GoalPeriod } from '@/domain/todos';
import { ProgressSegments, type SegmentKind } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';
import { useStoredFlag } from '@/ui/lib/useStoredFlag';

/** Ein Segment je To-do des Ziels: erledigt, überfällig, offen. */
function segmentsOf(g: Goal): { kind: SegmentKind }[] {
  const open = Math.max(0, g.total - g.done - g.late);
  return [
    ...Array.from({ length: g.done }, () => ({ kind: 'done' as const })),
    ...Array.from({ length: g.late }, () => ({ kind: 'late' as const })),
    ...Array.from({ length: open }, () => ({ kind: 'open' as const })),
  ];
}

/**
 * Ziele als schmale Zeilen mit Fortschritt, einklappbar. Der Zustand bleibt im Browser (localStorage).
 * Standard: zugeklappt, damit die Liste oben beginnt.
 */
export function GoalsSection({
  goals,
  period,
  today,
}: {
  goals: Goal[];
  period: GoalPeriod;
  today: Date;
}) {
  const [open, setOpen] = useStoredFlag('psng-goals-open', false);
  const panelId = useId();
  const left =
    period.daysLeft === null
      ? ''
      : period.daysLeft >= 0
        ? `noch ${period.daysLeft} Tage`
        : 'Zeitraum vorbei';
  const title = period.end ? `Ziele bis ${formatShort(period.end, today)}` : 'Ziele';
  const late = goals.reduce((n, g) => n + g.late, 0);

  return (
    <section aria-label="Ziele" className="border-line bg-surface rounded-[10px] border">
      <h3 className="font-display text-[17px] leading-6 font-semibold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 w-full items-center gap-3 rounded-[10px] px-4 text-left"
        >
          <ChevronDown
            className={cn('text-muted size-4 shrink-0 transition-transform', !open && '-rotate-90')}
            aria-hidden="true"
          />
          {title}
          <span className="text-muted font-body ml-auto flex items-center gap-3 text-[13px] leading-[18px] font-normal">
            {goals.length > 0 && <span className="font-mono">{goals.length}</span>}
            {late > 0 && <span className="text-crit font-medium">{late} überfällig</span>}
            {left && <span className="hidden sm:inline">{left}</span>}
          </span>
        </button>
      </h3>
      <div id={panelId} hidden={!open}>
        {goals.length === 0 ? (
          <p className="text-muted border-line border-t px-4 py-3 text-[15px]">
            Keine Ziele im Sheet (Zeilen mit Ebene Ziel).
          </p>
        ) : (
          <ul className="border-line divide-line divide-y border-t">
            {goals.map((g) => (
              <li
                key={g.name}
                className="grid items-center gap-x-4 gap-y-1 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_9rem_8rem]"
              >
                <p className="min-w-0 text-[15px] leading-5">
                  <span className="text-muted mr-2 text-[13px]">{g.name}</span>
                  {g.title}
                </p>
                <ProgressSegments
                  segments={segmentsOf(g)}
                  label={`${g.name}: ${g.done} von ${g.total} erledigt`}
                />
                <p className="flex gap-x-3 font-mono text-[13px] sm:justify-end">
                  <span>
                    {g.done}/{g.total}
                  </span>
                  {g.late > 0 && <span className="text-crit font-medium">{g.late} überfällig</span>}
                  {g.deadline && (
                    <span className="text-muted">bis {formatShort(g.deadline, today)}</span>
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
