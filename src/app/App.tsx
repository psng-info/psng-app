import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useHrData } from '@/data/repos/hr';
import { buildPeople, hrConflict } from '@/domain/hr';
import type { ConflictFn } from '@/domain/todos';
import { AiBar } from '@/features/ai/AiBar';
import { AiProvider } from '@/features/ai/AiProvider';
import { AccessGate } from '@/features/access/AccessGate';
import { useHasRole } from '@/features/access/CurrentUser';
import { Welcome } from '@/features/access/Welcome';
import { StartView } from '@/features/start/StartView';
import { BpsaView } from '@/features/bpsa';
import { useShowBpsa } from '@/features/bpsa/useShowBpsa';
import { FeedbackBanner, FeedbackProvider } from '@/features/feedback';
import { HelpView, IntroBanner, IntroProvider } from '@/features/help';
import { HrView } from '@/features/hr';
import { SettingsView } from '@/features/settings';
import { TalksView } from '@/features/talks';
import { TimelineView } from '@/features/timeline';
import { TodosView } from '@/features/todos';
import { MobileHeader, TabBar } from './MobileNav';
import { isLegacyMeine, useHashRoute, type Route, type TodoScope } from './router';
import { FxLayer } from './FxLayer';
import { Sidebar } from './Sidebar';
import { UndoProvider } from './undo';
import { useTheme } from './theme';

export function App() {
  // Das Design gilt schon auf der Anmeldeseite.
  useTheme();
  return (
    <>
      <FxLayer />
      <AccessGate>
        <UndoProvider>
          <IntroProvider>
            <FeedbackProvider>
              <AiProvider>
                <Shell />
              </AiProvider>
            </FeedbackProvider>
          </IntroProvider>
        </UndoProvider>
      </AccessGate>
    </>
  );
}

function Shell() {
  const isHr = useHasRole('hr');
  const isBpsa = useShowBpsa();
  const isKoordination = useHasRole('koordination');
  // Ohne die passende Rolle (oder wenn BPSA ausgeblendet ist) gibt es #/bpsa und #/timeline nicht: wie jede unbekannte Route führen sie
  // zur Startseite (To-dos, Meine).
  const hashRoute = useHashRoute();
  const hidden =
    (hashRoute.view === 'bpsa' && !isBpsa) || (hashRoute.view === 'timeline' && !isKoordination);
  const route: Route = hidden ? { view: 'todos' } : hashRoute;

  // Wechselt die Ansicht (To-dos, Talks, Einstellungen ...), beginnt die neue Seite oben. Ein geöffnetes
  // Detail oder der Wechsel Meine/Alle ändern die Ansicht nicht und lassen die Scrollposition in Ruhe.
  const lastView = useRef(route.view);
  useLayoutEffect(() => {
    if (lastView.current === route.view) return;
    lastView.current = route.view;
    window.scrollTo(0, 0);
  }, [route.view]);

  // Alte Links auf #/meine landen bei #/todos, ohne neuen Verlaufseintrag.
  useEffect(() => {
    const redirect = (): void => {
      if (isLegacyMeine(window.location.hash)) window.location.replace('#/todos');
    };
    redirect();
    window.addEventListener('hashchange', redirect);
    return () => window.removeEventListener('hashchange', redirect);
  }, []);

  return (
    <div className="min-h-dvh pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-58">
      <button
        type="button"
        onClick={() => document.getElementById('inhalt')?.focus()}
        className="bg-surface text-fg sr-only z-50 rounded-lg px-4 py-3 font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Zum Inhalt springen
      </button>
      <Welcome />
      <Sidebar active={route.view} isHr={isHr} isBpsa={isBpsa} isKoordination={isKoordination} />
      <MobileHeader />
      <TabBar active={route.view} isHr={isHr} isBpsa={isBpsa} isKoordination={isKoordination} />

      <main
        id="inhalt"
        tabIndex={-1}
        className="mx-auto max-w-[1280px] px-4 py-6 outline-none lg:px-8 lg:py-8"
      >
        <IntroBanner />
        <FeedbackBanner />
        {route.view === 'start' && <StartView />}
        {route.view === 'talks' && <TalksView param={route.param} />}
        {route.view === 'todos' && (
          <TodosRoute
            hr={isHr}
            scope={route.scope === 'alle' ? 'alle' : 'meine'}
            param={route.param}
          />
        )}
        {route.view === 'kandidaten' && (isHr ? <HrView /> : <NoHrAccess />)}
        {route.view === 'bpsa' && <BpsaView />}
        {route.view === 'timeline' && <TimelineView />}
        {route.view === 'einstellungen' && <SettingsView />}
        {route.view === 'hilfe' && <HelpView />}
        <AiBar />
      </main>
    </div>
  );
}

interface TodosRouteProps {
  scope: TodoScope;
  param: string | undefined;
}

function TodosRoute({ hr, scope, param }: TodosRouteProps & { hr: boolean }) {
  return hr ? (
    <TodosWithHr scope={scope} param={param} />
  ) : (
    <TodosView scope={scope} {...(param ? { param } : {})} />
  );
}

/**
 * To-dos mit HR-Widerspruch. Nur für die Rolle hr gemountet: nur sie darf das HR-Sheet lesen,
 * für alle anderen werden nie HR-Daten geladen. Solange sie fehlen, läuft die Ansicht ohne Prüfung.
 */
function TodosWithHr({ scope, param }: TodosRouteProps) {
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
  return (
    <TodosView {...(conflict ? { conflict } : {})} scope={scope} {...(param ? { param } : {})} />
  );
}

function NoHrAccess() {
  return (
    <section aria-labelledby="nohr-title">
      <h1 id="nohr-title" className="font-display text-2xl font-semibold">
        Kandidat:innen
      </h1>
      <p className="text-muted mt-2">Dieser Bereich ist nur für die Rolle HR sichtbar.</p>
    </section>
  );
}
