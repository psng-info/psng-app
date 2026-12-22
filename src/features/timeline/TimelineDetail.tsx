import { ExternalLink, ListFilter, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { MEETINGS_URL, WIKI_URL } from '@/app/sources';
import { SHEET_IDS } from '@/data/config';
import {
  dateLabel,
  sourceLinks,
  textLinks,
  type Lane,
  type LinkPart,
  type SourceDefaults,
  type TimelineItem,
  type TimelineStatus,
} from '@/domain/timeline';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { SheetTitle } from '@/ui/shadcn/sheet';
import { ItemShape } from './ItemShape';

const DEFAULTS: SourceDefaults = {
  meetings: MEETINGS_URL,
  wiki: WIKI_URL,
  lectures: `https://docs.google.com/spreadsheets/d/${SHEET_IDS.lectures}/edit`,
};

const LINK = 'text-accent underline underline-offset-2';
/** Eigenständige Ziele: am Handy 44 px hoch. */
const TARGET = 'inline-flex min-h-11 items-center gap-1.5 text-left md:min-h-0';

function Part({ part, className }: { part: LinkPart; className?: string }) {
  if (!part.href) return <span className={className}>{part.text}</span>;
  if (part.href.startsWith('#')) {
    return (
      <a href={part.href} className={cn(LINK, className)}>
        {part.text}
      </a>
    );
  }
  return (
    <a
      href={part.href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(LINK, 'break-words', className)}
    >
      {part.text}
      <ExternalLink aria-hidden="true" className="ml-1 inline size-3.5 shrink-0" />
      <span className="sr-only"> (neuer Tab)</span>
    </a>
  );
}

function FilterButton({ value, onClick }: { value: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Nur ${value} zeigen`}
      title={`Nur ${value} zeigen`}
      className={cn(LINK, TARGET)}
    >
      {value}
      <ListFilter aria-hidden="true" className="size-3.5 shrink-0" />
    </button>
  );
}

const SIZE_LABEL = { 1: 'klein', 2: 'mittel', 3: 'groß' } as const;

/** Alle Angaben zu einem Punkt, nur lesen. Feld unter dem Zeitstrahl (ab 1024 px) oder Bottom-Sheet. */
export function TimelineDetail({
  item,
  inSheet,
  onClose,
  onLane,
  onStatus,
}: {
  item: TimelineItem;
  inSheet: boolean;
  onClose: () => void;
  /** Zeigt nur diesen Bereich oder Status. */
  onLane: (lane: Lane) => void;
  onStatus: (status: TimelineStatus) => void;
}) {
  const sources = sourceLinks(item.source, item.link, DEFAULTS);
  // Wege hängen nicht an den Filtern, dort bleiben Bereich und Status Text.
  const filters = !item.path;
  const rows: [string, ReactNode][] = [
    ['Datum', dateLabel(item)],
    [
      'Bereich',
      filters ? <FilterButton value={item.lane} onClick={() => onLane(item.lane)} /> : item.lane,
    ],
    ['Weg', item.path],
    ['Größe', SIZE_LABEL[item.size]],
    [
      sources.length > 1 ? 'Quellen' : 'Quelle',
      sources.length > 0 && (
        <span className="flex flex-col items-start md:gap-1">
          {sources.map((s) => (
            <Part key={s.text + s.href} part={s} className={TARGET} />
          ))}
        </span>
      ),
    ],
    ['Notiz', item.note && textLinks(item.note).map((p, i) => <Part key={i} part={p} />)],
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        {inSheet ? (
          <SheetTitle className="text-[17px] leading-6 break-words">{item.title}</SheetTitle>
        ) : (
          <>
            <h2 className="min-w-0 text-[17px] leading-6 font-semibold break-words">
              {item.title}
            </h2>
            <Button type="button" variant="ghost" onClick={onClose} aria-label="Detail schließen">
              <X aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
      <p className="flex items-center gap-2">
        <ItemShape item={item} />
        {filters ? (
          <FilterButton value={item.status} onClick={() => onStatus(item.status)} />
        ) : (
          item.status
        )}
        {item.isBpsa && <span>BPSA</span>}
      </p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1 text-[15px]">
        {rows
          .filter(([, value]) => Boolean(value))
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="break-words whitespace-pre-line">{value}</dd>
            </div>
          ))}
      </dl>
      {item.isTalk && (
        <Button asChild className="self-start">
          <a href={`#/talks/${encodeURIComponent(item.id)}`}>Talk öffnen</a>
        </Button>
      )}
    </div>
  );
}
