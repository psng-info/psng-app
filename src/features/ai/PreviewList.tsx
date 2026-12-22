import type { PreviewItem } from '@/domain/ai/preview';
import { Checkbox } from '@/ui/shadcn/checkbox';

function Lines({ item }: { item: PreviewItem }) {
  return (
    <dl className="flex flex-col gap-2">
      {item.lines.map((l) => (
        <div
          key={l.col}
          className="grid gap-x-3 gap-y-0.5 text-sm lg:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)]"
        >
          <dt className="text-muted font-medium">{l.col}</dt>
          {l.add ? (
            <dd className="break-words whitespace-pre-wrap lg:col-span-2">
              <span className="text-muted">Wird angehängt: </span>
              {l.next}
            </dd>
          ) : (
            <>
              <dd className="text-muted break-words">
                <span>Bisher: </span>
                {l.old || (item.kind === 'new' || item.kind === 'step' ? 'neu' : 'leer')}
              </dd>
              <dd className="font-medium break-words">
                <span className="text-muted font-normal">Neu: </span>
                {l.next || 'leer'}
              </dd>
            </>
          )}
        </div>
      ))}
    </dl>
  );
}

const KIND: Record<PreviewItem['kind'], string> = {
  todo: 'To-do',
  new: 'Neues To-do',
  hr: 'Person',
  talk: 'Talk',
  step: 'Talk-Schritt',
};

/** Ein Haken je Änderung, darunter alter und neuer Wert. */
export function PreviewList({
  items,
  titles,
  disabled,
  onToggle,
}: {
  items: PreviewItem[];
  titles: Record<string, string>;
  disabled: boolean;
  onToggle: (id: string, ok: boolean) => void;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => {
        const title = titles[item.id] ?? item.label;
        return (
          <li key={item.id} className="border-line flex flex-col gap-2 rounded-lg border p-3">
            <label
              htmlFor={`ai-${item.id}`}
              className="flex min-h-11 cursor-pointer items-center gap-3"
            >
              <span className="flex size-11 shrink-0 items-center justify-center">
                <Checkbox
                  id={`ai-${item.id}`}
                  checked={item.ok}
                  disabled={disabled || item.blocked !== undefined}
                  onCheckedChange={(v) => onToggle(item.id, v === true)}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="text-muted block text-[13px]">{KIND[item.kind]}</span>
                <span className="font-medium break-words">{title}</span>
              </span>
            </label>
            <Lines item={item} />
            {item.why && <p className="text-muted text-sm">Grund: {item.why}</p>}
            {item.blocked && <p className="text-crit text-sm">Nicht schreibbar: {item.blocked}</p>}
            {item.hint && <p className="text-muted text-sm">Hinweis: {item.hint}</p>}
            {item.skipped
              .filter((s) => s !== item.blocked)
              .map((s) => (
                <p key={s} className="text-muted text-sm">
                  Nicht übernommen: {s}
                </p>
              ))}
          </li>
        );
      })}
    </ul>
  );
}
