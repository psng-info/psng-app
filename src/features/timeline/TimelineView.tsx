import { ExternalLink, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { TIMELINE_SHEET_URL } from '@/data/repos/timeline';
import {
  DEFAULT_FILTERS,
  filterTimeline,
  LANES,
  monthLoads,
  TIMELINE_STATUS,
  type Lane,
  type MonthLoad,
  type Period,
  type TimelineFilters,
  type TimelineItem,
  type TimelineStatus,
} from '@/domain/timeline';
import { EmptyState, ErrorBanner, PageHeader, Skeleton, ToolbarSelect } from '@/ui/blocks';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { Button } from '@/ui/shadcn/button';
import { Sheet, SheetContent } from '@/ui/shadcn/sheet';
import { TimelineChart, TimelineLegend } from './TimelineChart';
import { TimelineDetail } from './TimelineDetail';
import { TimelineList } from './TimelineList';
import { TimelinePaths } from './TimelinePaths';
import { useTimeline } from './useTimeline';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'alles', label: 'Alles' },
  { value: 'rueckblick', label: 'Rückblick' },
  { value: 'ausblick', label: 'Ausblick' },
];

const TOGGLE =
  'border-line-strong bg-surface aria-pressed:border-accent aria-pressed:bg-accent-soft min-h-11 rounded-lg border px-3 text-[15px] md:min-h-10';

const sameSet = <T,>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean =>
  a.size === b.size && [...a].every((v) => b.has(v));

function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}

/** „Januar (11), Februar (5)“, mit Jahr, wenn ein Monatsname doppelt vorkommt. */
function tightSummary(loads: MonthLoad[]): string {
  const tight = loads.filter((l) => l.tight);
  const name = (d: Date): string => d.toLocaleDateString('de-DE', { month: 'long' });
  return tight
    .map((l) => {
      const twice = tight.filter((o) => name(o.date) === name(l.date)).length > 1;
      return `${name(l.date)}${twice ? ` ${l.date.getFullYear()}` : ''} (${l.total})`;
    })
    .join(', ');
}

/** Koordinations-Timeline: nur lesen, bearbeitet wird im Sheet. */
export function TimelineView() {
  const timeline = useTimeline();
  const { items, paths, issues, today } = timeline;
  const isDesktop = useIsDesktop();
  const [filters, setFilters] = useState<TimelineFilters>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const patch = (p: Partial<TimelineFilters>): void => setFilters((f) => ({ ...f, ...p }));

  const shown = useMemo(() => filterTimeline(items, filters, today), [items, filters, today]);
  // Engpässe immer aus allen Punkten, unabhängig von den Filtern.
  const loads = useMemo(() => monthLoads(items, today), [items, today]);
  const summary = useMemo(() => tightSummary(loads), [loads]);
  const dirty =
    filters.period !== DEFAULT_FILTERS.period ||
    !sameSet(filters.lanes, DEFAULT_FILTERS.lanes) ||
    !sameSet(filters.status, DEFAULT_FILTERS.status);
  const selected = openId
    ? [...items, ...paths.flatMap((p) => p.items)].find((i) => i.id === openId)
    : undefined;
  const open = (item: TimelineItem): void => setOpenId(item.id);
  const close = (): void => setOpenId(null);
  const reset = (): void => setFilters(DEFAULT_FILTERS);
  // Aus dem Detail heraus eingrenzen. Am Handy verdeckt das Sheet die Liste, deshalb schließt es.
  const narrowTo = (p: Partial<TimelineFilters>): void => {
    patch(p);
    if (!isDesktop) close();
  };
  const narrow = {
    onLane: (lane: Lane): void => narrowTo({ lanes: new Set([lane]) }),
    onStatus: (status: TimelineStatus): void => narrowTo({ status: new Set([status]) }),
  };

  // Esc schließt das Detail, solange kein Sheet offen ist und nicht getippt wird.
  useEffect(() => {
    if (!selected || !isDesktop) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const t = e.target;
      if (t instanceof HTMLElement && /^(input|textarea|select)$/i.test(t.tagName)) return;
      setOpenId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, isDesktop]);

  if (!timeline.enabled) return null;

  const retry = (
    <button
      type="button"
      onClick={() => void timeline.refetch()}
      className="min-h-11 px-3 font-medium underline"
    >
      Erneut versuchen
    </button>
  );

  return (
    <section aria-labelledby="timeline-title" className="space-y-6">
      <PageHeader
        id="timeline-title"
        title="Timeline"
        updatedAt={timeline.dataUpdatedAt}
        fetching={timeline.fetching}
        failed={timeline.isError}
        onReload={timeline.reload}
        actions={
          <Button asChild variant="outline">
            <a href={TIMELINE_SHEET_URL} target="_blank" rel="noopener noreferrer">
              Im Sheet bearbeiten
              <ExternalLink aria-hidden="true" />
              <span className="sr-only">(neuer Tab)</span>
            </a>
          </Button>
        }
      />

      {timeline.isPending ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">Timeline wird geladen</span>
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : timeline.isError && !timeline.data ? (
        <ErrorBanner action={retry}>
          Timeline-Sheet nicht erreichbar. Bitte prüfen, ob du in Google Drive Zugriff auf das Sheet
          hast.
        </ErrorBanner>
      ) : (
        <>
          {timeline.isError && (
            <ErrorBanner action={retry}>
              Timeline-Sheet nicht erreichbar. Angezeigt wird der zuletzt geladene Stand.
            </ErrorBanner>
          )}
          {timeline.lecturesFailed && (
            <p role="status" className="text-warn text-[15px]">
              Lectures nicht geladen.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!isDesktop && (
              <Button
                type="button"
                variant="outline"
                aria-expanded={filtersOpen}
                aria-controls="timeline-filter"
                onClick={() => setFiltersOpen((v) => !v)}
              >
                <SlidersHorizontal aria-hidden="true" />
                Filter
                {dirty && <span className="bg-accent size-2 rounded-full" aria-label="aktiv" />}
              </Button>
            )}
            <p className="text-muted font-mono text-[13px]" aria-live="polite">
              {shown.length} {shown.length === 1 ? 'Punkt' : 'Punkte'}
            </p>
          </div>
          {(isDesktop || filtersOpen) && (
            <div
              id="timeline-filter"
              role="group"
              aria-label="Filter"
              className="flex flex-col gap-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <ToolbarSelect
                  label="Zeitraum"
                  value={filters.period}
                  onChange={(v) =>
                    patch({ period: PERIODS.find((p) => p.value === v)?.value ?? 'alles' })
                  }
                  options={PERIODS}
                />
                <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
                  {TIMELINE_STATUS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={filters.status.has(s)}
                      onClick={() => patch({ status: toggled(filters.status, s) })}
                      className={TOGGLE}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div role="group" aria-label="Bereiche" className="flex flex-wrap gap-2">
                {LANES.map((lane) => (
                  <button
                    key={lane}
                    type="button"
                    aria-pressed={filters.lanes.has(lane)}
                    onClick={() => patch({ lanes: toggled(filters.lanes, lane) })}
                    className={TOGGLE}
                  >
                    {lane}
                  </button>
                ))}
              </div>
              {dirty && (
                <button
                  type="button"
                  onClick={reset}
                  className="text-accent min-h-11 self-start px-2 text-[15px] underline underline-offset-2 md:min-h-10"
                >
                  Filter zurücksetzen
                </button>
              )}
            </div>
          )}

          {summary && <p className="font-medium">Eng wird es: {summary}</p>}

          {issues.length > 0 && (
            <details className="border-line bg-surface rounded-lg border px-3">
              <summary className="min-h-11 cursor-pointer py-2.5">
                {issues.length === 1 ? '1 Zeile' : `${issues.length} Zeilen`} im Sheet nicht lesbar
              </summary>
              <ul className="text-muted pb-3 text-[15px]">
                {issues.map((i) => (
                  <li key={i.row}>
                    Zeile {i.row}
                    {i.id && `, ${i.id}`}: {i.problem}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="flex flex-col gap-3">
            <div className="flex min-w-0 flex-col gap-3">
              {shown.length === 0 ? (
                <EmptyState
                  action={
                    dirty ? (
                      <Button variant="outline" onClick={reset}>
                        Filter zurücksetzen
                      </Button>
                    ) : undefined
                  }
                >
                  {items.length
                    ? 'Keine Treffer für diesen Filter.'
                    : 'In der Timeline steht noch nichts.'}
                </EmptyState>
              ) : (
                <>
                  <TimelineLegend />
                  {isDesktop ? (
                    <TimelineChart
                      items={shown}
                      lanes={filters.lanes}
                      loads={loads}
                      today={today}
                      period={filters.period}
                      selectedId={openId}
                      onOpen={open}
                    />
                  ) : (
                    <TimelineList
                      items={shown}
                      loads={loads}
                      today={today}
                      period={filters.period}
                      selectedId={openId}
                      onOpen={open}
                    />
                  )}
                </>
              )}
              {filters.period !== 'rueckblick' && (
                <TimelinePaths
                  paths={paths}
                  isDesktop={isDesktop}
                  selectedId={openId}
                  onOpen={open}
                />
              )}
            </div>

            {/* Unten statt rechts: der Zeitstrahl behält seine Breite, die Zukunft bleibt sichtbar. */}
            {isDesktop && selected && (
              <aside
                aria-label="Detail"
                className="border-line-strong bg-surface sticky bottom-4 z-20 max-h-[45dvh] overflow-y-auto rounded-lg border p-5 shadow-lg"
              >
                <TimelineDetail item={selected} inSheet={false} onClose={close} {...narrow} />
              </aside>
            )}
          </div>
        </>
      )}

      {!isDesktop && (
        <Sheet open={!!selected} onOpenChange={(o) => !o && close()}>
          <SheetContent
            side="bottom"
            aria-describedby={undefined}
            className="mx-auto w-full max-w-xl"
          >
            {selected && <TimelineDetail item={selected} inSheet onClose={close} {...narrow} />}
          </SheetContent>
        </Sheet>
      )}
    </section>
  );
}
