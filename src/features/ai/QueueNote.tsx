import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { LIMITS } from '@/domain/ai/plan';
import type { QueueKind } from '@/domain/ai/queue';
import { TextArea } from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';
import { useAi } from './context';
import { QueueItem } from './QueueItem';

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
        <QueueItem
          key={`${kind}:${id}`}
          label="Vorgemerkt für Claude"
          text={queued}
          max={LIMITS.noteChars}
          onSave={(next) => ai.edit(kind, id, next)}
          onRemove={() => ai.remove(kind, id)}
        />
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
