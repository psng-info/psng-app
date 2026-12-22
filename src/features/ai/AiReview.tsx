import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useUndo } from '@/app/undo';
import { useAuth } from '@/auth/useAuth';
import { useSheets } from '@/data/AdapterContext';
import { AiError } from '@/data/ai';
import { OFFLINE_HINT, useOnline } from '@/data/online';
import { applyItems, revertAll, type ApplyResult } from '@/data/repos/aiApply';
import { HR_QUERY_KEY, useHrData } from '@/data/repos/hr';
import { TALKS_KEY, useTalksData } from '@/data/repos/talks';
import { TODOS_KEY, useHasOwnerColumn, useTodosData } from '@/data/repos/todos';
import { removeSent, restoreRemoved } from '@/domain/ai/apply';
import type { AiPlan } from '@/domain/ai/plan';
import type { PreviewItem } from '@/domain/ai/preview';
import { emptyQueue, queueCount, sameQueue, type Queue } from '@/domain/ai/queue';
import { useCurrentUser, useHasRole, useTeam } from '@/features/access/CurrentUser';
import { ErrorBanner, Skeleton } from '@/ui/blocks';
import { controlClass } from '@/ui/blocks/fields';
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
  /** `sent` = die Notizen, aus denen der Vorschlag entstand. */
  | { status: 'ready'; proposal: Proposal; sent: Queue };

type HrPart = { data: PlanSources['hr'] | undefined; failed: boolean; retry: () => void };

const LOAD_FAILED = 'Die Daten konnten nicht geladen werden.';

/** Stand der Verarbeitung für die Leiste. */
export type AiStatus = State['status'];

interface ReviewProps {
  /** Fenster sichtbar? Zu heißt nur versteckt: Die Anfrage läuft weiter, der Vorschlag bleibt. */
  open: boolean;
  wantReply: boolean;
  /** Fenster schließen, Vorschlag behalten. */
  onHide: () => void;
  /** Fertig: übernommen, verworfen oder es gibt nichts zu zeigen. */
  onFinish: () => void;
  onStatus: (status: AiStatus) => void;
}

/** HR-Daten werden nur für die Rolle hr geladen. */
export function AiReview(props: ReviewProps) {
  return useHasRole('hr') ? (
    <WithHr {...props} />
  ) : (
    <Review {...props} hr={{ data: null, failed: false, retry: () => {} }} />
  );
}

function WithHr(props: ReviewProps) {
  const hr = useHrData();
  return (
    <Review
      {...props}
      hr={{ data: hr.data, failed: hr.isError && !hr.data, retry: () => void hr.refetch() }}
    />
  );
}

function Review({ open, wantReply, onHide, onFinish, onStatus, hr }: ReviewProps & { hr: HrPart }) {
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
  const refineId = useId();

  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [applying, setApplying] = useState(false);
  const [failed, setFailed] = useState<ApplyResult['failed']>([]);
  const [extra, setExtra] = useState<string[]>([]);
  const [previous, setPrevious] = useState<AiPlan | null>(null);
  const [prevItems, setPrevItems] = useState<PreviewItem[]>([]);
  const [refineText, setRefineText] = useState('');
  const [copied, setCopied] = useState(false);
  const started = useRef(-1);
  const copyTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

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
    propose(queue, { todos: todoData, talks: talkData, hr: hrData, team, me }, getToken, {
      wantReply,
      extra,
      previous,
      prevItems,
    }).then(
      (proposal) =>
        setState(proposal ? { status: 'ready', proposal, sent: queue } : { status: 'nothing' }),
      (e: unknown) =>
        setState({
          status: 'error',
          message: e instanceof AiError ? e.message : 'Verarbeiten fehlgeschlagen.',
        }),
    );
  }, [
    attempt,
    queue,
    todoData,
    talkData,
    hrData,
    team,
    me,
    getToken,
    wantReply,
    extra,
    previous,
    prevItems,
  ]);

  const status: AiStatus = dataFailed ? 'error' : state.status;
  useEffect(() => onStatus(status), [status, onStatus]);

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
    if (!ai || applying || state.status !== 'ready') return;
    const { sent } = state;
    setApplying(true);
    const result = await applyItems(sheets, items, {
      today: new Date(),
      by: user.name,
      von: user.name.trim().split(/\s+/)[0] ?? '',
    });
    const { removed } = removeSent(ai.queue, sent, items, result.done);
    ai.update((q) => removeSent(q, sent, items, result.done).queue);

    const n = result.done.size;
    if (result.reverts.length) {
      const run = revertAll(result.reverts);
      push({
        label: n === 1 ? '1 Änderung gespeichert' : `${n} Änderungen gespeichert`,
        undoneLabel: 'Änderungen zurückgenommen',
        run: async () => {
          try {
            await run();
            ai.update((q) => restoreRemoved(q, removed));
          } finally {
            await invalidate();
          }
        },
      });
    }
    void invalidate();

    if (!result.failed.length) {
      onFinish();
      return;
    }
    // Gespeicherte Einträge verschwinden aus der Vorschau, die fehlgeschlagenen bleiben mit Meldung.
    setFailed(result.failed);
    setState((s) =>
      s.status === 'ready'
        ? {
            ...s,
            sent: removeSent(sent, sent, items, result.done).queue,
            proposal: {
              ...s.proposal,
              items: s.proposal.items
                .filter((i) => !result.done.has(i.id))
                .map((i) => result.partial[i.id] ?? i),
            },
          }
        : s,
    );
    setApplying(false);
  };

  const discard = (): void => {
    ai?.update(() => emptyQueue());
    onFinish();
  };

  /** Seit der Anfrage wurden Notizen geändert, ergänzt oder entfernt. */
  const outdated = state.status === 'ready' && !!queue && !sameQueue(queue, state.sent);
  const rerun = (): void => {
    setPrevious(null);
    setPrevItems([]);
    setFailed([]);
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  // Ein Vorschlag ohne Inhalt bleibt nicht liegen, sonst stünde die Leiste ewig auf „fertig“.
  const empty =
    !dataFailed &&
    (state.status === 'nothing' ||
      (state.status === 'ready' && !items.length && !state.proposal.reply));
  const close = empty ? onFinish : onHide;

  return (
    <Sheet open={open} onOpenChange={(next) => !next && !applying && close()}>
      <SheetContent className="mx-auto max-h-[92dvh] w-full max-w-3xl">
        <div className="flex flex-col gap-4">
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
              <p className="text-muted text-sm">
                Claude liest die Notizen … Du kannst das Fenster schließen, Claude arbeitet weiter.
              </p>
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : state.status === 'nothing' ? (
            <p>Die vorgemerkten Notizen passen zu keinem Eintrag mehr.</p>
          ) : (
            <>
              {outdated && !applying && (
                <div className="bg-surface-2 flex flex-col gap-2 rounded-lg p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <p>
                    Du hast deine Notizen seitdem geändert. Dieser Vorschlag kennt die Änderungen
                    noch nicht. Sie bleiben vorgemerkt.
                  </p>
                  {queue && queueCount(queue) > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      className="shrink-0"
                      disabled={!online}
                      onClick={rerun}
                    >
                      Neu verarbeiten
                    </Button>
                  )}
                </div>
              )}
              {failed.length > 0 && (
                <ErrorBanner>
                  Nicht gespeichert:{' '}
                  {failed
                    .map((f) => `${state.proposal.titles[f.id] ?? f.label}: ${f.message}`)
                    .join(' ')}
                </ErrorBanner>
              )}
              {state.proposal.reply && (
                <section
                  aria-label="Antwort-Entwurf"
                  className="border-line flex flex-col gap-2 rounded-lg border p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">Antwort-Entwurf</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void navigator.clipboard?.writeText(state.proposal.reply)?.catch(() => {});
                        setCopied(true);
                        window.clearTimeout(copyTimer.current);
                        copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
                      }}
                    >
                      {copied ? 'Kopiert' : 'Kopieren'}
                    </Button>
                  </div>
                  <p className="bg-surface-2 rounded-lg p-3 text-sm whitespace-pre-wrap">
                    {state.proposal.reply}
                  </p>
                  <p className="text-muted text-sm">Wird nie automatisch gesendet.</p>
                </section>
              )}
              {items.length > 0 ? (
                <PreviewList
                  items={items}
                  titles={state.proposal.titles}
                  disabled={applying}
                  onToggle={toggle}
                />
              ) : (
                !state.proposal.reply && <p>Keine Änderungen vorgeschlagen.</p>
              )}
              {state.proposal.open > 0 && (
                <p className="text-muted text-sm">
                  Zu manchen Notizen kam kein Vorschlag. Sie bleiben vorgemerkt.
                </p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = refineText.trim();
                  if (!trimmed || applying) return;
                  setExtra((prev) => [...prev, trimmed]);
                  setPrevious(state.proposal.plan);
                  setPrevItems(state.proposal.items);
                  setRefineText('');
                  setFailed([]);
                  setState({ status: 'loading' });
                  setAttempt((n) => n + 1);
                }}
                className="flex flex-col gap-1.5"
              >
                <label htmlFor={refineId} className="text-muted text-sm font-medium">
                  Nachbessern
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id={refineId}
                    value={refineText}
                    onChange={(e) => setRefineText(e.target.value)}
                    disabled={applying}
                    className={controlClass}
                    placeholder="Änderungswunsch, z. B. Prio A"
                  />
                  <Button type="submit" variant="outline" disabled={!refineText.trim() || applying}>
                    Nachbessern
                  </Button>
                </div>
              </form>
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
          <Button type="button" variant="outline" disabled={applying} onClick={close}>
            Schließen
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
