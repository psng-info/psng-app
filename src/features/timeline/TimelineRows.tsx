import { dateLabel, type TimelineItem } from '@/domain/timeline';
import { ItemShape } from './ItemShape';

/** Punkte als Zeilenliste, ein Klick öffnet das Detail. */
export function TimelineRows({
  items,
  selectedId,
  onOpen,
}: {
  items: TimelineItem[];
  selectedId: string | null;
  onOpen: (item: TimelineItem) => void;
}) {
  return (
    <ul className="border-line bg-surface divide-line divide-y overflow-hidden rounded-lg border">
      {items.map((item) => (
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
  );
}
