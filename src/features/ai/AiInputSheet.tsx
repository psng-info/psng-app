import { useId, useState } from 'react';
import { LIMITS } from '@/domain/ai/plan';
import { queueCount } from '@/domain/ai/queue';
import { controlClass } from '@/ui/blocks/fields';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { Checkbox } from '@/ui/shadcn/checkbox';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/ui/shadcn/sheet';
import { useAi } from './context';
import { AI_HINT } from './QueueNote';

/** Bottom-Sheet für freie Texte (E-Mail, Chat, Notizen), die Claude zuordnen oder beantworten soll. */
export function AiInputSheet({
  onProcess,
}: {
  /** `hasText` = gerade neuer Text eingegeben (nicht nur schon Vorgemerktes). */
  onProcess: (wantReply: boolean, hasText: boolean) => void;
}) {
  const ai = useAi();
  const [text, setText] = useState('');
  const [wantReply, setWantReply] = useState(false);
  const textId = useId();
  const replyId = useId();

  if (!ai) return null;

  const trimmed = text.trim();
  const tooLong = trimmed.length > LIMITS.freeChars;
  const canProcess = !tooLong && Boolean(trimmed || queueCount(ai.queue) > 0);

  const handleProcess = (): void => {
    if (!canProcess) return;
    if (trimmed) {
      ai.addFree(trimmed);
      setText('');
    }
    onProcess(wantReply, Boolean(trimmed));
  };

  const handleQueue = (): void => {
    if (!trimmed || tooLong) return;
    ai.addFree(trimmed);
    setText('');
    ai.closeInput();
  };

  return (
    <Sheet open={ai.inputOpen} onOpenChange={(open) => !open && ai.closeInput()}>
      <SheetContent className="mx-auto max-h-[92dvh] w-full max-w-3xl">
        <div className="flex flex-col gap-4">
          <SheetHeader>
            <SheetTitle>KI-Chat</SheetTitle>
            <SheetDescription>
              Füge eine E-Mail, Chat-Nachricht oder Notizen ein. Claude schlägt passende Änderungen
              vor.
            </SheetDescription>
          </SheetHeader>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={textId} className="text-muted text-sm font-medium">
              Nachricht oder Notizen
            </label>
            <textarea
              id={textId}
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Konversation, Mail oder Notizen einfügen …"
              className={cn(controlClass, 'resize-y')}
            />
          </div>

          {tooLong && (
            <p role="alert" className="text-crit text-sm">
              Zu lang: höchstens {LIMITS.freeChars.toLocaleString('de-DE')} Zeichen, gerade{' '}
              {trimmed.length.toLocaleString('de-DE')}. Bitte kürzen oder aufteilen.
            </p>
          )}
          <p className="text-muted text-sm">{AI_HINT}</p>

          <label
            htmlFor={replyId}
            className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"
          >
            <span className="flex size-11 shrink-0 items-center justify-center">
              <Checkbox
                id={replyId}
                checked={wantReply}
                onCheckedChange={(v) => setWantReply(v === true)}
              />
            </span>
            Auch Antwort-Entwurf erstellen
          </label>

          {ai.queue.free.length > 0 && (
            <ul aria-label="Bereits vorgemerkt" className="flex flex-col gap-2">
              {ai.queue.free.map((entry, idx) => (
                <li
                  key={`${idx}-${entry.slice(0, 20)}`}
                  className="border-line flex items-start gap-3 rounded-md border p-3"
                >
                  <p className="min-w-0 flex-1 text-sm break-words whitespace-pre-wrap">{entry}</p>
                  <Button type="button" variant="ghost" onClick={() => ai.removeFree(idx)}>
                    Entfernen
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <SheetFooter>
          <Button type="button" disabled={!canProcess} onClick={handleProcess}>
            Mit Claude verarbeiten
          </Button>
          {trimmed ? (
            <Button type="button" variant="outline" disabled={tooLong} onClick={handleQueue}>
              Nur vormerken
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={ai.closeInput}>
              Abbrechen
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
