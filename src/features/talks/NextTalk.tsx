import { CircleAlert } from 'lucide-react';
import { formatShort } from '@/domain/dates';
import { cell } from '@/domain/talks/steps';
import type { Talk } from '@/domain/talks/types';
import { EmptyState, ProgressSegments, Section } from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';
import { progressOf, speakerLine } from './format';
import { SpeakerAvatars } from './SpeakerAvatars';

function countdown(dd: number | null): string {
  if (dd === null) return '';
  return dd === 0 ? 'heute' : dd === 1 ? 'morgen' : `in ${dd} Tagen`;
}

/**
 * Der nächste Talk als ruhiger Kopfblock: Datum und Countdown in Mono, Titel, Speaker und Ort,
 * der Fortschritt der Schritte als schlanke Leiste. Nur überfällige Schritte tragen Farbe.
 */
export function NextTalk({
  talk,
  today,
  onOpen,
}: {
  talk: Talk | null;
  today: Date;
  onOpen: (key: string) => void;
}) {
  if (!talk) {
    return (
      <Section title="Nächster Talk" tour="talks-next">
        <EmptyState>Kein Talk mit Termin geplant.</EmptyState>
      </Section>
    );
  }
  const p = progressOf(talk);
  const when = [
    talk.date ? formatShort(talk.date, today) : '',
    cell(talk.raw, 'Uhrzeit'),
    countdown(talk.dd),
  ].filter(Boolean);
  const where = [cell(talk.raw, 'Reihe'), cell(talk.raw, 'Format'), cell(talk.raw, 'Ort')].filter(
    Boolean,
  );
  return (
    <Section title="Nächster Talk" tour="talks-next">
      <div className="border-line bg-surface flex flex-col gap-4 rounded-[10px] border p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
        <div className="min-w-0 lg:max-w-[34rem] lg:flex-1">
          <p className="text-fg font-mono text-[15px] leading-5 font-medium">{when.join(' · ')}</p>
          <p className="mt-1 text-[17px] leading-6 font-semibold break-words">{talk.title}</p>
          <div className="mt-1 flex items-center gap-3">
            <SpeakerAvatars talk={talk} size={48} />
            <p className="text-muted min-w-0 text-[15px] leading-5 break-words">
              {speakerLine(talk) || talk.names.join(', ')}
              {where.length > 0 && ` · ${where.join(' · ')}`}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:w-[28rem] lg:shrink-0">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <ProgressSegments segments={p.segments} label={p.label} />
            <p className="text-muted flex flex-wrap items-center gap-x-3 text-[13px] leading-[18px]">
              <span className="font-mono">
                {p.done} von {p.total} Schritten
              </span>
              {p.late > 0 && (
                <span className="text-crit inline-flex items-center gap-1 font-medium">
                  <CircleAlert className="size-3.5" aria-hidden="true" />
                  {p.late} überfällig
                </span>
              )}
            </p>
          </div>
          <Button type="button" variant="outline" onClick={() => onOpen(talk.key)}>
            Details
          </Button>
        </div>
      </div>
    </Section>
  );
}
