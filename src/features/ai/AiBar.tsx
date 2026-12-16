import { Sparkles } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { queueCount, queueSummary } from '@/domain/ai/queue';
import { Button } from '@/ui/shadcn/button';
import { useAi } from './context';

const AiInputSheet = lazy(() =>
  import('./AiInputSheet').then((m) => ({ default: m.AiInputSheet })),
);
const AiReview = lazy(() => import('./AiReview').then((m) => ({ default: m.AiReview })));

/** Leiste über der Tab-Leiste: wie viel vorgemerkt ist, und der Knopf zur Vorschau. */
export function AiBar() {
  const ai = useAi();
  const [open, setOpen] = useState(false);
  const [wantReply, setWantReply] = useState(false);
  const count = ai ? queueCount(ai.queue) : 0;

  // Die Rückgängig-Meldung sitzt sonst auf dem Handy auf der Leiste.
  useEffect(() => {
    if (!count) return;
    const root = document.documentElement;
    root.style.setProperty('--toast-lift', '4rem');
    return () => {
      root.style.removeProperty('--toast-lift');
    };
  }, [count]);

  if (!ai) return null;
  return (
    <>
      {count > 0 && (
        <>
          <div aria-hidden="true" className="h-20" />
          <section
            aria-label="Vorgemerkt für Claude"
            className="glass border-line fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-3 rounded-lg border py-2 pr-2 pl-4 shadow-lg lg:right-auto lg:bottom-6 lg:left-[calc(232px+2rem)]"
          >
            <p className="min-w-0 text-sm">
              <span className="block font-medium">Vorgemerkt</span>
              <span className="text-muted block truncate">{queueSummary(ai.queue)}</span>
            </p>
            <Button type="button" onClick={() => setOpen(true)}>
              <Sparkles aria-hidden="true" />
              Mit Claude verarbeiten
            </Button>
          </section>
        </>
      )}
      {ai.inputOpen && (
        <Suspense fallback={null}>
          <AiInputSheet
            onProcess={(want) => {
              setWantReply(want);
              ai.closeInput();
              setOpen(true);
            }}
          />
        </Suspense>
      )}
      {open && (
        <Suspense fallback={null}>
          <AiReview
            initialWantReply={wantReply}
            onClose={() => {
              setOpen(false);
              setWantReply(false);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
