import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { formatShort } from '@/domain/dates';
import type { SpeakerPool as Pool } from '@/domain/talks/model';
import { speakerPhoto } from '@/domain/photos';
import { cell } from '@/domain/talks/steps';
import { Avatar, EmptyState, Section, StatFilters } from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';

const CLOSED = /^(gesprochen|abgesagt)$/;

function Dl({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => !!v);
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 text-[15px] leading-5">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Speaker-Pool: Zahlenzeile nach Status (Schalter), darunter pro Person eine Zeile.
 * Die Zeile klappt auf und zeigt Thema, Kontaktweg, Notizen und den verknüpften Talk.
 */
export function SpeakerPool({
  pool,
  today,
  onOpen,
}: {
  pool: Pool;
  today: Date;
  onOpen: (key: string) => void;
}) {
  const [status, setStatus] = useState('');
  const entries = pool.entries.filter((e) =>
    status ? e.status === status : !CLOSED.test(e.status),
  );
  return (
    <Section
      title="Speaker-Pool"
      count={String(pool.entries.length)}
      hint={status ? undefined : 'Ohne Filter: alle, die noch nicht gesprochen haben'}
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <StatFilters
          label="Speaker nach Status"
          entries={pool.statuses.map((s) => ({ key: s.status, label: s.status, count: s.count }))}
          active={status}
          onToggle={(k) => setStatus((cur) => (cur === k ? '' : k))}
        />
        {pool.endorsements && (
          <p className="text-muted text-[15px]">
            <span className="text-fg font-mono">
              {pool.endorsements.yes}/{pool.endorsements.spoken}
            </span>{' '}
            Endorsements erhalten
          </p>
        )}
      </div>
      {entries.length === 0 ? (
        <EmptyState>Niemand in dieser Gruppe.</EmptyState>
      ) : (
        <ul className="border-line bg-surface divide-line divide-y overflow-hidden rounded-[10px] border">
          {entries.map(({ speaker, status: st, talk }) => {
            const raw = speaker.raw;
            const name = [cell(raw, 'Akad. Titel'), speaker.name].filter(Boolean).join(' ');
            const meta = [cell(raw, 'Affiliation'), cell(raw, 'Thema')].filter(Boolean);
            return (
              <li key={speaker.row}>
                <details className="group">
                  <summary className="no-marker hover:bg-surface-2 flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2.5 sm:px-4">
                    <Avatar name={speaker.name} src={speakerPhoto(speaker.name)} size={24} />
                    <span className="block min-w-0 flex-1">
                      <span className="block text-[15px] leading-5 font-medium break-words">
                        {name}
                      </span>
                      {meta.length > 0 && (
                        <span className="text-muted block text-[13px] leading-[18px] break-words">
                          {meta.join(' · ')}
                        </span>
                      )}
                    </span>
                    <span className="text-muted shrink-0 text-[13px]">{st}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className="text-muted size-4 shrink-0 transition-transform duration-[160ms] group-open:rotate-180"
                    />
                  </summary>
                  <div className="reveal flex flex-col gap-3 px-3 pt-1 pb-3 sm:px-4">
                    <Dl
                      items={[
                        ['Kontakt via', cell(raw, 'Kontakt via (PSNG)')],
                        ['Empfohlen von', cell(raw, 'Empfohlen von')],
                        ['Nächster Schritt', cell(raw, 'Nächster Schritt')],
                        st === 'gesprochen'
                          ? ['Endorsement', cell(raw, 'Endorsement') || 'offen']
                          : ['', ''],
                        ['Letzter Kontakt', cell(raw, 'Letzter Kontakt')],
                      ]}
                    />
                    {cell(raw, 'Notizen') && (
                      <p className="text-muted text-[15px] whitespace-pre-line">
                        {cell(raw, 'Notizen')}
                      </p>
                    )}
                    {talk && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="self-start"
                        onClick={() => onOpen(talk.key)}
                      >
                        Talk {talk.date ? `am ${formatShort(talk.date, today)} ` : ''}öffnen
                      </Button>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
