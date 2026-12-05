import type { TalkStats } from '@/domain/talks/model';
import { formatShort } from '@/domain/dates';
import { hasYT } from '@/domain/talks/steps';
import { cell } from '@/domain/talks/steps';
import { EmptyState } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';
import { fmtNumber } from './format';
import { talkHref } from './links';

function Bar({
  label,
  value,
  max,
  shown,
  fill,
  warn,
  title,
}: {
  label: string;
  value: number;
  max: number;
  shown: string;
  fill: string;
  warn?: boolean;
  title?: string;
}) {
  return (
    <div className="flex items-center gap-2" title={title}>
      <span className="text-muted w-12 shrink-0 text-xs">{label}</span>
      <div className="bg-bg h-3 min-w-0 flex-1 rounded-r">
        {value > 0 && (
          <div
            className={cn('h-full min-w-0.5 rounded-r', fill)}
            style={{ width: `${Math.max(2, (value / max) * 100)}%` }}
          />
        )}
      </div>
      <span
        className={cn(
          'w-12 shrink-0 text-right font-mono text-[13px] tabular-nums',
          warn && 'text-warn font-medium',
        )}
      >
        {shown}
      </span>
    </div>
  );
}

export function Numbers({
  stats,
  today,
  onOpen,
}: {
  stats: TalkStats;
  today: Date;
  onOpen: (key: string) => void;
}) {
  if (!stats.rows.length) return <EmptyState>Noch keine Zahlen.</EmptyState>;
  return (
    <div className="border-line bg-surface rounded-[10px] border p-3 sm:p-4">
      <p className="text-muted mb-4 text-[15px] leading-5">
        <span className="text-fg font-mono font-medium">{fmtNumber(stats.totalTn)}</span>{' '}
        Teilnehmende gesamt ·{' '}
        <span className="text-fg font-mono font-medium">{fmtNumber(stats.totalViews)}</span>{' '}
        YouTube-Views nach 4 Wochen
      </p>
      <ul className="flex flex-col gap-4 sm:gap-3">
        {stats.rows.map(({ talk, tn, views }) => {
          const vo = cell(talk.raw, 'TN vor Ort');
          const on = cell(talk.raw, 'TN online');
          return (
            <li
              key={talk.key}
              className="grid gap-x-6 gap-y-1.5 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center"
            >
              <a
                href={talkHref(talk.key)}
                onClick={(e) => {
                  e.preventDefault();
                  onOpen(talk.key);
                }}
                className="hover:text-accent min-w-0 truncate text-sm underline-offset-2 hover:underline"
                title={talk.title}
              >
                <span className="font-mono text-[0.8125rem]">
                  {talk.date ? formatShort(talk.date, today) : ''}
                </span>{' '}
                · {talk.names.join(', ')}
              </a>
              <Bar
                label="TN"
                value={tn}
                max={stats.maxTn}
                shown={tn ? String(tn) : '–'}
                fill="bg-accent"
                title={`${tn} gesamt${vo ? `, vor Ort ${vo}` : ''}${on ? `, online ${on}` : ''}`}
              />
              <Bar
                label="Views"
                value={views}
                max={stats.maxViews}
                shown={views ? fmtNumber(views) : hasYT(talk) ? 'fehlt' : '–'}
                fill="bg-accent2"
                warn={!views && hasYT(talk)}
                title={
                  views
                    ? `${views} Views nach 4 Wochen`
                    : hasYT(talk)
                      ? 'Views noch nicht eingetragen'
                      : 'nicht veröffentlicht'
                }
              />
            </li>
          );
        })}
      </ul>
      {stats.averageTn !== null && (
        <p className="border-line mt-4 border-t pt-3 text-sm">
          <span className="font-mono font-medium">Ø {stats.averageTn}</span> Teilnehmende pro Talk
        </p>
      )}
    </div>
  );
}
