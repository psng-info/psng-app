import { useMemo } from 'react';
import { useHrData } from '@/data/repos/hr';
import { useTalksData } from '@/data/repos/talks';
import { useTodosData } from '@/data/repos/todos';
import { LIMITS } from '@/domain/ai/plan';
import { queueCount, type QueueKind } from '@/domain/ai/queue';
import { formatShort } from '@/domain/dates';
import { buildPeople } from '@/domain/hr';
import { buildTalksModel } from '@/domain/talks/model';
import { parseTodos } from '@/domain/todos';
import { useHasRole } from '@/features/access/CurrentUser';
import { Button } from '@/ui/shadcn/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/ui/shadcn/sheet';
import { useAi } from './context';
import type { PlanSources } from './plan';
import { QueueItem } from './QueueItem';

interface QueueSheetProps {
  onClose: () => void;
  /** Verarbeiten starten. Fehlt, solange Claude arbeitet oder ein Vorschlag bereitliegt. */
  onProcess?: (() => void) | undefined;
}

const KIND: Record<QueueKind, string> = { todos: 'To-do', people: 'Person', talks: 'Talk' };

/** Alles Vorgemerkte als Liste, je mit „Bearbeiten“ und „Entfernen“. HR-Daten nur für die Rolle hr. */
export function QueueSheet(props: QueueSheetProps) {
  return useHasRole('hr') ? <WithHr {...props} /> : <List {...props} hr={null} />;
}

function WithHr(props: QueueSheetProps) {
  return <List {...props} hr={useHrData().data ?? null} />;
}

function List({ onClose, onProcess, hr }: QueueSheetProps & { hr: PlanSources['hr'] }) {
  const ai = useAi();
  const todos = useTodosData().data;
  const talks = useTalksData().data;

  /** Namen statt IDs und Schlüssel. */
  const names = useMemo(() => {
    const today = new Date();
    return {
      todos: new Map(todos ? parseTodos(todos, today).map((t) => [t.id, t.title]) : []),
      people: new Map(hr ? buildPeople(hr, today).map((p) => [p.key, p.name]) : []),
      talks: new Map(
        talks
          ? buildTalksModel(talks, today).talks.map((t) => [
              t.key,
              [t.date ? formatShort(t.date, today) : '', t.title].filter(Boolean).join(' · '),
            ])
          : [],
      ),
    };
  }, [todos, talks, hr]);

  if (!ai) return null;
  /** Nach dem letzten Eintrag gibt es nichts mehr zu zeigen. */
  const removed = (): void => {
    if (queueCount(ai.queue) <= 1) onClose();
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="mx-auto max-h-[92dvh] w-full max-w-3xl">
        <div className="flex flex-col gap-4">
          <SheetHeader>
            <SheetTitle>Vorgemerkt für Claude</SheetTitle>
            <SheetDescription>
              Hier kannst du deine Notizen noch ändern, bevor Claude sie liest.
            </SheetDescription>
          </SheetHeader>
          <ul aria-label="Vorgemerkte Notizen" className="flex flex-col gap-3">
            {(['todos', 'people', 'talks'] as const).flatMap((kind) =>
              Object.entries(ai.queue[kind]).map(([id, text]) => (
                <li key={`${kind}:${id}`}>
                  <QueueItem
                    hint={KIND[kind]}
                    label={names[kind].get(id) || 'Ohne Titel'}
                    text={text}
                    max={LIMITS.noteChars}
                    onSave={(next) => ai.edit(kind, id, next)}
                    onRemove={() => {
                      ai.remove(kind, id);
                      removed();
                    }}
                  />
                </li>
              )),
            )}
            {ai.queue.free.map((text, i) => (
              <li key={`free:${i}/${ai.queue.free.length}`}>
                <QueueItem
                  label="Freier Text"
                  text={text}
                  max={LIMITS.freeChars}
                  onSave={(next) => ai.editFree(i, next)}
                  onRemove={() => {
                    ai.removeFree(i);
                    removed();
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
        <SheetFooter>
          {onProcess && (
            <Button type="button" onClick={onProcess}>
              Mit Claude verarbeiten
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Schließen
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
