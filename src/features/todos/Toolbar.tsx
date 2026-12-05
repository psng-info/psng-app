import { SINCE_LABELS, type CountedOption, type SinceKey, type TodoFilters } from '@/domain/todos';
import type { TodoScope } from '@/app/router';
import { ToolbarSelect as Select } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';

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
              'inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-[15px] transition-colors',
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
}: {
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
  const check = 'accent-accent size-5 shrink-0 cursor-pointer';
  return (
    <div role="group" aria-label="Filter" className="flex flex-wrap items-center gap-x-3 gap-y-2">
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
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px] md:min-h-10">
          <input
            type="checkbox"
            checked={filters.showDone}
            onChange={(e) => patch({ showDone: e.target.checked })}
            className={check}
          />
          Erledigte zeigen
        </label>
      ) : (
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px] md:min-h-10">
          <input
            type="checkbox"
            checked={parked}
            onChange={(e) => onParked(e.target.checked)}
            className={check}
          />
          auch geparkt
        </label>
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
