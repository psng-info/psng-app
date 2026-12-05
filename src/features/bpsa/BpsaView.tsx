import { ExternalLink, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { navigateTodos } from '@/app/router';
import { BPSA_SHEET_URL } from '@/data/repos/bpsa';
import { OFFLINE_HINT, useOnline } from '@/data/online';
import {
  BPSA_STATUS_LABELS,
  EMPTY_BPSA_FILTERS,
  areaOptions,
  contextOptions,
  filterBpsa,
  isBpsaStatus,
  linkTargets,
  type BpsaFilters,
  type LinkTarget,
  type Todo,
} from '@/domain/todos';
import { useTeam } from '@/features/access/CurrentUser';
import { TodoDetail } from '@/features/todos/TodoDetail';
import { TodoRow } from '@/features/todos/TodoRow';
import { useTodos } from '@/features/todos/useTodos';
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  SearchBox,
  Section,
  Skeleton,
  ToolbarSelect,
} from '@/ui/blocks';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { Button } from '@/ui/shadcn/button';
import { Sheet, SheetContent } from '@/ui/shadcn/sheet';
import { useBpsaTodos } from './useBpsaTodos';

const STATUS_ORDER = [
  'aktiv',
  'alle',
  'offen',
  'läuft',
  'wartet',
  'geparkt',
  'erledigt',
  'verworfen',
] as const;

const noop = (): void => undefined;

/**
 * BPSA-To-dos: nur lesen, dieselbe Zeilenliste und Detailspalte wie bei den To-dos, aber ohne Abhaken.
 * Bearbeitet wird im Sheet („Im Sheet bearbeiten“).
 * Diese Ansicht hat bewusst keine Schreibaktionen und importiert keine Schreibfunktion.
 */
export function BpsaView() {
  const bpsa = useBpsaTodos();
  const psng = useTodos();
  const team = useTeam();
  const online = useOnline();
  const isDesktop = useIsDesktop();
  const [filters, setFilters] = useState<BpsaFilters>(EMPTY_BPSA_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const patch = (p: Partial<BpsaFilters>): void => setFilters((f) => ({ ...f, ...p }));

  const shown = useMemo(() => filterBpsa(bpsa.todos, filters), [bpsa.todos, filters]);
  const areas = useMemo(() => areaOptions(bpsa.todos), [bpsa.todos]);
  const contexts = useMemo(() => contextOptions(bpsa.todos), [bpsa.todos]);
  // Verknüpfungen erst, wenn auch die PSNG-To-dos da sind (sonst wäre jede T-ID „nicht gefunden“).
  const links = useMemo(
    () =>
      psng.data ? linkTargets([...psng.todos, ...bpsa.todos]) : new Map<string, LinkTarget[]>(),
    [psng.data, psng.todos, bpsa.todos],
  );
  const dirty = !!(
    filters.q ||
    filters.status !== 'aktiv' ||
    filters.prio ||
    filters.context ||
    filters.area
  );
  const selected = openId ? bpsa.todos.find((t) => t.id === openId) : undefined;
  const open = (t: Todo): void => setOpenId(t.id);
  const close = (): void => setOpenId(null);

  // Esc schließt die Detailspalte, solange kein Sheet offen ist und nicht getippt wird.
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

  const reload = (): void => {
    void bpsa.refetch();
    void psng.refetch();
  };

  const detail = selected && (
    <TodoDetail
      key={selected.id}
      todo={selected}
      today={psng.today}
      linked={links.get(selected.id.toUpperCase()) ?? []}
      team={team}
      ownerColumn={false}
      online={online}
      offlineHint={OFFLINE_HINT}
      pending={false}
      conflict={null}
      inSheet={!isDesktop}
      onClose={close}
      onToggle={noop}
      onSetOwner={noop}
      onAddNote={noop}
      onOpenLinked={(id) => navigateTodos('alle', id)}
    />
  );

  return (
    <section aria-labelledby="bpsa-title" className="space-y-6">
      <PageHeader
        id="bpsa-title"
        title="BPSA"
        updatedAt={bpsa.dataUpdatedAt}
        fetching={bpsa.isFetching || psng.isFetching}
        failed={bpsa.isError}
        onReload={reload}
        actions={
          <Button asChild variant="outline">
            <a href={BPSA_SHEET_URL} target="_blank" rel="noopener noreferrer">
              Im Sheet bearbeiten
              <ExternalLink aria-hidden="true" />
              <span className="sr-only">(neuer Tab)</span>
            </a>
          </Button>
        }
      />

      {bpsa.isPending ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">BPSA-To-dos werden geladen</span>
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : bpsa.isError && !bpsa.data ? (
        <ErrorBanner
          action={
            <button
              type="button"
              onClick={() => void bpsa.refetch()}
              className="min-h-11 px-3 font-medium underline"
            >
              Erneut versuchen
            </button>
          }
        >
          BPSA-Sheet nicht erreichbar. Bitte prüfen, ob du in Google Drive Zugriff auf das Sheet
          hast.
        </ErrorBanner>
      ) : (
        <>
          {bpsa.isError && (
            <ErrorBanner>
              BPSA-Sheet nicht erreichbar. Angezeigt wird der zuletzt gespeicherte Stand.
            </ErrorBanner>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-0 basis-full items-center gap-2 sm:max-w-xs sm:flex-1 sm:basis-auto">
              <SearchBox
                value={filters.q}
                onChange={(q) => patch({ q })}
                placeholder="Suche in allen Spalten"
                label="Suche"
              />
              {!isDesktop && (
                <Button
                  type="button"
                  variant="outline"
                  aria-expanded={filtersOpen}
                  aria-controls="bpsa-filter"
                  onClick={() => setFiltersOpen((v) => !v)}
                >
                  <SlidersHorizontal aria-hidden="true" />
                  Filter
                  {dirty && <span className="bg-accent size-2 rounded-full" aria-label="aktiv" />}
                </Button>
              )}
            </div>
            <p className="text-muted font-mono text-[13px]" aria-live="polite">
              {shown.length} {shown.length === 1 ? 'To-do' : 'To-dos'}
            </p>
          </div>
          {(isDesktop || filtersOpen) && (
            <div
              id="bpsa-filter"
              role="group"
              aria-label="Filter"
              className="flex flex-wrap items-center gap-x-3 gap-y-2"
            >
              <ToolbarSelect
                label="Status"
                value={filters.status}
                onChange={(v) => patch({ status: isBpsaStatus(v) ? v : 'aktiv' })}
                options={STATUS_ORDER.map((s) => ({ value: s, label: BPSA_STATUS_LABELS[s] }))}
              />
              <ToolbarSelect
                label="Prio"
                value={filters.prio ?? ''}
                onChange={(v) => patch({ prio: v || null })}
                options={[
                  { value: '', label: 'Alle Prios' },
                  ...['A', 'B', 'C'].map((p) => ({ value: p, label: `Prio ${p}` })),
                ]}
              />
              <ToolbarSelect
                label="Kontext"
                value={filters.context ?? ''}
                onChange={(v) => patch({ context: v || null })}
                options={[
                  { value: '', label: 'Alle Kontexte' },
                  ...contexts.map((c) => ({ value: c.value, label: `${c.label} (${c.count})` })),
                ]}
              />
              <ToolbarSelect
                label="Bereich"
                value={filters.area ?? ''}
                onChange={(v) => patch({ area: v || null })}
                options={[
                  { value: '', label: 'Alle Bereiche' },
                  ...areas.map((a) => ({ value: a.value, label: `${a.label} (${a.count})` })),
                ]}
              />
              {dirty && (
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_BPSA_FILTERS)}
                  className="text-accent min-h-11 px-2 text-[15px] underline underline-offset-2 md:min-h-10"
                >
                  Filter zurücksetzen
                </button>
              )}
            </div>
          )}

          <div className="grid items-start gap-6 pt-2 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
            <div className="min-w-0">
              {shown.length === 0 ? (
                <EmptyState
                  action={
                    dirty ? (
                      <Button variant="outline" onClick={() => setFilters(EMPTY_BPSA_FILTERS)}>
                        Filter zurücksetzen
                      </Button>
                    ) : undefined
                  }
                >
                  {bpsa.todos.length
                    ? 'Keine Treffer für diesen Filter.'
                    : 'Im BPSA-Sheet steht noch kein To-do.'}
                </EmptyState>
              ) : (
                <Section title="Liste" count={String(shown.length)}>
                  <ul className="border-line bg-surface overflow-hidden rounded-[10px] border">
                    {shown.map((t) => (
                      <TodoRow
                        key={t.id || t.row}
                        todo={t}
                        today={psng.today}
                        selected={openId === t.id}
                        pending={false}
                        justDone={false}
                        writable={false}
                        linked={(links.get(t.id.toUpperCase()) ?? []).map((l) => l.id)}
                        team={team}
                        onOpen={open}
                        onToggle={noop}
                      />
                    ))}
                  </ul>
                </Section>
              )}
            </div>

            {isDesktop && (
              <aside
                aria-label="Detail"
                className="border-line bg-surface sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-[10px] border p-5"
              >
                {detail ?? (
                  <div className="text-muted flex flex-col gap-2 py-6 text-[15px]">
                    <p className="font-display text-fg text-[17px] leading-6 font-semibold">
                      To-do auswählen
                    </p>
                    <p>
                      Ein Klick auf eine Zeile zeigt hier alle Angaben. Bearbeitet wird im Sheet.
                    </p>
                  </div>
                )}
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
            className="glass mx-auto w-full max-w-xl"
          >
            {detail}
          </SheetContent>
        </Sheet>
      )}
    </section>
  );
}
