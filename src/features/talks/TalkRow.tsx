import { CircleAlert } from 'lucide-react';
import { memo } from 'react';
import { formatShort, relDays } from '@/domain/dates';
import { nextOpenStep } from '@/domain/talks/next';
import { cell, isOff } from '@/domain/talks/steps';
import type { Talk } from '@/domain/talks/types';
import { ProgressSegments } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';
import { dueText, progressOf, speakerLine } from './format';
import { cardId } from './links';
import { SpeakerAvatars } from './SpeakerAvatars';

/**
 * Eine Zeile der Talk-Liste: Datum (Mono) | Titel und Speaker | Fortschritt und nächster fälliger Schritt.
 * Die ganze Zeile öffnet das Detail. Farbe trägt nur ein überfälliger nächster Schritt (mit Symbol und Text).
 */
export const TalkRow = memo(function TalkRow({
  talk,
  today,
  selected,
  onOpen,
}: {
  talk: Talk;
  today: Date;
  selected: boolean;
  onOpen: (key: string) => void;
}) {
  const p = progressOf(talk);
  const next = nextOpenStep(talk);
  const due = next?.due ? dueText(next.due, today) : null;
  const late = due?.tone === 'late';
  const off = isOff(talk);
  const meta = [
    speakerLine(talk) || talk.names.join(', '),
    cell(talk.raw, 'Reihe'),
    talk.status,
    talk.flags.length > 0
      ? `${talk.flags.length} ${talk.flags.length === 1 ? 'Hinweis' : 'Hinweise'}`
      : '',
  ].filter(Boolean);
  const nextLine = next ? `${next.def.label} · ${due?.text ?? ''}` : '';
  const dateText = talk.date ? formatShort(talk.date, today) : 'offen';
  return (
    <li
      id={cardId(talk)}
      data-talk-key={talk.key}
      className={cn(
        'border-line hover:bg-surface-2 border-t transition-colors first:border-t-0',
        selected && 'bg-surface-2 shadow-[inset_2px_0_0_var(--accent-brand)]',
        off && 'text-muted',
      )}
    >
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onOpen(talk.key)}
        className="flex min-h-14 w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-4"
      >
        <span className="hidden w-[4.5rem] shrink-0 sm:block">
          <span className="block font-mono text-[13px] leading-[18px]">{dateText}</span>
          {talk.date && (
            <span className="text-muted block text-[13px] leading-[18px]">
              {relDays(talk.date, today)}
            </span>
          )}
        </span>
        {talk.speakers.length > 0 && <SpeakerAvatars talk={talk} size={24} />}
        <span className="block min-w-0 flex-1">
          <span
            className={cn(
              'block text-base leading-[22px] font-medium break-words md:text-[15px] md:leading-5',
              off && 'line-through',
            )}
          >
            {talk.title}
          </span>
          <span className="text-muted mt-0.5 block text-[13px] leading-[18px] break-words">
            <span className="font-mono sm:hidden">{dateText} · </span>
            {meta.join(' · ')}
          </span>
          {/* Unter 640 px steht der Fortschritt hier statt in der Spalte rechts. */}
          {p.total > 0 && !off && (
            <span
              className={cn(
                'mt-0.5 flex items-center gap-1 text-[13px] leading-[18px] xl:hidden',
                late ? 'text-crit font-medium' : 'text-muted',
              )}
            >
              <ProgressSegments
                segments={p.segments}
                label={p.label}
                compact
                className="w-16 shrink-0"
              />
              <span className="font-mono whitespace-nowrap tabular-nums">
                {p.done}/{p.total}
              </span>
              {nextLine && (
                <>
                  {late && <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />}
                  <span className="min-w-0 truncate">· {nextLine}</span>
                </>
              )}
            </span>
          )}
        </span>
        {p.total > 0 && !off && (
          <span className="hidden w-44 shrink-0 flex-col gap-0.5 xl:flex">
            <span className="flex items-center gap-2">
              <ProgressSegments segments={p.segments} label={p.label} compact />
              <span className="font-mono text-[13px] leading-[18px] whitespace-nowrap tabular-nums">
                {p.done}/{p.total}
                <span className="sr-only"> Schritte erledigt</span>
              </span>
            </span>
            <span
              title={nextLine || undefined}
              className={cn(
                'flex items-center gap-1 text-[13px] leading-[18px]',
                late ? 'text-crit font-medium' : 'text-muted',
              )}
            >
              {late && <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />}
              <span className="min-w-0 truncate">
                {nextLine ? <>Nächster: {nextLine}</> : 'Keine offenen Schritte'}
              </span>
            </span>
          </span>
        )}
      </button>
    </li>
  );
});
