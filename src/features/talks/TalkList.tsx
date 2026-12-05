import { SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { norm } from '@/domain/text';
import { cell } from '@/domain/talks/steps';
import type { Talk } from '@/domain/talks/types';
import {
  EmptyState,
  SearchBox,
  Section,
  StatFilters,
  ToolbarSelect,
  type StatEntry,
} from '@/ui/blocks';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { Button } from '@/ui/shadcn/button';
import {
  NO_FILTERS,
  countBy,
  groupTalks,
  hasActiveFilter,
  matchesFilters,
  ownersOf,
  whenOf,
  type TalkFilters,
  type When,
} from './filters';
import { TalkRow } from './TalkRow';

/**
 * Talks als Zeilenliste, gruppiert in Anstehend, Vergangen und Ohne Termin. Suche und Auswahlfelder
 * stehen in einer Zeile (unter 1024 px hinter „Filter“). Die Zahlenzeile oben in diesem Block setzt `filters.tile`.
 */
export function TalkList({
  talks,
  filters,
  onFilters,
  stats,
  onToggleTile,
  selectedKey,
  today,
  onOpen,
}: {
  talks: Talk[];
  filters: TalkFilters;
  onFilters: (f: TalkFilters) => void;
  /** Zahlenzeile: jede Zahl filtert diese Liste. */
  stats: readonly StatEntry[];
  onToggleTile: (key: string) => void;
  selectedKey: string | undefined;
  today: Date;
  onOpen: (key: string) => void;
}) {
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<TalkFilters>): void => onFilters({ ...filters, ...patch });
  const search = norm(filters.q);
  const shown = useMemo(
    () => talks.filter((t) => matchesFilters(t, filters, search)),
    [talks, filters, search],
  );
  const groups = groupTalks(shown);

  const whenCounts = (v: Exclude<When, ''>): number => talks.filter((t) => whenOf(t) === v).length;
  const withCounts = (pick: (t: Talk) => string[]) =>
    countBy(talks, pick).map(([value, count]) => ({ value, label: `${value} (${count})` }));
  // Ohne Tile: der Schnellfilter steht in der Zahlenzeile, hier zählen nur Suche und Auswahlfelder.
  const dirty = hasActiveFilter({ ...filters, tile: '' });

  const count =
    shown.length === talks.length ? String(talks.length) : `${shown.length} von ${talks.length}`;

  const block = (title: string, list: Talk[]) =>
    list.length > 0 && (
      <Section key={title} title={title} count={String(list.length)}>
        <ul className="border-line bg-surface overflow-hidden rounded-[10px] border">
          {list.map((t) => (
            <TalkRow
              key={t.key + t.row}
              talk={t}
              today={today}
              selected={selectedKey === t.key}
              onOpen={onOpen}
            />
          ))}
        </ul>
      </Section>
    );

  return (
    <section id="talks-liste" aria-label="Talkliste" className="scroll-mt-20 space-y-4">
      <StatFilters
        entries={stats}
        active={filters.tile}
        onToggle={onToggleTile}
        label="Talks filtern"
      />
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 basis-full items-center gap-2 sm:max-w-xs sm:flex-1 sm:basis-auto">
          <SearchBox
            value={filters.q}
            onChange={(q) => set({ q })}
            placeholder="Titel, Speaker, Ort …"
            label="Talks durchsuchen"
          />
          {!isDesktop && (
            <Button
              type="button"
              variant="outline"
              aria-expanded={open}
              aria-controls="talk-filter"
              onClick={() => setOpen((v) => !v)}
            >
              <SlidersHorizontal aria-hidden="true" />
              Filter
              {dirty && <span className="bg-accent size-2 rounded-full" aria-label="aktiv" />}
            </Button>
          )}
        </div>
        <p className="text-muted font-mono text-[13px]" aria-live="polite">
          {count} {talks.length === 1 ? 'Talk' : 'Talks'}
        </p>
      </div>
      {(isDesktop || open) && (
        <div
          id="talk-filter"
          role="group"
          aria-label="Filter"
          className="flex flex-wrap items-center gap-x-3 gap-y-2"
        >
          <ToolbarSelect
            label="Zeitraum"
            value={filters.when}
            onChange={(v) => set({ when: v as When })}
            options={[
              { value: '', label: 'Alle Zeiträume' },
              { value: 'up', label: `Anstehend (${whenCounts('up')})` },
              { value: 'past', label: `Vergangen (${whenCounts('past')})` },
              { value: 'nodate', label: `Ohne Termin (${whenCounts('nodate')})` },
            ]}
          />
          <ToolbarSelect
            label="Reihe"
            value={filters.series}
            onChange={(series) => set({ series })}
            options={[
              { value: '', label: 'Alle Reihen' },
              ...withCounts((t) => [cell(t.raw, 'Reihe')]),
            ]}
          />
          <ToolbarSelect
            label="Status"
            value={filters.status}
            onChange={(status) => set({ status })}
            options={[{ value: '', label: 'Alle Status' }, ...withCounts((t) => [t.status])]}
          />
          <ToolbarSelect
            label="Owner"
            value={filters.owner}
            onChange={(owner) => set({ owner })}
            options={[{ value: '', label: 'Alle Owner' }, ...withCounts(ownersOf)]}
          />
          {hasActiveFilter(filters) && (
            <button
              type="button"
              onClick={() => onFilters(NO_FILTERS)}
              className="text-accent min-h-11 px-2 text-[15px] underline underline-offset-2 md:min-h-10"
            >
              Filter zurücksetzen
            </button>
          )}
        </div>
      )}
      <div className="flex flex-col gap-6 pt-2">
        {shown.length === 0 ? (
          <EmptyState
            action={
              hasActiveFilter(filters) ? (
                <Button type="button" variant="outline" onClick={() => onFilters(NO_FILTERS)}>
                  Filter zurücksetzen
                </Button>
              ) : undefined
            }
          >
            {talks.length
              ? 'Keine Treffer für diesen Filter.'
              : 'Im Tab Lectures steht noch kein Talk.'}
          </EmptyState>
        ) : (
          <>
            {block('Anstehend', groups.upcoming)}
            {block('Vergangen', groups.past)}
            {block('Ohne Termin', groups.undated)}
          </>
        )}
      </div>
    </section>
  );
}
