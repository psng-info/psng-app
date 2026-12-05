import { useState } from 'react';
import type { ActionItem } from '@/domain/talks/types';
import { EmptyState, LevelIcon } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';
import { talkHref } from './links';

const FOLDED = 6;

/**
 * Handlungsbedarf als dichte Zeilen, gruppiert pro Talk. Pro Zeile ein farbiges Merkmal:
 * die Stufe (Symbol und Stichwort in Rot oder Gelb), der Grund steht in normaler Schrift.
 */
export function ActionList({
  items,
  onOpen,
}: {
  items: ActionItem[];
  onOpen: (key: string) => void;
}) {
  const [all, setAll] = useState(false);
  if (!items.length) return <EmptyState>Nichts offen.</EmptyState>;
  const shown = all ? items : items.slice(0, FOLDED);
  return (
    <div>
      <ul className="border-line bg-surface divide-line divide-y rounded-[10px] border">
        {shown.map((item, i) => (
          <li key={`${item.talk?.key ?? item.label}-${i}`} className="px-3 py-2 sm:px-4">
            <p className="text-[15px] leading-5 font-medium">
              {item.talk ? (
                <a
                  href={talkHref(item.talk.key)}
                  onClick={(e) => {
                    e.preventDefault();
                    if (item.talk) onOpen(item.talk.key);
                  }}
                  className="hover:text-accent inline-flex min-h-11 items-center underline-offset-2 hover:underline md:min-h-8"
                >
                  {item.label}
                </a>
              ) : (
                <span className="inline-flex min-h-8 items-center">{item.label}</span>
              )}
            </p>
            <ul className="mb-1 flex flex-col">
              {item.flags.map((f, j) => (
                <li
                  key={j}
                  className="flex flex-col gap-0.5 py-1 text-[15px] leading-5 sm:grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-3 lg:flex lg:flex-col xl:grid"
                >
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 font-medium',
                      f.level === 'crit' ? 'text-crit' : 'text-warn',
                    )}
                  >
                    <LevelIcon level={f.level} />
                    {f.tag}
                  </span>
                  <span className="min-w-0 break-words">{f.why}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {items.length > FOLDED && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          aria-expanded={all}
          className="text-accent mt-2 min-h-11 text-[15px] font-medium underline underline-offset-2"
        >
          {all ? 'Weniger anzeigen' : `Alle ${items.length} anzeigen`}
        </button>
      )}
    </div>
  );
}
