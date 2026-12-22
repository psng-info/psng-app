import { X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMoodEnabled } from '@/app/settings';
import { useUndo } from '@/app/undo';
import { useCurrentUser, useTeam } from '@/features/access/CurrentUser';
import { memberMatcher } from '@/features/access/team';
import {
  useLogStep,
  usePendingTalkWrites,
  useTalksData,
  useUpdateLecture,
} from '@/data/repos/talks';
import { useOnline } from '@/data/online';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { navigate, parseHash } from '@/app/router';
import { parseDate, startOfDay } from '@/domain/dates';
import {
  TALK_TILES,
  actionItems,
  buildTalksModel,
  speakerPool,
  stats,
  resolveTalk,
  talkKey,
} from '@/domain/talks/model';
import { talksMood } from '@/domain/talks/mood';
import { cell } from '@/domain/talks/steps';
import type { Flag, StepState, Talk } from '@/domain/talks/types';
import {
  EmptyState,
  ErrorBanner,
  MoodPanel,
  PageHeader,
  Section,
  Skeleton,
  type StatEntry,
} from '@/ui/blocks';
import { flashElement } from '@/ui/lib/flash';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { Button } from '@/ui/shadcn/button';
import { Sheet, SheetContent } from '@/ui/shadcn/sheet';
import { TalkActionsContext, type TalkActions } from './actions';
import { ActionList } from './ActionList';
import { FactsSheet, type SaveFacts } from './FactsSheet';
import { expectedCells } from './format';
import { StepSheet, type StepEdit } from './StepSheet';
import { NO_FILTERS, type TalkFilters } from './filters';
import { NextTalk } from './NextTalk';
import { Numbers } from './Numbers';
import { SpeakerPool } from './SpeakerPool';
import { TalkDetail } from './TalkDetail';
import { TalkList } from './TalkList';
import { useTalkUndo } from './useTalkUndo';

/** Kurze Beschriftung je Schnellfilter, so wie sie in der Zahlenzeile steht. Der volle Text steht als Tooltip. */
const STAT_LABEL: Record<string, string> = {
  up: 'anstehend',
  late: 'überfällig',
  soon: 'fällig in 7 Tagen',
  own: 'ohne Owner',
  dq: 'Daten prüfen',
  rec: 'Aufnahme ausstehend',
  held: 'gehalten',
};

function Loading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Talks werden geladen</span>
      <Skeleton className="h-32" />
      <Skeleton className="h-10 w-2/3" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    </div>
  );
}

/** Fehlertext ohne Zellinhalte. SheetsError-Texte sind für Menschen gedacht. */
function writeError(err: unknown): string {
  return `Speichern fehlgeschlagen. ${
    err instanceof SheetsError ? err.message : 'Bitte neu laden und nochmal versuchen.'
  }`;
}

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Ansicht Talks. `param` ist der Talk-Schlüssel aus `#/talks/<key>` und öffnet das Detail:
 * ab 1024 px in der rechten Spalte, darunter als Bottom-Sheet.
 * `today` nur für Tests setzen, dann stabil halten.
 */
export function TalksView({
  param,
  today: todayProp,
}: {
  param?: string | undefined;
  today?: Date;
}) {
  const query = useTalksData();
  const online = useOnline();
  const isDesktop = useIsDesktop();
  const team = useTeam();
  const defaultToday = useMemo(() => startOfDay(new Date()), []);
  const today = todayProp ?? defaultToday;

  const { data } = query;
  const model = useMemo(() => (data ? buildTalksModel(data, today) : null), [data, today]);
  const actions = useMemo(() => (model ? actionItems(model, today) : []), [model, today]);
  const numbers = useMemo(() => (model ? stats(model) : null), [model]);
  const pool = useMemo(() => (model ? speakerPool(model) : null), [model]);
  const [moodEnabled] = useMoodEnabled();
  const mood = useMemo(() => (model ? talksMood(model, today) : null), [model, today]);
  const ctx = useMemo(() => ({ today, isMember: memberMatcher(team) }), [today, team]);

  const [filters, setFilters] = useState<TalkFilters>(NO_FILTERS);

  // Schreiben: Sheets für Schritt und Eckdaten, Meldungen, laufende Speicherungen
  const user = useCurrentUser();
  const [stepTarget, setStepTarget] = useState<{ talk: string; step: string } | null>(null);
  const [factsTarget, setFactsTarget] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const { notify } = useUndo();
  const talkUndo = useTalkUndo();
  const log = useLogStep({
    onError: (e) => setProblem(writeError(e)),
    onSuccess: (written, v) => talkUndo.stepLogged(v.talk, v.step, v, written),
  });
  const lecture = useUpdateLecture({
    onError: (e) => setProblem(writeError(e)),
    onSuccess: (change, v) => {
      if (change.cells.length === 0) {
        notify('Keine Änderung an den Eckdaten.');
        return;
      }
      talkUndo.lectureChanged(v.key, change, () => {
        // Datum zurück = alter Schlüssel: ist gerade der neue offen, das Detail mitnehmen
        if (change.newKey !== change.key && parseHash(window.location.hash).param === change.newKey)
          navigate('talks', change.key);
      });
    },
  });
  const pending = usePendingTalkWrites();

  const selected = useMemo(
    () => (param && model ? resolveTalk(model.talks, param) : undefined),
    [param, model],
  );
  const detailOpen = !!param;
  const detailRef = useRef<HTMLElement>(null);
  /** Zuletzt hier angeklickter Talk: dafür springt die Seite nicht zur Zeile. */
  const clickedKey = useRef<string | undefined>(undefined);
  const open = useCallback(
    (key: string): void => {
      // Schon offen: Detailkarte kurz hervorheben statt neu zu navigieren.
      if (key === param && isDesktop) flashElement(detailRef.current);
      else {
        clickedKey.current = key;
        navigate('talks', key);
      }
    },
    [param, isDesktop],
  );
  const close = useCallback(() => navigate('talks'), []);

  // Esc schließt die Detailspalte, solange kein Sheet offen ist und nicht getippt wird.
  useEffect(() => {
    if (!detailOpen || !isDesktop) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const t = e.target;
      if (t instanceof HTMLElement && /^(input|textarea|select)$/i.test(t.tagName)) return;
      if (document.querySelector('[role="dialog"]')) return;
      close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailOpen, isDesktop, close]);

  // Link mit Schlüssel: die Zeile ins Bild holen, ohne den Fokus zu stehlen. Nach einem Klick bleibt die Seite stehen,
  // außer die Detailspalte ist nicht zu sehen (z. B. unten bei den Zahlen).
  const selectedKey = selected?.key;
  useEffect(() => {
    if (!selectedKey) return;
    const clicked = clickedKey.current === selectedKey;
    clickedKey.current = undefined;
    if (clicked) {
      const box = detailRef.current?.getBoundingClientRect();
      if (box && (box.top > window.innerHeight - 200 || box.bottom < 200)) {
        detailRef.current?.scrollIntoView?.({
          block: 'start',
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      }
      return;
    }
    document.querySelector(`[data-talk-key="${CSS.escape(selectedKey)}"]`)?.scrollIntoView?.({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [selectedKey]);

  const { mutate: logMutate } = log;
  const { mutate: lectureMutate } = lecture;
  const talkActions = useMemo<TalkActions>(
    () => ({
      editStep: (talk: Talk, step: StepState) =>
        setStepTarget({ talk: talk.key, step: step.def.key }),
      markDone: (talk: Talk, step: StepState) => {
        setProblem('');
        logMutate({
          talk: talk.key,
          step: step.def.key,
          status: 'erledigt',
          owner: '',
          note: '',
          by: user.name,
        });
      },
      editFacts: (talk: Talk) => setFactsTarget(talk.key),
      applyFix: (talk: Talk, fix: NonNullable<Flag['fix']>) => {
        setProblem('');
        lectureMutate({ key: talk.key, set: fix.set, expected: expectedCells(talk, fix.set) });
      },
      pendingSteps: pending.steps,
      pendingTalks: pending.lectures,
      offline: !online,
    }),
    [logMutate, lectureMutate, user.name, pending.steps, pending.lectures, online],
  );
  const stepSheet = useMemo(() => {
    const talk = model?.talks.find((t) => t.key === stepTarget?.talk);
    const step = talk?.steps.find((s) => s.def.key === stepTarget?.step);
    return talk && step ? { talk, step } : null;
  }, [model, stepTarget]);
  const factsTalk = useMemo(
    () => model?.talks.find((t) => t.key === factsTarget) ?? null,
    [model, factsTarget],
  );
  const saveStep = useCallback(
    (talk: Talk, step: StepState, edit: StepEdit): void => {
      setProblem('');
      logMutate({ talk: talk.key, step: step.def.key, by: user.name, ...edit });
      setStepTarget(null);
    },
    [logMutate, user.name],
  );
  const saveFacts: SaveFacts = (talk, set, expected) => {
    setProblem('');
    lectureMutate({ key: talk.key, set, expected });
    setFactsTarget(null);
    // Neues Datum = neuer Schlüssel: das Detail unter dem neuen Schlüssel offen halten
    if ('Datum' in set)
      open(
        talk.key === talk.legacyKey
          ? talkKey(parseDate(set.Datum), cell(talk.raw, 'Speaker'))
          : talk.key,
      );
  };

  const toggleTile = (k: string): void =>
    setFilters((f) => ({ ...f, tile: f.tile === k ? '' : k }));
  const statEntries: StatEntry[] = model
    ? TALK_TILES.map((tile) => ({
        key: tile.k,
        label: STAT_LABEL[tile.k] ?? tile.label,
        title: tile.label,
        count: model.talks.filter(tile.test).length,
        level: tile.level,
      }))
    : [];

  const errorText =
    query.error instanceof SheetsError
      ? query.error.message
      : 'Die Talks konnten nicht geladen werden.';

  const detail = selected ? (
    <TalkDetail key={selected.key} talk={selected} ctx={ctx} inSheet={!isDesktop} onClose={close} />
  ) : (
    <div className="flex flex-col gap-3">
      <p className="font-display text-[17px] leading-6 font-semibold">
        {query.isPending ? 'Lädt …' : 'Talk nicht gefunden'}
      </p>
      <p className="text-muted text-[15px]">
        Diesen Talk gibt es in den geladenen Daten nicht. Vielleicht wurde Datum oder Speaker im
        Sheet geändert.
      </p>
      <Button variant="outline" onClick={close} className="self-start">
        Schließen
      </Button>
    </div>
  );

  return (
    <TalkActionsContext.Provider value={talkActions}>
      <section aria-labelledby="talks-title" className="flex flex-col gap-6">
        <div>
          <PageHeader
            id="talks-title"
            title="Talks"
            updatedAt={query.dataUpdatedAt}
            fetching={query.isFetching}
            failed={query.isError}
            onReload={() => void query.refetch()}
          />
          {mood && moodEnabled && <MoodPanel mood={mood} tour="talks-mood" />}
        </div>

        {problem && (
          <ErrorBanner
            action={
              <button
                type="button"
                onClick={() => setProblem('')}
                aria-label="Meldung schließen"
                className="-m-2 inline-flex size-11 items-center justify-center"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            }
          >
            {problem}
          </ErrorBanner>
        )}

        {query.isError && (
          <ErrorBanner
            action={
              <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                Erneut versuchen
              </Button>
            }
          >
            {errorText}
          </ErrorBanner>
        )}

        {query.isPending && <Loading />}

        {model && numbers && pool && (
          <>
            <NextTalk talk={model.next} today={today} onOpen={open} />

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
              <div className="flex min-w-0 flex-col gap-6">
                <Section
                  title="Handlungsbedarf"
                  tour="talks-actions"
                  count={actions.length ? String(actions.length) : undefined}
                >
                  <ActionList items={actions} onOpen={open} />
                </Section>

                {model.talks.length === 0 ? (
                  <Section title="Talks">
                    <EmptyState>Im Tab Lectures steht noch kein Talk.</EmptyState>
                  </Section>
                ) : (
                  <TalkList
                    talks={model.talks}
                    filters={filters}
                    onFilters={setFilters}
                    stats={statEntries}
                    onToggleTile={toggleTile}
                    selectedKey={param}
                    today={today}
                    onOpen={open}
                  />
                )}
              </div>

              {isDesktop && (
                <aside
                  ref={detailRef}
                  aria-label="Detail"
                  className="border-line bg-surface sticky top-6 max-h-[calc(100dvh-3rem)] scroll-mt-6 overflow-y-auto rounded-lg border p-5"
                >
                  {detailOpen ? (
                    detail
                  ) : (
                    <div className="text-muted flex flex-col gap-2 py-6 text-[15px]">
                      <p className="font-display text-fg text-[17px] leading-6 font-semibold">
                        Talk auswählen
                      </p>
                      <p>
                        Ein Klick auf eine Zeile zeigt hier den Ablauf mit Schritten, Owner und
                        Fälligkeit, die Eckdaten, den Speaker und die Nachbereitung.
                      </p>
                    </div>
                  )}
                </aside>
              )}
            </div>

            <Section title="Zahlen" hint="Gehaltene Talks" tour="talks-numbers">
              <Numbers stats={numbers} today={today} onOpen={open} />
            </Section>

            <SpeakerPool pool={pool} today={today} onOpen={open} />
          </>
        )}

        {!isDesktop && (
          <Sheet open={detailOpen && !query.isPending} onOpenChange={(o) => !o && close()}>
            <SheetContent
              side="bottom"
              aria-describedby={undefined}
              className="glass mx-auto w-full max-w-xl"
            >
              {detailOpen && detail}
            </SheetContent>
          </Sheet>
        )}

        <StepSheet
          target={stepSheet}
          team={team.map((m) => m.name)}
          onClose={() => setStepTarget(null)}
          onSave={saveStep}
        />
        <FactsSheet talk={factsTalk} onClose={() => setFactsTarget(null)} onSave={saveFacts} />
      </section>
    </TalkActionsContext.Provider>
  );
}
