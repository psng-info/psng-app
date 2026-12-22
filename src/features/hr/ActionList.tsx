import { useState } from 'react';
import type { FlagGroup, Person } from '@/domain/hr';
import { EmptyState, MoreHints } from '@/ui/blocks';
import { FlagText } from './parts';

const SHOWN = 6;

/**
 * Handlungsbedarf als dichte Zeilen: Name (öffnet das Detail), darunter nur der dringendste Hinweis.
 * Alle Hinweise stehen im Detail. Keine Kontaktdaten.
 */
export function ActionList({
  groups,
  onOpen,
}: {
  groups: FlagGroup[];
  onOpen: (p: Person) => void;
}) {
  const [all, setAll] = useState(false);
  if (groups.length === 0) return <EmptyState>Nichts offen.</EmptyState>;
  const shown = all ? groups : groups.slice(0, SHOWN);
  return (
    <div>
      <ul className="border-line bg-surface divide-line divide-y rounded-lg border">
        {shown.map((g) => (
          <li key={g.person.key} className="px-3 py-2 sm:px-4">
            <p className="text-[15px] leading-5 font-medium">
              <button
                type="button"
                onClick={() => onOpen(g.person)}
                className="hover:text-accent inline-flex min-h-11 items-center text-left underline-offset-2 hover:underline md:min-h-8"
              >
                {g.person.name}
              </button>
              {g.person.buddy && (
                <span className="text-muted ml-2 text-[13px] font-normal">
                  Buddy: {g.person.buddy}
                </span>
              )}
            </p>
            {g.flags[0] && (
              <p className="mb-1 flex flex-col gap-0.5 py-1 text-[15px] leading-5 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-3 lg:flex lg:flex-col xl:grid">
                <FlagText flag={g.flags[0]} />
                <span className="min-w-0 break-words">
                  {g.flags[0].why}
                  <MoreHints count={g.flags.length - 1} />
                </span>
              </p>
            )}
          </li>
        ))}
      </ul>
      {groups.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          aria-expanded={all}
          className="text-accent mt-2 min-h-11 text-[15px] font-medium underline underline-offset-2"
        >
          {all ? 'Weniger anzeigen' : `Alle ${groups.length} anzeigen`}
        </button>
      )}
    </div>
  );
}
