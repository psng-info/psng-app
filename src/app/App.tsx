import { useMemo } from 'react';
import { useHrData } from '@/data/repos/hr';
import { buildPeople, hrConflict } from '@/domain/hr';
import type { ConflictFn } from '@/domain/todos';
import { AccessGate } from '@/features/access/AccessGate';
import { useHasRole } from '@/features/access/CurrentUser';
import { BpsaView } from '@/features/bpsa';
import { MeineView } from '@/features/meine';
import { HrView } from '@/features/hr';
import { TalksView } from '@/features/talks';
import { TodosView } from '@/features/todos';
import { MobileHeader, TabBar } from './MobileNav';
import { useHashRoute, type Route } from './router';
import { Sidebar } from './Sidebar';

export function App() {
  return (
    <AccessGate>
      <Shell />
    </AccessGate>
  );
}

function Shell() {
  const isHr = useHasRole('hr');
  const isBpsa = useHasRole('bpsa');
  // Ohne Rolle bpsa gibt es #/bpsa nicht: wie jede unbekannte Route führt es zur Startseite „Meine“.
  const hashRoute = useHashRoute();
  const route: Route = hashRoute.view === 'bpsa' && !isBpsa ? { view: 'meine' } : hashRoute;

  return (
    <div className="min-h-dvh pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-58">
      <button
        type="button"
        onClick={() => document.getElementById('inhalt')?.focus()}
        className="bg-surface text-fg sr-only z-50 rounded-lg px-4 py-3 font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Zum Inhalt springen
      </button>
      <Sidebar active={route.view} isHr={isHr} isBpsa={isBpsa} />
      <MobileHeader />
      <TabBar active={route.view} isHr={isHr} isBpsa={isBpsa} />

      <main
        id="inhalt"
        tabIndex={-1}
        className="mx-auto max-w-[1280px] px-4 py-6 outline-none lg:px-8 lg:py-8"
      >
        {route.view === 'meine' && <MeineView />}
        {route.view === 'talks' && <TalksView param={route.param} />}
        {route.view === 'todos' &&
          (isHr ? <TodosWithHr param={route.param} /> : <TodosView param={route.param} />)}
        {route.view === 'kandidaten' && (isHr ? <HrView /> : <NoHrAccess />)}
        {route.view === 'bpsa' && <BpsaView />}
      </main>
    </div>
  );
}

/**
 * To-dos mit HR-Widerspruch. Nur für die Rolle hr gemountet: nur sie darf das HR-Sheet lesen,
 * für alle anderen werden nie HR-Daten geladen. Solange sie fehlen, läuft die Ansicht ohne Prüfung.
 */
function TodosWithHr({ param }: { param: string | undefined }) {
  const hr = useHrData();
  const conflict = useMemo<ConflictFn | undefined>(() => {
    if (!hr.data) return undefined;
    const people = buildPeople(hr.data, new Date());
    return (todo) => {
      const hit = hrConflict([todo.title, todo.nextStep].join(' '), people);
      if (!hit) return null;
      return {
        label: `HR: ${hit.first} ${hit.status.toLowerCase()}`,
        reason: hit.grund
          ? `${hit.first} steht im HR-Sheet als „${hit.status}“ (${hit.grund}).`
          : `${hit.first} steht im HR-Sheet als „${hit.status}“.`,
      };
    };
  }, [hr.data]);
  return <TodosView {...(conflict ? { conflict } : {})} param={param} />;
}

function NoHrAccess() {
  return (
    <section aria-labelledby="nohr-title">
      <h2 id="nohr-title" className="font-display text-2xl font-semibold">
        Kandidat:innen
      </h2>
      <p className="text-muted mt-2">Dieser Bereich ist nur für die Rolle HR sichtbar.</p>
    </section>
  );
}
