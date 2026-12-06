import {
  SINCE_LABELS,
  type CountedOption,
  type Tile,
  type SinceKey,
  type TodoFilters,
} from '@/domain/todos';
import type { TodoScope } from '@/app/router';
import { ToolbarCheck, ToolbarSelect as Select } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';

/** Beschriftung der Status-Auswahl. */
const TILE_LABEL: Record<string, string> = {
  late: 'Überfällig',
  week: 'Diese Woche',
  wait: 'Wartet',
  noowner: 'Ohne Owner',
  a: 'Prio A',
  hr: 'Widerspruch HR',
};

/** Umschalter „Meine (n) | Alle (n)“. Zwei Links mit aria-current, die URL gibt die Ansicht vor. */
export function ScopeSwitch({
  scope,
  counts,
  hrefs,
  onSelect,
}: {
  scope: TodoScope;
  counts: Record<TodoScope, number>;
  hrefs: Record<TodoScope, string>;
  onSelect: (s: TodoScope) => void;
}) {
  return (
    <nav
      aria-label="Ansicht der To-dos"
      className="border-line-strong bg-surface-2 inline-flex rounded-[10px] border p-0.5"
    >
      {(['meine', 'alle'] as const).map((s) => {
        const current = scope === s;
        return (
          <a
            key={s}
            href={hrefs[s]}
            aria-current={current ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onSelect(s);
            }}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-[15px] md:min-h-10 transition-colors',
              current ? 'bg-surface text-fg font-bold shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            {s === 'meine' ? 'Meine' : 'Alle'}{' '}
            <span className="font-mono text-[13px] tabular-nums">{counts[s]}</span>
          </a>
        );
      })}
    </nav>
  );
}

/** Filter in einer Zeile. „Alle“: Person, Bereich, Bearbeitet, Erledigte. „Meine“: Bereich, Bearbeitet, auch geparkt. */
export function FilterRow({
  scope,
  filters,
  patch,
  persons,
  areas,
  parked,
  onParked,
  dirty,
  onReset,
  tiles,
  tileCounts,
  tile,
  onTile,
}: {
  tiles: readonly Tile[];
  tileCounts: Record<string, number>;
  tile: string | null;
  onTile: (key: string | null) => void;
  scope: TodoScope;
  filters: TodoFilters;
  patch: (p: Partial<TodoFilters>) => void;
  persons: CountedOption[];
  areas: CountedOption[];
  parked: boolean;
  onParked: (v: boolean) => void;
  /** Irgendein Filter ist aktiv. */
  dirty: boolean;
  onReset: () => void;
}) {
  return (
    <div role="group" aria-label="Filter" className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Select
        label="Status"
        value={tile ?? ''}
        onChange={(v) => onTile(v || null)}
        options={[
          { value: '', label: 'Status: alle' },
          ...tiles.map((t) => ({
            value: t.key,
            label: `${TILE_LABEL[t.key] ?? t.label} (${tileCounts[t.key] ?? 0})`,
          })),
        ]}
      />
      {scope === 'alle' && (
        <Select
          label="Person"
          value={filters.person ?? ''}
          onChange={(v) => patch({ person: v || null })}
          options={[
            { value: '', label: 'Alle Personen' },
            ...persons.map((p) => ({ value: p.value, label: `${p.label} (${p.count})` })),
          ]}
        />
      )}
      <Select
        label="Bereich"
        value={filters.area ?? ''}
        onChange={(v) => patch({ area: v || null })}
        options={[
          { value: '', label: 'Alle Bereiche' },
          ...areas.map((a) => ({ value: a.value, label: `${a.label} (${a.count})` })),
        ]}
      />
      <Select
        label="Bearbeitet"
        value={filters.since}
        onChange={(v) => patch({ since: v as SinceKey })}
        options={(Object.keys(SINCE_LABELS) as SinceKey[]).map((k) => ({
          value: k,
          label: k ? `Bearbeitet: ${SINCE_LABELS[k]}` : 'Bearbeitet: egal wann',
        }))}
      />
      {scope === 'alle' ? (
        <ToolbarCheck
          label="Erledigte zeigen"
          checked={filters.showDone}
          onChange={(v) => patch({ showDone: v })}
        />
      ) : (
        <ToolbarCheck label="auch geparkt" checked={parked} onChange={onParked} />
      )}
      {dirty && (
        <button
          type="button"
          onClick={onReset}
          className="text-accent min-h-11 px-2 text-[15px] underline underline-offset-2 md:min-h-10"
        >
          Filter zurücksetzen
        </button>
      )}
    </div>
  );
}
