import { X } from 'lucide-react';
import { formatShort, relDays } from '@/domain/dates';
import { cell } from '@/domain/talks/steps';
import type { Talk } from '@/domain/talks/types';
import { StatusBadge } from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';
import { SheetTitle } from '@/ui/shadcn/sheet';
import { speakerLine } from './format';
import { QueueForm } from '@/features/ai/QueueNote';
import { TalkBody, type TalkCtx } from './TalkBody';

/**
 * Detail eines Talks: Kopf mit Datum, Status, Titel und Speaker, darunter der ganze Inhalt in einer Spalte.
 * Steht in der rechten Spalte (ab 1024 px) oder im Bottom-Sheet.
 */
export function TalkDetail({
  talk,
  ctx,
  inSheet,
  onClose,
}: {
  talk: Talk;
  ctx: TalkCtx;
  /** Im Bottom-Sheet: Titel ist der Sheet-Titel, das Sheet bringt sein eigenes Schließen mit. */
  inSheet: boolean;
  onClose: () => void;
}) {
  const meta = [cell(talk.raw, 'Reihe'), cell(talk.raw, 'Format'), cell(talk.raw, 'Sprache')]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="flex flex-col gap-5">
      <header>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[13px]">
            {talk.date ? formatShort(talk.date, ctx.today) : 'ohne Datum'}
            {talk.date && <span className="text-muted"> · {relDays(talk.date, ctx.today)}</span>}
          </span>
          <StatusBadge status={talk.status} />
          {!inSheet && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Detail schließen"
              title="Detail schließen (Esc)"
              className="-mt-1 -mr-2 ml-auto"
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
        <div className="mt-1 pr-8">
          {inSheet ? (
            <SheetTitle className="text-[17px] leading-6 break-words">{talk.title}</SheetTitle>
          ) : (
            <h3 className="font-display text-[17px] leading-6 font-semibold break-words">
              {talk.title}
            </h3>
          )}
          <p className="text-muted mt-0.5 text-[15px] leading-5 break-words">
            {speakerLine(talk) || talk.names.join(', ')}
          </p>
          {meta && <p className="text-muted text-[13px] leading-[18px]">{meta}</p>}
        </div>
      </header>
      <QueueForm key={talk.key} kind="talks" id={talk.key} />
      <TalkBody talk={talk} ctx={ctx} />
    </div>
  );
}
