import { useState, useSyncExternalStore } from 'react';
import { navigate } from '@/app/router';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/ui/shadcn/sheet';
import { INTRO_STEPS } from './introSteps';

const WIDE = '(min-width: 768px)';

function subscribeWide(onChange: () => void): () => void {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/** Ab 768 px rechtes Panel, darunter Bottom-Sheet. */
function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/** „Kurz erklärt“: fünf kurze Schritte mit Weiter und Zurück. Esc schließt. */
export function IntroSheet({
  open,
  onOpenChange,
  onFinished,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Wurde bis zum letzten Schritt gelesen und „Fertig“ gewählt. */
  onFinished: () => void;
}) {
  const wide = useWide();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={wide ? 'right' : 'bottom'}
        className={cn(wide && 'w-full max-w-md gap-6 p-6')}
      >
        <IntroSteps
          onClose={() => onOpenChange(false)}
          onFinished={() => {
            onFinished();
            onOpenChange(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

function IntroSteps({ onClose, onFinished }: { onClose: () => void; onFinished: () => void }) {
  // Der Inhalt wird beim Schließen entfernt, so beginnt jedes Öffnen wieder bei Schritt 1.
  const [index, setIndex] = useState(0);
  const step = INTRO_STEPS[index];
  if (!step) return null;
  const last = index === INTRO_STEPS.length - 1;
  const Icon = step.icon;

  return (
    <>
      <div className="pr-10">
        <SheetTitle>Kurz erklärt</SheetTitle>
        <SheetDescription className="text-muted mt-1 font-mono text-[13px]">
          Schritt {index + 1} von {INTRO_STEPS.length}
        </SheetDescription>
      </div>

      <div aria-live="polite" className="flex min-h-44 flex-col gap-3">
        <Icon className="text-accent size-6" aria-hidden="true" />
        <h3 className="font-display text-[17px] leading-6 font-semibold">{step.title}</h3>
        <p className="max-w-[60ch]">{step.text}</p>
        {step.go && (
          <a
            href={`#/${step.go.view}`}
            onClick={(e) => {
              e.preventDefault();
              onClose();
              navigate(step.go!.view);
            }}
            className="text-accent inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4"
          >
            {step.go.label}
          </a>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <ol aria-hidden="true" className="flex items-center gap-2">
          {INTRO_STEPS.map((s, i) => (
            <li
              key={s.title}
              className={cn(
                'size-2 rounded-full',
                i === index
                  ? 'bg-accent-brand'
                  : i < index
                    ? 'bg-accent-brand/40'
                    : 'bg-line-strong',
              )}
            />
          ))}
        </ol>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIndex(index - 1)}
            disabled={index === 0}
          >
            Zurück
          </Button>
          <Button type="button" onClick={() => (last ? onFinished() : setIndex(index + 1))}>
            {last ? 'Fertig' : 'Weiter'}
          </Button>
        </div>
      </div>
    </>
  );
}
