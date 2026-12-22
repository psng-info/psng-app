import { Keyboard, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBpsaEnabled, useMoodEnabled } from '@/app/settings';
import { useUndo } from '@/app/undo';
import { navigateTodos, todosHash, type TodoScope } from '@/app/router';
import {
  useCompleteTodo,
  useCreateTodo,
  useHasOwnerColumn,
  usePendingTodoIds,
  useRestoreTodo,
  useSetOwner,
  useUpdateTodoNote,
} from '@/data/repos/todos';
import { OFFLINE_HINT, useOnline } from '@/data/online';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { koordinationHolders } from '@/domain/people';
import {
  EMPTY_FILTERS,
  areaOptions,
  buildList,
  goalPeriod,
  goalsOf,
  linkTargets,
  personOptions,
  pickCelebrationLine,
  scopeCounts,
  shouldCelebrate,
  tileCounts,
  tilesFor,
  todosMood,
  type ConflictFn,
  type LinkTarget,
  type PreviousState,
  type Todo,
  type TodoFilters,
} from '@/domain/todos';
import { useCurrentUser, useTeam } from '@/features/access/CurrentUser';
import { useBpsaTodos } from '@/features/bpsa/useBpsaTodos';
import { EmptyState, ErrorBanner, MoodPanel, PageHeader, SearchBox, Skeleton } from '@/ui/blocks';
import { flashElement } from '@/ui/lib/flash';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { Button } from '@/ui/shadcn/button';
import { Sheet, SheetContent } from '@/ui/shadcn/sheet';
import { isClosedDone, orgOf, ownerOptions } from './format';
import { Confetti } from './Confetti';
import { GoalsSection } from './GoalsSection';
import { NewTodoSheet } from './NewTodoSheet';
import { ShortcutsSheet } from './ShortcutsSheet';
import { TodoDetail } from './TodoDetail';
import { TodoList } from './TodoList';
import { FilterRow, ScopeSwitch } from './Toolbar';
import { useTodos } from './useTodos';
import { useTodoShortcuts } from './useTodoShortcuts';
import { useTodoUndo } from './useTodoUndo';

/** Fehlertext ohne Zellinhalte. SheetsError-Texte sind für Menschen gedacht. */
function errorText(err: unknown): string {
  return err instanceof SheetsError
    ? err.message
    : 'Speichern fehlgeschlagen. Bitte neu laden und nochmal versuchen.';
}

/** Was bei leerer Liste und aktivem Schnellfilter steht. */
const EMPTY_TILE: Record<string, string> = {
  late: 'Nichts überfällig.',
  week: 'Diese Woche ist nichts fällig.',
  wait: 'Nichts wartet.',
  noowner: 'Alles hat einen Owner.',
  a: 'Keine offene Prio A.',
  hr: 'Kein Widerspruch zum HR-Sheet.',
};

/**
 * To-dos: „Meine“ und „Alle“ in einer Ansicht. Zahlenzeile als Schnellfilter, Zeilenliste nach Fälligkeit,
 * rechts das Detail (ab 1024 px) oder als Bottom-Sheet. Die URL bestimmt Ansicht und geöffnetes To-do.
 * `conflict` kommt vom HR-Feature (Widerspruch zwischen To-do und Kandidat:in), nur für die Rolle hr.
 */
export function TodosView({
  conflict,
  scope = 'meine',
  param,
}: {
  conflict?: ConflictFn;
  scope?: TodoScope;
  /** ID des geöffneten To-dos. */
  param?: string;
}) {
  const psng = useTodos();
  const bpsa = useBpsaTodos();
  const [bpsaOn] = useBpsaEnabled();
  const online = useOnline();
  const isDesktop = useIsDesktop();
  const team = useTeam();
  const user = useCurrentUser();
  const hasOwnerColumn = useHasOwnerColumn();
  const { todos, today } = psng;
  const tiles = useMemo(() => tilesFor(conflict), [conflict]);
  const holders = useMemo(() => koordinationHolders(team), [team]);
  const [moodEnabled] = useMoodEnabled();
  const mood = useMemo(() => todosMood(todos, today, conflict), [todos, today, conflict]);

  const [filters, setFilters] = useState<TodoFilters>(EMPTY_FILTERS);
  const [parked, setParked] = useState(false);
  const [creating, setCreating] = useState(false);
  const [help, setHelp] = useState(false);
  /** Die Filter liegen hinter dem Knopf „Filter“, damit die Liste oben beginnt. */
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [problem, setProblem] = useState('');
  /** In dieser Sitzung abgehakt: ID → Stand davor. Diese Zeilen bleiben sichtbar, in „Erledigt“. */
  const [recent, setRecent] = useState<ReadonlyMap<string, PreviousState>>(new Map());
  const searchRef = useRef<HTMLInputElement>(null);

  const undo = useUndo();
  const titles = useMemo(() => new Map(todos.map((t) => [t.id, t.title])), [todos]);
  const todoUndo = useTodoUndo(team, titles);

  const onError = (e: Error): void => setProblem(errorText(e));
  const forgetRecent = (id: string): void =>
    setRecent((r) => {
      const next = new Map(r);
      next.delete(id);
      return next;
    });
  const complete = useCompleteTodo({
    onError,
    onSuccess: (prev, v) => {
      if (prev) todoUndo.completed(v.id, prev, () => forgetRecent(v.id));
    },
  });
  const restore = useRestoreTodo({
    onError,
    onSuccess: (before, v) => todoUndo.reopened(v.id, before, v.status),
  });
  const note = useUpdateTodoNote({
    onError,
    onSuccess: (change, v) => {
      if (change) todoUndo.noteAdded(v.id, change);
    },
  });
  const setOwner = useSetOwner({
    onError,
    onSuccess: (before, v) => todoUndo.ownerChanged(v.id, v.kuerzel, before),
  });
  const create = useCreateTodo({
    onError,
    onSuccess: (id, v) => {
      // Ist nach dem Rückgängig noch das Detail dieses To-dos offen, zurück zur Liste (sonst „nicht gefunden“).
      todoUndo.created(id, v['To-do'] ?? '', () => {
        if (window.location.hash.toUpperCase().endsWith(`/${id.toUpperCase()}`)) {
          navigateTodos(scope, undefined, true);
        }
      });
      navigateTodos(scope, id);
    },
  });
  const pending = usePendingTodoIds();

  const patch = (p: Partial<TodoFilters>): void => setFilters((f) => ({ ...f, ...p }));

  const all = useMemo(() => [...todos, ...bpsa.todos], [todos, bpsa.todos]);
  const keepIds = useMemo(() => new Set([...pending, ...recent.keys()]), [pending, recent]);
  const list = useMemo(
    () =>
      buildList(
        {
          scope,
          psng: todos,
          bpsa: bpsa.todos,
          person: user,
          people: team,
          koordinationHolders: holders,
          includeParked: parked,
          tiles,
          filters,
          keepIds,
        },
        today,
      ),
    [todos, bpsa.todos, user, team, holders, parked, tiles, scope, filters, keepIds, today],
  );
  const counts = useMemo(() => tileCounts(list.base, tiles), [list.base, tiles]);
  const scopeNumbers = useMemo(
    () =>
      scopeCounts(
        { psng: todos, bpsa: bpsa.todos, person: user, koordinationHolders: holders },
        today,
      ),
    [todos, bpsa.todos, user, holders, today],
  );

  // Feier, wenn „Meine“ in dieser Sitzung durch Abhaken von mindestens 1 auf 0 fällt.
  const [celebrated, setCelebration] = useState<string | null>(null);
  const prevMine = useRef<number | null>(null);
  const checkedOff = useRef(false);
  // Nur PSNG-To-dos zählen: BPSA-Zeilen (Rolle bpsa) lassen sich hier nicht abhaken und würden
  // die Feier sonst für immer verhindern.
  const minePsng = useMemo(
    () =>
      scopeCounts({ psng: todos, bpsa: [], person: user, koordinationHolders: holders }, today)
        .meine,
    [todos, user, holders, today],
  );
  const mineNow = psng.data ? minePsng : null;
  // Die Zeile gilt nur, solange „Meine“ leer ist (Rückgängig oder neues To-do beendet die Feier).
  const celebration = mineNow === 0 ? celebrated : null;
  useEffect(() => {
    if (mineNow === null) return;
    if (shouldCelebrate(prevMine.current, mineNow, checkedOff.current)) {
      setCelebration(pickCelebrationLine(Math.random()));
    }
    checkedOff.current = false;
    prevMine.current = mineNow;
  }, [mineNow]);

  const goals = useMemo(() => goalsOf(todos, today), [todos, today]);
  const period = useMemo(() => goalPeriod(todos, today), [todos, today]);
  const persons = useMemo(() => personOptions(todos, team, holders), [todos, team, holders]);
  const areas = useMemo(() => areaOptions(all), [all]);
  const links = useMemo(() => {
    if (!psng.data) return new Map<string, LinkTarget[]>();
    const targets = linkTargets(all);
    if (bpsaOn) return targets;
    // BPSA ausgeblendet: auch Verweise weglassen, die im PSNG-Sheet selbst stehen.
    return new Map([...targets].map(([id, ts]) => [id, ts.filter((l) => orgOf(l.id) !== 'bpsa')]));
  }, [bpsaOn, psng.data, all]);
  const newGoals = useMemo(
    () =>
      [...new Set(todos.map((t) => t.goal).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'de'),
      ),
    [todos],
  );
  const newAreas = useMemo(() => areaOptions(todos).map((a) => a.value), [todos]);

  const selected = useMemo(
    () => (param ? all.find((t) => t.id.toUpperCase() === param.toUpperCase()) : undefined),
    [param, all],
  );
  const detailOpen = !!param;
  const dirty =
    !!filters.q ||
    !!filters.tile ||
    !!filters.person ||
    !!filters.area ||
    !!filters.since ||
    (scope === 'alle' && filters.showDone);
  /** Aktive Filter hinter dem Knopf (ohne Suche), als Zahl am Knopf. */
  const activeFilters = [
    filters.tile,
    filters.area,
    filters.since,
    scope === 'alle' && filters.person,
    scope === 'alle' && filters.showDone,
    scope === 'meine' && parked,
  ].filter(Boolean).length;

  const detailRef = useRef<HTMLElement>(null);
  const openId = (id: string): void => {
    // Schon offen: Detailkarte kurz hervorheben statt neu zu navigieren.
    if (id.toUpperCase() === param?.toUpperCase() && isDesktop) flashElement(detailRef.current);
    else navigateTodos(scope, id);
  };
  const open = (t: Todo): void => openId(t.id);
  const close = (): void => navigateTodos(scope);

  // Link mit ID (`#/todos/T07`): die Zeile ins Bild holen, ohne den Fokus zu stehlen.
  useEffect(() => {
    if (!param || psng.isPending) return;
    const row = document.querySelector(`[data-todo-id="${CSS.escape(param)}"]`);
    row?.scrollIntoView?.({
      block: 'nearest',
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [param, psng.isPending]);

  /* ---------- Aktionen ---------- */

  /** Abhaken oder, bei erledigten To-dos, wieder öffnen. */
  const toggle = (t: Todo): void => {
    if (t.source !== 'psng') return;
    setProblem('');
    if (isClosedDone(t)) {
      const prev = recent.get(t.id) ?? { status: 'offen', doneOn: '' };
      restore.mutate({ id: t.id, ...prev });
      forgetRecent(t.id);
      return;
    }
    const prev: PreviousState = { status: t.status, doneOn: t.doneOn };
    setRecent((r) => new Map(r).set(t.id, prev));
    checkedOff.current = true;
    complete.mutate({ id: t.id });
  };

  const changeOwner = (t: Todo, kuerzel: string): void => {
    setProblem('');
    setOwner.mutate({ id: t.id, kuerzel });
  };

  const addNote = (t: Todo, text: string): void => {
    setProblem('');
    note.mutate({ id: t.id, text });
  };

  /* ---------- Tastatur ---------- */

  const rows = (): HTMLElement[] =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-todo-open]'));
  const idOf = (el: Element | null | undefined): string | undefined =>
    el?.closest('[data-todo-id]')?.getAttribute('data-todo-id') ?? undefined;

  useTodoShortcuts({
    onMove: (delta) => {
      const list = rows();
      if (list.length === 0) return;
      let i = list.findIndex((r) => r === document.activeElement);
      if (i < 0 && param) i = list.findIndex((r) => idOf(r) === param);
      const next =
        list[
          i < 0
            ? delta > 0
              ? 0
              : list.length - 1
            : Math.min(list.length - 1, Math.max(0, i + delta))
        ];
      if (!next) return;
      next.focus();
      next.scrollIntoView?.({ block: 'nearest' });
      const id = idOf(next);
      // Ist das Detail offen, folgt es der Auswahl.
      if (detailOpen && isDesktop && id && id !== param) navigateTodos(scope, id, true);
    },
    onComplete: () => {
      const focusedId = idOf(document.activeElement);
      const t = todos.find((x) => x.id === (focusedId ?? param));
      if (!t || !online) return;
      // Fokus auf die Nachbarzeile, sonst geht er mit der umziehenden Zeile verloren.
      const list = rows();
      const i = list.findIndex((r) => idOf(r) === t.id);
      const neighbor = list[i + 1] ?? list[i - 1];
      toggle(t);
      if (focusedId && neighbor) window.requestAnimationFrame(() => neighbor.focus());
    },
    onUndo: () => void undo.undoLast(),
    onNew: () => {
      if (online) setCreating(true);
    },
    onSearch: () => {
      searchRef.current?.focus();
      searchRef.current?.select();
    },
    onClose: () => {
      if (detailOpen) close();
    },
    onHelp: () => setHelp(true),
  });

  /* ---------- Darstellung ---------- */

  const detail = selected ? (
    <TodoDetail
      key={selected.id}
      todo={selected}
      today={today}
      linked={links.get(selected.id.toUpperCase()) ?? []}
      team={team}
      ownerColumn={hasOwnerColumn}
      online={online}
      offlineHint={OFFLINE_HINT}
      pending={pending.has(selected.id)}
      conflict={conflict && !selected.isDone ? conflict(selected) : null}
      inSheet={!isDesktop}
      onClose={close}
      onToggle={toggle}
      onSetOwner={changeOwner}
      onAddNote={addNote}
      onOpenLinked={openId}
    />
  ) : (
    <div className="flex flex-col gap-3">
      <p className="font-display text-[17px] leading-6 font-semibold">
        {psng.isPending ? 'Lädt …' : `${param} nicht gefunden`}
      </p>
      <p className="text-muted text-[15px]">
        Dieses To-do gibt es in den geladenen Daten nicht. Vielleicht wurde es gelöscht oder die ID
        stimmt nicht.
      </p>
      <Button variant="outline" onClick={close} className="self-start">
        Schließen
      </Button>
    </div>
  );

  const emptyText = filters.tile
    ? (EMPTY_TILE[filters.tile] ?? 'Keine Treffer.')
    : dirty
      ? 'Keine Treffer für diesen Filter.'
      : scope === 'meine'
        ? (celebration ?? 'Für dich ist nichts offen.')
        : todos.length
          ? 'Nichts offen.'
          : 'Im Sheet steht noch kein To-do.';

  const filterPanel = (
    <div id="todo-filter">
      <FilterRow
        scope={scope}
        filters={filters}
        patch={patch}
        persons={persons}
        areas={areas}
        parked={parked}
        onParked={setParked}
        dirty={dirty}
        onReset={() => setFilters(EMPTY_FILTERS)}
        tiles={tiles}
        tileCounts={counts}
        tile={filters.tile}
        onTile={(tile) => patch({ tile })}
      />
    </div>
  );

  return (
    <section aria-labelledby="todos-title" className="space-y-4">
      {celebration && scope === 'meine' && <Confetti key={celebration} />}
      <div>
        <PageHeader
          id="todos-title"
          title="To-dos"
          updatedAt={psng.dataUpdatedAt}
          fetching={psng.isFetching || bpsa.isFetching}
          failed={!!psng.error}
          onReload={() => {
            void psng.refetch();
            if (bpsa.enabled) void bpsa.refetch();
          }}
          actions={
            <Button
              data-tour="new-todo"
              onClick={() => setCreating(true)}
              disabled={!online}
              title={online ? 'Neues To-do (Taste n)' : OFFLINE_HINT}
            >
              <Plus aria-hidden="true" />
              Neues To-do
            </Button>
          }
        />
        {psng.data && moodEnabled && <MoodPanel mood={mood} tour="todos-mood" />}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ScopeSwitch
          scope={scope}
          counts={scopeNumbers}
          hrefs={{ meine: todosHash('meine', param), alle: todosHash('alle', param) }}
          onSelect={(s) => navigateTodos(s, param)}
        />
        <div className="flex min-w-0 basis-full items-center gap-2 sm:max-w-xs sm:flex-1 sm:basis-auto">
          <SearchBox
            value={filters.q}
            onChange={(q) => patch({ q })}
            inputRef={searchRef}
            placeholder={isDesktop ? 'Suchen (Taste /)' : 'Suchen'}
          />
          <Button
            type="button"
            variant="outline"
            aria-expanded={filtersOpen}
            aria-controls="todo-filter"
            onClick={() => setFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal aria-hidden="true" />
            Filter{' '}
            {activeFilters > 0 && (
              <span className="font-mono text-[13px] tabular-nums">
                {activeFilters} <span className="sr-only">aktiv</span>
              </span>
            )}
          </Button>
        </div>
        <button
          type="button"
          onClick={() => setHelp(true)}
          aria-label="Tastenkürzel anzeigen"
          title="Tastenkürzel (?)"
          className="text-muted hover:bg-surface-2 ml-auto hidden size-10 items-center justify-center rounded-lg lg:inline-flex"
        >
          <Keyboard className="size-5" aria-hidden="true" />
        </button>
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

      {psng.isPending ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">To-dos werden geladen</span>
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : psng.error && !psng.data ? (
        <ErrorBanner
          action={
            <Button variant="outline" onClick={() => void psng.refetch()}>
              Erneut versuchen
            </Button>
          }
        >
          {errorText(psng.error).replace('Speichern fehlgeschlagen.', 'Laden fehlgeschlagen.')}
        </ErrorBanner>
      ) : (
        <>
          {psng.error && (
            <ErrorBanner
              action={
                <Button variant="outline" onClick={() => void psng.refetch()}>
                  Erneut versuchen
                </Button>
              }
            >
              {errorText(psng.error).replace(
                'Speichern fehlgeschlagen.',
                'Aktualisieren fehlgeschlagen.',
              )}{' '}
              Angezeigt wird der zuletzt gespeicherte Stand.
            </ErrorBanner>
          )}
          {bpsa.enabled && bpsa.isError && (
            <p role="status" className="text-muted text-sm">
              BPSA-Sheet nicht erreichbar. BPSA-To-dos und Verknüpfungen fehlen oder stammen vom
              letzten gespeicherten Stand.
            </p>
          )}

          {filtersOpen && filterPanel}

          <div data-tour="goals">
            <GoalsSection
              goals={goals}
              todos={todos}
              period={period}
              today={today}
              onOpenTodo={open}
            />
          </div>

          <div className="grid items-start gap-6 pt-2 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
            <div className="min-w-0">
              {list.shown === 0 ? (
                <EmptyState
                  action={
                    scope === 'meine' && !dirty ? (
                      <Button variant="outline" onClick={() => navigateTodos('alle')}>
                        Alle To-dos ansehen
                      </Button>
                    ) : dirty ? (
                      <Button variant="outline" onClick={() => setFilters(EMPTY_FILTERS)}>
                        Filter zurücksetzen
                      </Button>
                    ) : undefined
                  }
                >
                  {emptyText}
                  {scope === 'meine' &&
                    !dirty &&
                    ' Geparkte To-dos blendest du unter „Filter“ ein.'}
                </EmptyState>
              ) : (
                <>
                  {celebration && scope === 'meine' && !dirty && (
                    <p role="status" className="text-muted mb-3 text-[15px]">
                      {celebration}
                    </p>
                  )}
                  <TodoList
                    groups={list.groups}
                    today={today}
                    selectedId={param}
                    pending={pending}
                    recent={new Set(recent.keys())}
                    online={online}
                    offlineHint={OFFLINE_HINT}
                    conflict={conflict}
                    team={team}
                    onOpen={open}
                    onToggle={toggle}
                  />
                </>
              )}
            </div>

            {isDesktop && (
              <aside
                ref={detailRef}
                aria-label="Detail"
                className="border-line bg-surface sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-lg border p-5"
              >
                {detailOpen ? (
                  detail
                ) : (
                  <div className="text-muted flex flex-col gap-2 py-6 text-[15px]">
                    <p className="font-display text-fg text-[17px] leading-6 font-semibold">
                      To-do auswählen
                    </p>
                    <p>Klick auf eine Zeile zeigt hier alle Angaben, die Notiz und den Owner.</p>
                    <p>
                      Mit <kbd className="font-mono text-[13px]">j</kbd> und{' '}
                      <kbd className="font-mono text-[13px]">k</kbd> wechselst du die Zeile, mit{' '}
                      <kbd className="font-mono text-[13px]">x</kbd> hakst du ab.{' '}
                      <button
                        type="button"
                        onClick={() => setHelp(true)}
                        className="text-accent underline underline-offset-2"
                      >
                        Alle Tastenkürzel
                      </button>
                    </p>
                  </div>
                )}
              </aside>
            )}
          </div>
        </>
      )}

      {!isDesktop && (
        <Sheet open={detailOpen} onOpenChange={(o) => !o && close()}>
          <SheetContent
            side="bottom"
            aria-describedby={undefined}
            className="glass mx-auto w-full max-w-xl"
          >
            {detailOpen && detail}
          </SheetContent>
        </Sheet>
      )}

      <NewTodoSheet
        open={creating}
        onClose={() => setCreating(false)}
        goals={newGoals}
        areas={newAreas}
        people={team.map((m) => m.name)}
        owners={hasOwnerColumn ? ownerOptions(team) : null}
        defaultOwner={user.kuerzel}
        onCreate={(fields) => {
          setProblem('');
          create.mutate(fields);
          setCreating(false);
        }}
      />
      <ShortcutsSheet open={help} onClose={() => setHelp(false)} />
    </section>
  );
}
