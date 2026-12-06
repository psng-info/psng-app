import type { TalkStats } from '@/domain/talks/model';
import { formatShort } from '@/domain/dates';
import { hasYT } from '@/domain/talks/steps';
import { cell } from '@/domain/talks/steps';
import { EmptyState } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';
import { fmtNumber } from './format';
import { talkHref } from './links';

/** Balken mit Zahl. Die Spaltenüberschrift der Tabelle sagt, was gemeint ist. */
function Bar({
  value,
  max,
  shown,
  fill,
  warn,
  title,
  detail,
}: {
  value: number;
  max: number;
  shown: string;
  fill: string;
  warn?: boolean;
  title?: string;
  /** Aufschlüsselung als sichtbarer Text unter dem Balken, nur am Handy (dort gibt es kein Hover). */
  detail?: string;
}) {
  return (
    <div title={title}>
      <div className="flex items-center gap-2">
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
            'w-11 shrink-0 text-right font-mono text-[13px] tabular-nums sm:w-12',
            warn && 'text-warn font-medium',
          )}
        >
          {shown}
        </span>
      </div>
      {detail && <p className="text-muted mt-0.5 text-xs leading-4 sm:hidden">{detail}</p>}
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
  const th = 'text-muted pb-2 text-left text-[13px] leading-[18px] font-normal';
  return (
    <div className="border-line bg-surface rounded-lg border p-3 sm:p-4">
      <p className="text-muted mb-4 text-[15px] leading-5">
        <span className="text-fg font-mono font-medium">{fmtNumber(stats.totalTn)}</span>{' '}
        Teilnehmende gesamt ·{' '}
        <span className="text-fg font-mono font-medium">{fmtNumber(stats.totalViews)}</span>{' '}
        YouTube-Views nach 4 Wochen
      </p>
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">Teilnehmende und YouTube-Views je Talk</caption>
        <colgroup>
          <col className="w-[36%]" />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={th}>
              Talk
            </th>
            <th scope="col" className={cn(th, 'pr-3 sm:pr-6')}>
              Teilnehmende
            </th>
            <th scope="col" className={th}>
              <span className="sm:hidden">Views nach 4 Wochen</span>
              <span className="hidden sm:inline">YouTube-Views nach 4 Wochen</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {stats.rows.map(({ talk, tn, views }) => {
            const vo = cell(talk.raw, 'TN vor Ort');
            const on = cell(talk.raw, 'TN online');
            return (
              <tr key={talk.key} className="border-line border-t">
                <th scope="row" className="py-2 pr-3 text-left font-normal sm:pr-6">
                  <a
                    href={talkHref(talk.key)}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpen(talk.key);
                    }}
                    className="hover:text-accent block min-h-11 py-2.5 text-sm break-words md:min-h-6 md:py-0 sm:truncate underline-offset-2 hover:underline"
                    title={talk.title}
                  >
                    <span className="font-mono text-[0.8125rem]">
                      {talk.date ? formatShort(talk.date, today) : ''}
                    </span>{' '}
                    · {talk.names.join(', ')}
                  </a>
                </th>
                <td className="py-2 pr-3 sm:pr-6">
                  <Bar
                    value={tn}
                    max={stats.maxTn}
                    shown={tn ? String(tn) : '–'}
                    fill="bg-accent"
                    title={`${tn} gesamt${vo ? `, vor Ort ${vo}` : ''}${on ? `, online ${on}` : ''}`}
                    {...(vo || on
                      ? {
                          detail: [vo && `vor Ort ${vo}`, on && `online ${on}`]
                            .filter(Boolean)
                            .join(' · '),
                        }
                      : {})}
                  />
                </td>
                <td className="py-2">
                  <Bar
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
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-muted mt-3 text-[13px] leading-[18px]">
        fehlt: der Wert sollte schon da sein, ist aber nicht eingetragen. –: noch nicht fällig.
      </p>
      {stats.averageTn !== null && (
        <p className="border-line mt-3 border-t pt-3 text-sm">
          <span className="font-mono font-medium">Ø {stats.averageTn}</span> Teilnehmende pro Talk
        </p>
      )}
    </div>
  );
}
