import { useMemo, useState } from 'react';
import { koordinationHolders } from '@/domain/people';
import { linkTargets, mineCount, mineTodos, type LinkTarget, type Todo } from '@/domain/todos';
import { useCurrentUser, useHasRole, useTeam } from '@/features/access/CurrentUser';
import { memberMatcher } from '@/features/access/team';
import { useBpsaTodos } from '@/features/bpsa/useBpsaTodos';
import { TodoCard } from '@/features/todos/TodoCard';
import { useTodos } from '@/features/todos/useTodos';
import { EmptyState, ErrorBanner, PageHeader, Section, SelectField, Skeleton } from '@/ui/blocks';

/**
 * Meine To-dos (Startseite): nur lesen. Abhaken geht im To-do-Tab (`#/todos/<ID>`).
 * „Ansicht als“ (nur echte Rolle admin) ändert nur die Auswahl dieser Ansicht, nie Rechte oder Abfragen:
 * BPSA wird nur geladen und gezeigt, wenn die echte Anmeldung UND die betrachtete Person Rolle bpsa haben.
 */
export function MeineView() {
  const user = useCurrentUser();
  const team = useTeam();
  const isAdmin = useHasRole('admin');
  const psng = useTodos();
  const bpsa = useBpsaTodos();
  const isMember = useMemo(() => memberMatcher(team), [team]);
  const holders = useMemo(() => koordinationHolders(team), [team]);

  const [viewAs, setViewAs] = useState<string | null>(null);
  const [parked, setParked] = useState(false);

  const people = useMemo(() => {
    const list = [...team];
    if (!list.some((p) => p.name === user.name)) list.unshift(user);
    return list;
  }, [team, user]);
  // „Ansicht als“ gilt nur für Admins, sonst immer die eigene Person.
  const person = (isAdmin && viewAs ? people.find((p) => p.name === viewAs) : undefined) ?? user;
  const viewingOther = person.name !== user.name;
  const includeBpsa = bpsa.enabled && person.roles.has('bpsa');

  const all = useMemo(() => [...psng.todos, ...bpsa.todos], [psng.todos, bpsa.todos]);
  const groups = useMemo(
    () =>
      mineTodos(all, psng.today, {
        person,
        koordinationHolders: holders,
        includeBpsa,
        includeParked: parked,
      }),
    [all, psng.today, person, holders, includeBpsa, parked],
  );
  // Verknüpfungen erst, wenn auch die PSNG-To-dos da sind (sonst wäre jede T-ID „nicht gefunden“).
  const links = useMemo(
    () => (psng.data ? linkTargets(all) : new Map<string, LinkTarget[]>()),
    [psng.data, all],
  );

  const reload = (): void => {
    void psng.refetch();
    if (bpsa.enabled) void bpsa.refetch();
  };

  const card = (t: Todo) => (
    <TodoCard
      todo={t}
      today={psng.today}
      group="Person"
      pending={false}
      isMember={isMember}
      readOnly
      showSource={includeBpsa}
      linked={links.get(t.id.toUpperCase()) ?? []}
    />
  );

  return (
    <section aria-labelledby="meine-title" className="space-y-8">
      <PageHeader
        id="meine-title"
        title="Meine To-dos"
        updatedAt={psng.dataUpdatedAt}
        fetching={psng.isFetching || bpsa.isFetching}
        failed={psng.isError}
        onReload={reload}
      />

      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={parked}
            onChange={(e) => setParked(e.target.checked)}
            className="accent-accent size-5"
          />
          auch geparkt
        </label>
        {isAdmin && (
          <SelectField
            label="Ansicht als"
            value={person.name}
            onChange={(v) => setViewAs(v)}
            options={people.map((p) => ({ value: p.name, label: p.name }))}
            className="w-full sm:w-64"
          />
        )}
      </div>
      {viewingOther && (
        <p role="note" className="text-muted -mt-4 text-sm">
          Du siehst die To-dos von {person.name}. Das gilt nur für diese Ansicht.
        </p>
      )}

      {bpsa.enabled && includeBpsa && bpsa.isError && (
        <ErrorBanner>
          BPSA-Sheet nicht erreichbar. BPSA-To-dos fehlen oder stammen vom letzten gespeicherten
          Stand.
        </ErrorBanner>
      )}

      {psng.isPending ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-3">
          <span className="sr-only">To-dos werden geladen</span>
          <Skeleton className="h-24" />
          <Skeleton className="h-40" />
        </div>
      ) : psng.isError && !psng.data ? (
        <ErrorBanner
          action={
            <button
              type="button"
              onClick={() => void psng.refetch()}
              className="min-h-11 px-3 font-medium underline"
            >
              Erneut versuchen
            </button>
          }
        >
          To-do-Sheet nicht erreichbar. Bitte prüfen, ob du in Google Drive Zugriff auf das Sheet
          hast.
        </ErrorBanner>
      ) : groups.length === 0 ? (
        <EmptyState>
          {viewingOther ? `Für ${person.name} ist nichts offen. ` : 'Für dich ist nichts offen. '}
          Mit „auch geparkt“ siehst du zusätzlich geparkte To-dos.
        </EmptyState>
      ) : (
        groups.map((g) => (
          <Section key={g.group} title={g.group} count={`(${mineCount(g)})`}>
            <ul className="grid items-start gap-3 md:grid-cols-2">
              {g.items.map(({ todo, children }) => (
                <li key={`${todo.source}-${todo.id || todo.row}`}>
                  {card(todo)}
                  {todo.source === 'psng' && (
                    <a
                      href={`#/todos/${encodeURIComponent(todo.id)}`}
                      aria-label={`In To-dos öffnen und abhaken: ${todo.id}`}
                      className="text-accent mt-1 inline-flex min-h-11 items-center px-1 text-sm font-medium underline-offset-2 hover:underline"
                    >
                      In To-dos öffnen und abhaken
                    </a>
                  )}
                  {children.length > 0 && (
                    <ul
                      aria-label={`Verknüpfte BPSA-To-dos zu ${todo.id}`}
                      className="border-accent/40 mt-2 ml-4 space-y-2 border-l-4 pl-3"
                    >
                      {children.map((c) => (
                        <li key={`${c.source}-${c.id || c.row}`}>{card(c)}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        ))
      )}
    </section>
  );
}
