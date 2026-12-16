import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useUndo } from '@/app/undo';
import { useAuth } from '@/auth/useAuth';
import { useSheets } from '@/data/AdapterContext';
import { AiError } from '@/data/ai';
import { OFFLINE_HINT, useOnline } from '@/data/online';
import { applyItems, revertAll, type ApplyResult } from '@/data/repos/aiApply';
import { HR_QUERY_KEY, useHrData } from '@/data/repos/hr';
import { TALKS_KEY, useTalksData } from '@/data/repos/talks';
import { TODOS_KEY, useHasOwnerColumn, useTodosData } from '@/data/repos/todos';
import { removeHandled } from '@/domain/ai/apply';
import { emptyQueue, type Queue } from '@/domain/ai/queue';
import { useCurrentUser, useHasRole, useTeam } from '@/features/access/CurrentUser';
import { ErrorBanner, Skeleton } from '@/ui/blocks';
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
import { propose, type PlanSources, type Proposal } from './plan';
import { PreviewList } from './PreviewList';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'nothing' }
  | { status: 'ready'; proposal: Proposal };

type HrPart = { data: PlanSources['hr'] | undefined; failed: boolean; retry: () => void };

const LOAD_FAILED = 'Die Daten konnten nicht geladen werden.';

/** HR-Daten werden nur für die Rolle hr geladen. */
export function AiReview({ onClose }: { onClose: () => void }) {
  return useHasRole('hr') ? (
    <WithHr onClose={onClose} />
  ) : (
    <Review onClose={onClose} hr={{ data: null, failed: false, retry: () => {} }} />
  );
}

function WithHr({ onClose }: { onClose: () => void }) {
  const hr = useHrData();
  return (
    <Review
      onClose={onClose}
      hr={{ data: hr.data, failed: hr.isError && !hr.data, retry: () => void hr.refetch() }}
    />
  );
}

const merge = (current: Queue, removed: Queue): Queue => ({
  todos: { ...removed.todos, ...current.todos },
  people: { ...removed.people, ...current.people },
  talks: { ...removed.talks, ...current.talks },
  free: [...removed.free, ...current.free],
});

/** Die Einträge, die in `before` stehen und in `after` nicht mehr. */
const without = (before: Queue, after: Queue): Queue => {
  const gone = (a: Record<string, string>, b: Record<string, string>) =>
    Object.fromEntries(Object.entries(a).filter(([k]) => !(k in b)));
  return {
    todos: gone(before.todos, after.todos),
    people: gone(before.people, after.people),
    talks: gone(before.talks, after.talks),
    free: before.free.filter((f) => !after.free.includes(f)),
  };
};

function Review({ onClose, hr }: { onClose: () => void; hr: HrPart }) {
  const ai = useAi();
  const sheets = useSheets();
  const client = useQueryClient();
  const { push } = useUndo();
  const { getToken } = useAuth();
  const online = useOnline();
  const user = useCurrentUser();
  const team = useTeam();
  const todos = useTodosData();
  const talks = useTalksData();
  const hasOwner = useHasOwnerColumn();

  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [applying, setApplying] = useState(false);
  const [failed, setFailed] = useState<ApplyResult['failed']>([]);
  const started = useRef(-1);

  const dataFailed = (todos.isError && !todos.data) || (talks.isError && !talks.data) || hr.failed;
  const todoData = todos.data;
  const talkData = talks.data;
  const hrData = hr.data;
  const queue = ai?.queue;
  const me = hasOwner ? user.kuerzel : '';

  useEffect(() => {
    // Genau eine Anfrage je Versuch: spätere Datenstände oder Änderungen der Schlange lösen keine neue aus.
    if (started.current === attempt) return;
    if (!queue || !todoData || !talkData || hrData === undefined) return;
    started.current = attempt;
    propose(queue, { todos: todoData, talks: talkData, hr: hrData, team, me }, getToken).then(
      (proposal) => setState(proposal ? { status: 'ready', proposal } : { status: 'nothing' }),
      (e: unknown) =>
        setState({
          status: 'error',
          message: e instanceof AiError ? e.message : 'Verarbeiten fehlgeschlagen.',
        }),
    );
  }, [attempt, queue, todoData, talkData, hrData, team, me, getToken]);

  const retry = (): void => {
    if (dataFailed) {
      void todos.refetch();
      void talks.refetch();
      hr.retry();
      return;
    }
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  const invalidate = async (): Promise<void> => {
    await Promise.all(
      [TODOS_KEY, TALKS_KEY, HR_QUERY_KEY].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
  };

  const items = state.status === 'ready' ? state.proposal.items : [];
  const chosen = items.filter((i) => i.ok).length;

  const toggle = (id: string, ok: boolean): void => {
    setState((s) =>
      s.status === 'ready'
        ? {
            ...s,
            proposal: {
              ...s.proposal,
              items: s.proposal.items.map((i) => (i.id === id ? { ...i, ok } : i)),
            },
          }
        : s,
    );
  };

  const apply = async (): Promise<void> => {
    if (!ai || applying) return;
    setApplying(true);
    const result = await applyItems(sheets, items, {
      today: new Date(),
      by: user.name,
      von: user.name.trim().split(/\s+/)[0] ?? '',
    });
    const before = ai.queue;
    const removed = without(before, removeHandled(before, items, result.done));
    ai.update((q) => removeHandled(q, items, result.done));

    const n = result.done.size;
    if (result.reverts.length) {
      const run = revertAll(result.reverts);
      push({
        label: n === 1 ? '1 Änderung gespeichert' : `${n} Änderungen gespeichert`,
        undoneLabel: 'Änderungen zurückgenommen',
        run: async () => {
          try {
            await run();
            ai.update((q) => merge(q, removed));
          } finally {
            await invalidate();
          }
        },
      });
    }
    void invalidate();

    if (!result.failed.length) {
      onClose();
      return;
    }
    // Gespeicherte Einträge verschwinden aus der Vorschau, die fehlgeschlagenen bleiben mit Meldung.
    setFailed(result.failed);
    setState((s) =>
      s.status === 'ready'
        ? {
            ...s,
            proposal: {
              ...s.proposal,
              items: s.proposal.items.filter((i) => !result.done.has(i.id)),
            },
          }
        : s,
    );
    setApplying(false);
  };

  const discard = (): void => {
    ai?.update(() => emptyQueue());
    onClose();
  };

  return (
    <Sheet open onOpenChange={(open) => !open && !applying && onClose()}>
      <SheetContent className="max-h-[92dvh]">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          <SheetHeader>
            <SheetTitle>Vorschlag von Claude</SheetTitle>
            <SheetDescription>
              Prüfe jede Änderung. Geschrieben wird erst mit „Übernehmen“.
            </SheetDescription>
          </SheetHeader>

          {dataFailed || state.status === 'error' ? (
            <ErrorBanner
              action={
                <Button type="button" variant="outline" onClick={retry}>
                  Nochmal versuchen
                </Button>
              }
            >
              {state.status === 'error' ? state.message : LOAD_FAILED}
            </ErrorBanner>
          ) : state.status === 'loading' ? (
            <div role="status" className="flex flex-col gap-3">
              <p className="text-muted text-sm">Claude liest die Notizen …</p>
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : state.status === 'nothing' ? (
            <p>Die vorgemerkten Notizen passen zu keinem Eintrag mehr.</p>
          ) : (
            <>
              {failed.length > 0 && (
                <ErrorBanner>
                  Nicht gespeichert:{' '}
                  {failed
                    .map((f) => `${state.proposal.titles[f.id] ?? f.label}: ${f.message}`)
                    .join(' ')}
                </ErrorBanner>
              )}
              {items.length > 0 ? (
                <PreviewList
                  items={items}
                  titles={state.proposal.titles}
                  disabled={applying}
                  onToggle={toggle}
                />
              ) : (
                <p>Keine Änderungen vorgeschlagen.</p>
              )}
              {state.proposal.open > 0 && (
                <p className="text-muted text-sm">
                  Zu manchen Notizen kam kein Vorschlag. Sie bleiben vorgemerkt.
                </p>
              )}
            </>
          )}

          {state.status !== 'loading' && (
            <div>
              <Button type="button" variant="ghost" disabled={applying} onClick={discard}>
                Vorgemerkte Notizen verwerfen
              </Button>
            </div>
          )}
          {!online && <p className="text-muted text-sm">{OFFLINE_HINT}</p>}
        </div>
        <SheetFooter>
          {items.length > 0 && (
            <Button
              type="button"
              disabled={!chosen || applying || !online}
              onClick={() => void apply()}
            >
              {applying ? 'Speichert …' : `Übernehmen (${chosen})`}
            </Button>
          )}
          <Button type="button" variant="outline" disabled={applying} onClick={onClose}>
            {items.length > 0 ? 'Abbrechen' : 'Schließen'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
