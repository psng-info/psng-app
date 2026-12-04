import { ExternalLink } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BPSA_SHEET_URL } from '@/data/repos/bpsa';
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
} from '@/domain/todos';
import { useTeam } from '@/features/access/CurrentUser';
import { memberMatcher } from '@/features/access/team';
import { TodoCard } from '@/features/todos/TodoCard';
import { useTodos } from '@/features/todos/useTodos';
import {
  EmptyState,
  ErrorBanner,
  FilterBar,
  PageHeader,
  Section,
  Skeleton,
  type FilterChip,
} from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';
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

/**
 * BPSA-To-dos: nur lesen. Bearbeitet wird im Sheet („Im Sheet bearbeiten“).
 * Diese Ansicht hat bewusst keine Schreibaktionen und importiert keine Schreibfunktion.
 */
export function BpsaView() {
  const bpsa = useBpsaTodos();
  const psng = useTodos();
  const team = useTeam();
  const isMember = useMemo(() => memberMatcher(team), [team]);
  const [filters, setFilters] = useState<BpsaFilters>(EMPTY_BPSA_FILTERS);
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

  const chips: FilterChip[] = [];
  if (filters.q)
    chips.push({ id: 'q', label: `Suche: „${filters.q}“`, onClear: () => patch({ q: '' }) });
  if (filters.status !== 'aktiv')
    chips.push({
      id: 'status',
      label: `Status: ${BPSA_STATUS_LABELS[filters.status]}`,
      onClear: () => patch({ status: 'aktiv' }),
    });
  if (filters.prio)
    chips.push({
      id: 'prio',
      label: `Prio: ${filters.prio}`,
      onClear: () => patch({ prio: null }),
    });
  if (filters.context)
    chips.push({
      id: 'context',
      label: `Kontext: ${filters.context}`,
      onClear: () => patch({ context: null }),
    });
  if (filters.area)
    chips.push({
      id: 'area',
      label: `Bereich: ${filters.area}`,
      onClear: () => patch({ area: null }),
    });

  const reload = (): void => {
    void bpsa.refetch();
    void psng.refetch();
  };

  return (
    <section aria-labelledby="bpsa-title" className="space-y-8">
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
        <div role="status" aria-busy="true" className="flex flex-col gap-3">
          <span className="sr-only">BPSA-To-dos werden geladen</span>
          <Skeleton className="h-24" />
          <Skeleton className="h-40" />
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
          <Section title="Liste" count={`(${shown.length})`}>
            <div className="flex flex-col gap-4">
              <FilterBar
                label="BPSA-To-dos filtern"
                search={{
                  label: 'Suche',
                  placeholder: 'Suche in allen Spalten',
                  value: filters.q,
                  onChange: (q) => patch({ q }),
                }}
                selects={[
                  {
                    id: 'bpsa-status',
                    label: 'Status',
                    value: filters.status,
                    onChange: (v) => patch({ status: isBpsaStatus(v) ? v : 'aktiv' }),
                    options: STATUS_ORDER.map((s) => ({ value: s, label: BPSA_STATUS_LABELS[s] })),
                  },
                  {
                    id: 'bpsa-prio',
                    label: 'Prio',
                    value: filters.prio ?? '',
                    onChange: (v) => patch({ prio: v || null }),
                    options: [
                      { value: '', label: 'alle' },
                      ...['A', 'B', 'C'].map((p) => ({ value: p, label: p })),
                    ],
                  },
                  {
                    id: 'bpsa-context',
                    label: 'Kontext',
                    value: filters.context ?? '',
                    onChange: (v) => patch({ context: v || null }),
                    options: [
                      { value: '', label: 'alle' },
                      ...contexts.map((c) => ({ value: c.value, label: c.label, count: c.count })),
                    ],
                  },
                  {
                    id: 'bpsa-area',
                    label: 'Bereich',
                    value: filters.area ?? '',
                    onChange: (v) => patch({ area: v || null }),
                    options: [
                      { value: '', label: 'alle' },
                      ...areas.map((a) => ({ value: a.value, label: a.label, count: a.count })),
                    ],
                  },
                ]}
                chips={chips}
                onClearAll={() => setFilters(EMPTY_BPSA_FILTERS)}
              />

              {shown.length === 0 ? (
                <EmptyState>
                  {bpsa.todos.length
                    ? 'Keine Treffer für diesen Filter.'
                    : 'Im BPSA-Sheet steht noch kein To-do.'}
                </EmptyState>
              ) : (
                <ul className="grid items-start gap-3 md:grid-cols-2">
                  {shown.map((t) => (
                    <li key={t.id || t.row}>
                      <TodoCard
                        todo={t}
                        today={psng.today}
                        group="Person"
                        pending={false}
                        isMember={isMember}
                        readOnly
                        showSource
                        linked={links.get(t.id.toUpperCase()) ?? []}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Section>
        </>
      )}
    </section>
  );
}
