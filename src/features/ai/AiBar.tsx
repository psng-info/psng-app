import { Sparkles } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { queueCount, queueSummary } from '@/domain/ai/queue';
import { Button } from '@/ui/shadcn/button';
import type { AiStatus } from './AiReview';
import { useAi } from './context';

const AiInputSheet = lazy(() =>
  import('./AiInputSheet').then((m) => ({ default: m.AiInputSheet })),
);
const QueueSheet = lazy(() => import('./QueueSheet').then((m) => ({ default: m.QueueSheet })));
const AiReview = lazy(() => import('./AiReview').then((m) => ({ default: m.AiReview })));

const JOB_TEXT: Record<AiStatus, [title: string, hint: string]> = {
  loading: ['Claude arbeitet noch', 'Du kannst so lange weitermachen.'],
  ready: ['Vorschlag fertig', 'Noch ist nichts gespeichert.'],
  error: ['Das hat nicht geklappt', 'Deine Notizen sind noch da.'],
  nothing: ['Kein Vorschlag', 'Die Notizen passen zu keinem Eintrag mehr.'],
};

/**
 * Leiste über der Tab-Leiste: was vorgemerkt ist, ob Claude noch arbeitet, und der Knopf zur Vorschau.
 * Die Vorschau bleibt eingehängt, wenn man sie schließt. So läuft die Anfrage weiter und der Vorschlag
 * geht nicht verloren (nur im Speicher, bis zum Neuladen).
 */
export function AiBar() {
  const ai = useAi();
  /** Stand der Verarbeitung, null = keine. */
  const [job, setJob] = useState<AiStatus | null>(null);
  const [run, setRun] = useState(0);
  const [open, setOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [wantReply, setWantReply] = useState(false);
  const count = ai ? queueCount(ai.queue) : 0;
  const visible = !!ai && (count > 0 || job !== null);

  // Die Rückgängig-Meldung sitzt sonst auf dem Handy auf der Leiste.
  useEffect(() => {
    if (!visible) return;
    const root = document.documentElement;
    root.style.setProperty('--toast-lift', '4rem');
    return () => {
      root.style.removeProperty('--toast-lift');
    };
  }, [visible]);

  if (!ai) return null;

  /** Neue Anfrage mit allem Vorgemerkten. Ein älterer, nicht übernommener Vorschlag wird ersetzt. */
  const start = (want: boolean): void => {
    setWantReply(want);
    setRun((n) => n + 1);
    setJob('loading');
    setOpen(true);
  };
  const finish = (): void => {
    setOpen(false);
    setJob(null);
  };
  const [title, hint] = job ? JOB_TEXT[job] : ['Vorgemerkt', queueSummary(ai.queue)];

  return (
    <>
      {visible && (
        <>
          <div aria-hidden="true" className="h-20" />
          <section
            aria-label="Vorgemerkt für Claude"
            className="glass border-line fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex min-h-15 items-center justify-between gap-3 rounded-lg border py-2 pr-2 pl-4 shadow-lg lg:right-auto lg:bottom-6 lg:left-[calc(232px+2rem)]"
          >
            <div role="status" className="min-w-0 flex-auto text-sm">
              {count > 0 ? (
                <button
                  type="button"
                  onClick={() => setListOpen(true)}
                  className="hover:bg-surface-2 -mx-2 block min-h-11 w-[calc(100%+1rem)] rounded-md px-2 text-left"
                >
                  <span className="flex flex-wrap gap-x-2 font-medium">
                    {title}
                    {job === null ? (
                      <span className="text-accent font-normal underline underline-offset-2">
                        ansehen
                      </span>
                    ) : (
                      <span className="sr-only">Vorgemerktes ansehen</span>
                    )}
                  </span>
                  <span className="text-muted block truncate">{hint}</span>
                </button>
              ) : (
                <>
                  <span className="block font-medium">{title}</span>
                  <span className="text-muted block truncate">{hint}</span>
                </>
              )}
            </div>
            {job === null ? (
              <Button type="button" onClick={() => start(false)}>
                <Sparkles aria-hidden="true" className="hidden sm:block" />
                Mit Claude verarbeiten
              </Button>
            ) : (
              job !== 'loading' && (
                <Button type="button" onClick={() => setOpen(true)}>
                  Ansehen
                </Button>
              )
            )}
          </section>
        </>
      )}
      {listOpen && count > 0 && (
        <Suspense fallback={null}>
          <QueueSheet
            onClose={() => setListOpen(false)}
            onProcess={
              job === null
                ? () => {
                    setListOpen(false);
                    start(false);
                  }
                : undefined
            }
          />
        </Suspense>
      )}
      {ai.inputOpen && (
        <Suspense fallback={null}>
          <AiInputSheet
            onProcess={(want, hasText) => {
              ai.closeInput();
              // Ohne neuen Text reicht der Vorschlag, der schon da ist oder gerade entsteht.
              if (job && !hasText && !want) setOpen(true);
              else start(want);
            }}
          />
        </Suspense>
      )}
      {job && (
        <Suspense fallback={null}>
          <AiReview
            key={run}
            open={open}
            wantReply={wantReply}
            onHide={() => setOpen(false)}
            onFinish={finish}
            onStatus={setJob}
          />
        </Suspense>
      )}
    </>
  );
}
