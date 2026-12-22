import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { QueueKind } from '@/domain/ai/queue';
import { TextArea } from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';
import { useAi } from './context';

export const AI_HINT =
  'Dein Text geht so an Claude (Anthropic), auch Namen, Links und Kontaktdaten.';

/** „Für Claude vormerken“ neben einem vorhandenen Notizfeld. Leert das Feld über `onQueued`. */
export function QueueButton({
  kind,
  id,
  text,
  onQueued,
}: {
  kind: QueueKind;
  id: string;
  text: string;
  onQueued: () => void;
}) {
  const ai = useAi();
  if (!ai) return null;
  return (
    <Button
      type="button"
      variant="outline"
      disabled={!text.trim()}
      onClick={() => {
        ai.add(kind, id, text);
        onQueued();
      }}
    >
      <Sparkles aria-hidden="true" />
      Für Claude vormerken
    </Button>
  );
}

/** Hinweis, was an Claude geht, und was zu diesem Eintrag schon vorgemerkt ist. */
export function QueuedNote({ kind, id }: { kind: QueueKind; id: string }) {
  const ai = useAi();
  if (!ai) return null;
  const queued = ai.queue[kind][id];
  return (
    <>
      <p className="text-muted text-sm">{AI_HINT}</p>
      {queued && (
        <div className="border-line flex items-start gap-3 rounded-md border p-3">
          <p className="min-w-0 flex-1 text-sm break-words whitespace-pre-wrap">
            <span className="text-muted block font-medium">Vorgemerkt für Claude</span>
            {queued}
          </p>
          <Button type="button" variant="ghost" onClick={() => ai.remove(kind, id)}>
            Entfernen
          </Button>
        </div>
      )}
    </>
  );
}

/** Eigenes Eingabefeld, wo es noch keines gibt (Talk-Detail). */
export function QueueForm({ kind, id }: { kind: QueueKind; id: string }) {
  const ai = useAi();
  const [text, setText] = useState('');
  if (!ai) return null;
  return (
    <section aria-label="Notiz für Claude" className="flex flex-col gap-2">
      <TextArea label="Notiz für Claude" value={text} onChange={setText} rows={2} />
      <div>
        <QueueButton kind={kind} id={id} text={text} onQueued={() => setText('')} />
      </div>
      <QueuedNote kind={kind} id={id} />
    </section>
  );
}
