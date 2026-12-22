import { ExternalLink, X } from 'lucide-react';
import { dateLabel, type TimelineItem } from '@/domain/timeline';
import { Button } from '@/ui/shadcn/button';
import { SheetTitle } from '@/ui/shadcn/sheet';
import { ItemShape } from './ItemShape';

const SIZE_LABEL = { 1: 'klein', 2: 'mittel', 3: 'groß' } as const;

/** Alle Angaben zu einem Punkt, nur lesen. Feld unter dem Zeitstrahl (ab 1024 px) oder Bottom-Sheet. */
export function TimelineDetail({
  item,
  inSheet,
  onClose,
}: {
  item: TimelineItem;
  inSheet: boolean;
  onClose: () => void;
}) {
  const link = /^https?:\/\//i.test(item.link) ? item.link : '';
  const rows: [string, string][] = [
    ['Datum', dateLabel(item)],
    ['Bereich', item.lane],
    ['Weg', item.path],
    ['Größe', SIZE_LABEL[item.size]],
    ['Quelle', item.source],
    ['Notiz', item.note],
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
        <span>
          {item.status}
          {item.isBpsa && ', BPSA'}
        </span>
      </p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-[15px]">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="break-words whitespace-pre-line">{value}</dd>
            </div>
          ))}
      </dl>
      {(link || item.isTalk) && (
        <div className="flex flex-wrap gap-2">
          {item.isTalk && (
            <Button asChild>
              <a href={`#/talks/${encodeURIComponent(item.id)}`}>Talk öffnen</a>
            </Button>
          )}
          {link && (
            <Button asChild variant="outline">
              <a href={link} target="_blank" rel="noopener noreferrer">
                Link öffnen
                <ExternalLink aria-hidden="true" />
                <span className="sr-only">(neuer Tab)</span>
              </a>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
