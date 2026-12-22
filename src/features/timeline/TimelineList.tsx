import { Fragment, useState } from 'react';
import {
  dateLabel,
  groupByMonth,
  type MonthLoad,
  type Period,
  type TimelineItem,
} from '@/domain/timeline';
import { Button } from '@/ui/shadcn/button';
import { ItemShape } from './ItemShape';

const monthTitle = (d: Date): string =>
  d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

/**
 * Schmale Ansicht: dieselben Punkte nach Monaten untereinander, mit „Heute“-Trenner. Frühere Monate
 * sind zuerst eingeklappt, damit oben steht, was kommt.
 */
export function TimelineList({
  items,
  loads,
  today,
  period,
  selectedId,
  onOpen,
}: {
  items: TimelineItem[];
  loads: MonthLoad[];
  today: Date;
  period: Period;
  selectedId: string | null;
  onOpen: (item: TimelineItem) => void;
}) {
  const [pastOpen, setPastOpen] = useState(false);
  const all = groupByMonth(items);
  const month = new Date(today.getFullYear(), today.getMonth(), 1);
  const past = period === 'alles' ? all.filter((g) => g.date < month) : [];
  const pastCount = past.reduce((sum, g) => sum + g.items.length, 0);
  const groups = pastOpen ? all : all.slice(past.length);
  const todayAt = groups.findIndex((g) => g.date > today);
  const tight = new Map(loads.filter((l) => l.tight).map((l) => [l.key, l.total]));
  return (
    <div className="flex flex-col gap-4">
      {pastCount > 0 && (
        <Button
          type="button"
          variant="outline"
          aria-expanded={pastOpen}
          onClick={() => setPastOpen((v) => !v)}
          className="self-start"
        >
          {pastOpen ? 'Frühere Monate ausblenden' : `Frühere Monate zeigen (${pastCount})`}
        </Button>
      )}
      {groups.map((g, i) => (
        <Fragment key={g.key}>
          {i === todayAt && (
            <div role="separator" aria-label="Heute" className="flex items-center gap-3">
              <span className="bg-accent-brand h-0.5 flex-1" />
              <span className="text-accent text-[13px] font-semibold">Heute</span>
              <span className="bg-accent-brand h-0.5 flex-1" />
            </div>
          )}
          <section aria-labelledby={`tl-${g.key}`} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`tl-${g.key}`} className="text-[17px] font-semibold">
                {monthTitle(g.date)}
              </h2>
              {tight.has(g.key) && (
                <span className="bg-warn-soft text-warn rounded-md px-2 py-0.5 text-[13px] font-medium">
                  Engpass, Summe {tight.get(g.key)}
                </span>
              )}
            </div>
            <ul className="border-line bg-surface divide-line divide-y overflow-hidden rounded-lg border">
              {g.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(item)}
                    aria-pressed={selectedId === item.id}
                    className="hover:bg-surface-2 aria-pressed:bg-accent-soft flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left"
                  >
                    <ItemShape item={item} />
                    <span className="min-w-0">
                      <span className="block break-words">{item.title}</span>
                      <span className="text-muted block text-[13px]">
                        {dateLabel(item)} · {item.lane} · {item.status}
                        {item.isBpsa && ' · BPSA'}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </Fragment>
      ))}
    </div>
  );
}
