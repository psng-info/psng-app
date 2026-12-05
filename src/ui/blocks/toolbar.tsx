import { ChevronDown, Search } from 'lucide-react';
import { useId, type Ref } from 'react';
import { cn } from '@/ui/lib/utils';

/** Feld der Werkzeugleiste: 44 px mobil, 40 px am Desktop, 16 px Schrift gegen Zoom auf dem Handy. */
export const TOOLBAR_FIELD =
  'border-line-strong bg-surface text-fg focus-visible:border-accent-brand min-h-11 rounded-lg border px-3 text-base md:min-h-10';

/** Suchfeld der Werkzeugleiste. Die Beschriftung ist nur für Screenreader sichtbar. */
export function SearchBox({
  value,
  onChange,
  inputRef,
  placeholder,
  label = 'Suche',
}: {
  value: string;
  onChange: (v: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  placeholder: string;
  label?: string;
}) {
  const id = useId();
  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
      />
      <input
        ref={inputRef}
        id={id}
        type="search"
        inputMode="search"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        className={cn(TOOLBAR_FIELD, 'w-full pl-9')}
      />
    </div>
  );
}

/** Auswahlfeld der Werkzeugleiste. */
export function ToolbarSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div className="relative flex items-center">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(TOOLBAR_FIELD, 'block max-w-[15rem] appearance-none truncate pr-10')}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="text-muted pointer-events-none absolute right-3 size-4"
      />
    </div>
  );
}

/** Checkbox der Werkzeugleiste: gleiche Höhe wie die Felder, vertikal zentriert, Beschriftung bricht nie mittendrin um. */
export function ToolbarCheck({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-[15px] leading-5 whitespace-nowrap md:min-h-10">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-accent m-0 block size-5 shrink-0 cursor-pointer"
      />
      {label}
    </label>
  );
}
