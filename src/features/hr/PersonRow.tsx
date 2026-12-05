import { memo } from 'react';
import { progress, STEPS, type Person } from '@/domain/hr';
import { cn } from '@/ui/lib/utils';
import { FlagPill, StageBadge } from './parts';

/** Eine Zeile der Personenliste: Name mit Meta-Zeile | Stand | Fortschritt. Kontaktdaten stehen nie hier. */
export const PersonRow = memo(function PersonRow({
  person: p,
  selected,
  onOpen,
}: {
  person: Person;
  selected: boolean;
  onOpen: (p: Person) => void;
}) {
  const g = progress(p);
  const done = g.checks.filter((c) => c !== 'open').length;
  const meta = [p.k['Stadt / Uni'], p.k['Interesse / Bereich'], p.buddy && `Buddy ${p.buddy}`]
    .filter(Boolean)
    .join(' · ');
  const next = g.next >= 0 ? STEPS[g.next]?.text : '';
  const top = p.flags[0];
  return (
    <li
      data-person-key={p.key}
      className={cn(
        'border-line hover:bg-surface-2 border-t transition-colors first:border-t-0',
        selected && 'bg-surface-2 shadow-[inset_2px_0_0_var(--accent-brand)]',
      )}
    >
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onOpen(p)}
        className="flex min-h-14 w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-4"
      >
        <span className="block min-w-0 flex-1">
          <span className="block text-base leading-[22px] font-medium break-words md:text-[15px] md:leading-5">
            {p.name}
          </span>
          {meta && (
            <span className="text-muted block text-[13px] leading-[18px] break-words">{meta}</span>
          )}
          {/* Unter 640 px stehen Stand und Hinweis hier statt in der Spalte rechts. */}
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] leading-[18px] sm:hidden">
            <StageBadge stage={p.stage} />
            {top && <FlagPill flag={top} />}
          </span>
        </span>
        <span className="hidden w-44 shrink-0 flex-col items-start gap-0.5 sm:flex lg:max-xl:w-36">
          <StageBadge stage={p.stage} />
          {top ? (
            <FlagPill flag={top} />
          ) : (
            next && (
              <span className="text-muted block max-w-full truncate text-[13px] leading-[18px]">
                Nächster: {next}
              </span>
            )
          )}
        </span>
        {p.editable && (
          <span className="hidden w-20 shrink-0 items-center gap-2 sm:flex lg:max-xl:hidden">
            <span
              aria-hidden="true"
              className="bg-surface-2 block h-1.5 w-10 rounded-full lg:max-xl:hidden"
            >
              <span
                className="bg-accent block h-full rounded-full"
                style={{ width: `${(done / STEPS.length) * 100}%` }}
              />
            </span>
            <span className="font-mono text-[13px] leading-[18px]">
              {done}/{STEPS.length}
              <span className="sr-only"> Schritte erledigt</span>
            </span>
          </span>
        )}
      </button>
    </li>
  );
});
