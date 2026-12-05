import { Search } from 'lucide-react';
import type { Ref } from 'react';
import { SINCE_LABELS, type CountedOption, type SinceKey, type TodoFilters } from '@/domain/todos';
import type { TodoScope } from '@/app/router';
import { cn } from '@/ui/lib/utils';

const FIELD =
  'border-line-strong bg-surface text-fg focus-visible:border-accent-brand min-h-11 rounded-lg border px-3 text-base md:min-h-10';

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

/** Suchfeld. `/` springt hierher (siehe Tastenkürzel). */
export function SearchBox({
  value,
  onChange,
  inputRef,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  inputRef: Ref<HTMLInputElement>;
  placeholder: string;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor="todo-suche" className="sr-only">
        Suche
      </label>
      <Search
        aria-hidden="true"
        className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
      />
      <input
        ref={inputRef}
        id="todo-suche"
        type="search"
        inputMode="search"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        className={cn(FIELD, 'w-full pl-9')}
      />
    </div>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(FIELD, 'max-w-[14rem] truncate')}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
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
          id="filter-person"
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
        id="filter-bereich"
        label="Bereich"
        value={filters.area ?? ''}
        onChange={(v) => patch({ area: v || null })}
        options={[
          { value: '', label: 'Alle Bereiche' },
          ...areas.map((a) => ({ value: a.value, label: `${a.label} (${a.count})` })),
        ]}
      />
      <Select
        id="filter-bearbeitet"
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
