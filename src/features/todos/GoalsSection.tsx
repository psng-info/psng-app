import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { formatShort } from '@/domain/dates';
import { goalChildren, goalsTitle, type Goal, type GoalPeriod, type Todo } from '@/domain/todos';
import { ProgressSegments, type SegmentKind } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';
import { useStoredFlag } from '@/ui/lib/useStoredFlag';
import { dueShort } from './format';

/**
 * Ein Segment je To-do des Ziels: erledigt oder offen, Überfälliges zuerst. Die Titel der To-dos (soweit bekannt)
 * kommen als Namen an die Segmente, auf Touch zeigt sie ein Tippen.
 */
function segmentsOf(g: Goal, children: readonly Todo[]): { kind: SegmentKind; title?: string }[] {
  const open = Math.max(0, g.total - g.done - g.late);
  const titles = (done: boolean, late: boolean): string[] =>
    children
      .filter((t) => t.isDone === done && (done || !!t.late === late))
      .map((t) => `${t.id} ${t.title}`);
  const make = (kind: SegmentKind, n: number, names: string[]) =>
    Array.from({ length: n }, (_, i) => {
      const title = names[i];
      return title ? { kind, title } : { kind };
    });
  return [
    ...make('done', g.done, titles(true, false)),
    ...make('open', g.late, titles(false, true)),
    ...make('open', open, titles(false, false)),
  ];
}

/** Feste Spalten ab 640 px: Ziel | Fortschritt | erledigt | überfällig | Deadline. Zahlen rechtsbündig. */
const COLS = 'sm:grid-cols-[minmax(0,1fr)_8rem_3.5rem_6rem_4.5rem]';

/**
 * Schlüsselziele als schmale Zeilen mit Fortschritt, einklappbar. Der Zustand bleibt im Browser (localStorage).
 * Standard: ausgeklappt. Ein Klick auf ein Ziel zeigt darunter seine To-dos, ein Klick darauf öffnet das Detail.
 */
export function GoalsSection({
  goals,
  todos,
  period,
  today,
  onOpenTodo,
}: {
  goals: Goal[];
  /** Alle PSNG-To-dos, daraus kommen die Kinder je Ziel (Feld Ziel). */
  todos: readonly Todo[];
  period: GoalPeriod;
  today: Date;
  onOpenTodo: (t: Todo) => void;
}) {
  const [open, setOpen] = useStoredFlag('psng-goals-open-v2', true);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const panelId = useId();
  const left =
    period.daysLeft === null
      ? ''
      : period.daysLeft >= 0
        ? `noch ${period.daysLeft} Tage`
        : 'Zeitraum vorbei';
  const title = goalsTitle(period.end, today);
  const late = goals.reduce((n, g) => n + g.late, 0);
  const toggle = (name: string): void =>
    setExpanded((cur) => {
      const next = new Set(cur);
      if (!next.delete(name)) next.add(name);
      return next;
    });

  return (
    <section aria-label={title} className="border-line bg-surface rounded-lg border">
      <h3 className="font-display text-[17px] leading-6 font-semibold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-0 rounded-lg px-4 py-1 text-left"
        >
          <ChevronDown
            className={cn('text-muted size-4 shrink-0 transition-transform', !open && '-rotate-90')}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap">{title}</span>
          <span className="text-muted font-body ml-auto flex shrink-0 items-center gap-3 text-[13px] leading-[18px] font-normal whitespace-nowrap">
            {goals.length > 0 && <span className="font-mono tabular-nums">{goals.length}</span>}
            {late > 0 && (
              <span className="text-crit font-medium tabular-nums">{late} überfällig</span>
            )}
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
            {goals.map((g) => {
              const isOpen = expanded.has(g.name);
              const children = goalChildren([...todos], g.name);
              const childId = `${panelId}-${g.name.replace(/\W+/g, '-')}`;
              return (
                <li key={g.name}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={childId}
                    onClick={() => toggle(g.name)}
                    className={cn(
                      'hover:bg-surface-2 grid min-h-11 w-full items-center gap-x-4 gap-y-1 px-4 py-2.5 text-left transition-colors',
                      COLS,
                    )}
                  >
                    <span className="flex min-w-0 items-start gap-2 text-[15px] leading-5">
                      <ChevronDown
                        className={cn(
                          'text-muted mt-0.5 size-4 shrink-0 transition-transform',
                          !isOpen && '-rotate-90',
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="text-muted mr-2 text-[13px] whitespace-nowrap">
                          {g.name}
                        </span>
                        {g.title}
                      </span>
                    </span>
                    <ProgressSegments
                      segments={segmentsOf(g, children)}
                      label={`${g.name}: ${g.done} von ${g.total} erledigt`}
                      compact
                      tapReveal
                      className="min-w-0 pl-6 sm:pl-0"
                    />
                    <span className="flex items-baseline gap-x-3 pl-6 font-mono text-[13px] whitespace-nowrap tabular-nums sm:contents sm:pl-0">
                      <span className="sm:text-right">
                        {g.done}/{g.total}
                      </span>
                      <span
                        className={cn(
                          'sm:text-right',
                          g.late > 0 ? 'text-crit font-medium' : 'sr-only sm:not-sr-only',
                        )}
                      >
                        {g.late > 0 ? `${g.late} überfällig` : ''}
                      </span>
                      <span className="text-muted sm:text-right">
                        {g.deadline ? `bis ${formatShort(g.deadline, today)}` : ''}
                      </span>
                    </span>
                  </button>
                  {isOpen && (
                    <ul id={childId} aria-label={`To-dos zu ${g.name}`} className="pb-1.5">
                      {children.length === 0 && (
                        <li className="text-muted px-4 py-1.5 pl-10 text-[13px]">
                          Keine To-dos zu diesem Ziel.
                        </li>
                      )}
                      {children.map((t) => {
                        const due = dueShort(t, today);
                        const done = t.isDone || t.status === 'erledigt';
                        return (
                          <li key={t.id}>
                            <button
                              type="button"
                              onClick={() => onOpenTodo(t)}
                              className="hover:bg-surface-2 flex min-h-9 w-full items-center gap-3 px-4 py-1.5 pl-10 text-left text-[13px] leading-[18px] transition-colors md:min-h-8"
                            >
                              <span className="text-muted w-10 shrink-0 font-mono whitespace-nowrap">
                                {t.id}
                              </span>
                              <span
                                className={cn(
                                  'min-w-0 flex-1 truncate text-[15px] sm:text-[13px]',
                                  done && 'text-muted line-through',
                                )}
                              >
                                {t.title}
                              </span>
                              <span className="text-muted hidden shrink-0 whitespace-nowrap sm:inline">
                                {done ? t.status : t.status === 'offen' ? '' : t.status}
                              </span>
                              {due.text && (
                                <span
                                  className={cn(
                                    'shrink-0 font-mono whitespace-nowrap tabular-nums',
                                    due.late ? 'text-crit font-medium' : 'text-muted',
                                  )}
                                >
                                  {due.text}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
