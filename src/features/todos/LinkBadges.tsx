import { useId, useState } from 'react';
import type { LinkTarget } from '@/domain/todos';
import { cn } from '@/ui/lib/utils';

/**
 * „↔ T52“ pro verknüpfter ID. Ein Klick (oder Enter) klappt Titel und Status auf, `title` zeigt sie beim Darüberfahren.
 * Nicht gefundene IDs sind grau mit dem Hinweis „ID nicht gefunden“. Alles nur Text.
 */
export function LinkBadges({ targets }: { targets: LinkTarget[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const base = useId();
  if (targets.length === 0) return null;
  const shown = targets.find((t) => t.id === open);
  return (
    <div className="mt-2 pl-1">
      <ul className="flex flex-wrap gap-x-1.5" aria-label="Verknüpfte To-dos">
        {targets.map((t) => {
          const detail = t.found ? `${t.title} (${t.status})` : 'ID nicht gefunden';
          const expanded = open === t.id;
          return (
            <li key={t.id}>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`${base}-detail`}
                title={detail}
                onClick={() => setOpen(expanded ? null : t.id)}
                className="inline-flex min-h-11 items-center"
              >
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-xs leading-tight font-bold',
                    t.found
                      ? 'bg-accent-soft text-accent border-transparent'
                      : 'bg-bg text-muted border-line',
                  )}
                >
                  <span aria-hidden="true">↔</span>
                  <span className="sr-only">Verknüpft mit </span>
                  {t.id}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p id={`${base}-detail`} role="status" className="text-sm break-words">
        {shown &&
          (shown.found ? (
            <>
              <span className="font-mono text-xs">{shown.id}</span> {shown.title}{' '}
              <span className="text-muted">({shown.status})</span>
            </>
          ) : (
            <span className="text-muted">
              <span className="font-mono text-xs">{shown.id}</span>: ID nicht gefunden
            </span>
          ))}
      </p>
    </div>
  );
}
