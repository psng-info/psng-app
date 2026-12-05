import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useHasRole } from '@/features/access/CurrentUser';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { TOUR_STEPS, type TourStep } from './tourSteps';

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;
const GAP = 16;
const EDGE = 12;
const CARD_W = 360;
const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/** Das erste sichtbare Element zum Selektor (Seitenleiste und Tab-Leiste tragen dasselbe Ziel, eines ist immer versteckt). */
function findTarget(selector: string | undefined): Box | null {
  if (!selector) return null;
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { top: r.top, left: r.left, width: r.width, height: r.height };
    }
  }
  return null;
}

const pad = (b: Box): Box => ({
  top: b.top - PAD,
  left: b.left - PAD,
  width: b.width + 2 * PAD,
  height: b.height + 2 * PAD,
});

function overlap(a: Box, b: Box): number {
  const w = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const h = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Desktop: Karte neben das Ziel, sonst in eine Ecke. Gewählt wird die Lage mit der kleinsten Überdeckung. */
function placeDesktop(spot: Box | null, w: number, h: number, vw: number, vh: number): Box {
  const maxL = vw - w - EDGE;
  const maxT = vh - h - EDGE;
  const corner: Box = { left: maxL, top: maxT, width: w, height: h };
  if (!spot) return corner;
  const at = (left: number, top: number): Box => ({
    left: clamp(left, EDGE, maxL),
    top: clamp(top, EDGE, maxT),
    width: w,
    height: h,
  });
  const candidates = [
    at(spot.left + spot.width + GAP, spot.top),
    at(spot.left - w - GAP, spot.top),
    at(spot.left, spot.top + spot.height + GAP),
    at(spot.left, spot.top - h - GAP),
    corner,
    at(EDGE, maxT),
  ];
  let best = candidates[0] ?? corner;
  let bestOverlap = Infinity;
  for (const c of candidates) {
    const o = overlap(c, spot);
    if (o < bestOverlap) {
      best = c;
      bestOverlap = o;
    }
  }
  return best;
}

/**
 * Geführte Tour: wechselt bei jedem Schritt im Hintergrund die Ansicht und hebt das Ziel hervor
 * (abgedunkelter Hintergrund mit Aussparung und Ring). Fehlt das Ziel, bleibt der Schritt ohne Spotlight.
 * Esc beendet, Pfeiltasten und Enter führen weiter. Bewegung aus bei prefers-reduced-motion.
 */
export function Tour({ onClose, onFinished }: { onClose: () => void; onFinished: () => void }) {
  const isHr = useHasRole('hr');
  const steps = useMemo<TourStep[]>(() => TOUR_STEPS.filter((s) => !s.role || isHr), [isHr]);
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;

  const cardRef = useRef<HTMLDivElement>(null);
  const startHash = useRef(window.location.hash);
  const opener = useRef<Element | null>(document.activeElement);
  const scrolledFor = useRef(-1);
  const [spot, setSpot] = useState<Box | null>(null);
  const [cardBox, setCardBox] = useState<Box | null>(null);
  const [narrow, setNarrow] = useState(false);

  const next = useCallback(() => {
    if (last) onFinished();
    else setIndex((i) => i + 1);
  }, [last, onFinished]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  // Vorzeitig beendet: zurück zur Ansicht, in der die Tour gestartet wurde.
  const abort = useCallback(() => {
    if (window.location.hash !== startHash.current) {
      window.location.hash = startHash.current || '#/todos';
    }
    onClose();
  }, [onClose]);

  // Ansicht zum Schritt.
  useEffect(() => {
    if (step && window.location.hash !== step.hash) window.location.hash = step.hash;
  }, [step]);

  // Fokus in die Karte, beim Schließen zurück zum Auslöser.
  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, [index]);
  useEffect(() => {
    const el = opener.current;
    return () => {
      if (el instanceof HTMLElement && el.isConnected) el.focus({ preventScroll: true });
    };
  }, []);

  // Ziel und Karte laufend nachführen (Daten laden nach, Fenster ändert sich).
  useLayoutEffect(() => {
    if (!step) return;
    scrolledFor.current = -1;
    const measure = (): void => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setNarrow(vw < 768);
      const found = findTarget(step.target);
      if (found && scrolledFor.current !== index) {
        scrolledFor.current = index;
        const wantTop = vw < 768 ? 96 : Math.max(EDGE, vh / 2 - found.height / 2);
        const outside = found.top < 56 || found.top + found.height > vh - 8;
        const lowOnPhone = vw < 768 && found.top > vh * 0.45;
        if (outside || lowOnPhone) window.scrollBy({ top: found.top - wantTop });
      }
      const nextSpot = found ? pad(found) : null;
      const cw = cardRef.current?.offsetWidth ?? CARD_W;
      const ch = cardRef.current?.offsetHeight ?? 220;
      const nextCard = vw < 768 ? null : placeDesktop(nextSpot, cw, ch, vw, vh);
      setSpot((old) => (JSON.stringify(old) === JSON.stringify(nextSpot) ? old : nextSpot));
      setCardBox((old) => (JSON.stringify(old) === JSON.stringify(nextCard) ? old : nextCard));
    };
    measure();
    const id = window.setInterval(measure, 150);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', measure);
    };
  }, [step, index]);

  // Tastatur: Esc beendet, Pfeile und Enter führen weiter, Tab bleibt in der Karte.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        abort();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.key === 'Enter' && document.activeElement === cardRef.current) {
        e.preventDefault();
        next();
      } else if (e.key === 'Tab' && cardRef.current) {
        const items = [...cardRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        const first = items[0];
        const lastEl = items[items.length - 1];
        if (!first || !lastEl) return;
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === cardRef.current)) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && active === lastEl) {
          e.preventDefault();
          first.focus();
        } else if (!cardRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [abort, next, prev]);

  if (!step) return null;
  const Icon = step.icon;
  // Mobil: Sheet unten, liegt das Ziel in der unteren Hälfte (z. B. Tab-Leiste), oben.
  const sheetTop = narrow && spot !== null && spot.top + spot.height / 2 > window.innerHeight * 0.5;

  return (
    <div className="fixed inset-0 z-[70]" data-testid="tour">
      {/* Fängt Klicks ab. Ohne Ziel dunkelt es die Seite ab, mit Ziel übernimmt das die Aussparung. */}
      <div className={cn('absolute inset-0', !spot && 'bg-black/45')} aria-hidden="true" />
      {spot && (
        <div
          aria-hidden="true"
          data-testid="tour-spotlight"
          className="absolute rounded-xl transition-[top,left,width,height] duration-[160ms] ease-out motion-reduce:transition-none"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            boxShadow: '0 0 0 2px var(--accent-brand), 0 0 0 9999px rgb(0 0 0 / 0.5)',
          }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label="Kurz erklärt"
        tabIndex={-1}
        key={step.id}
        className={cn(
          'bg-surface text-fg border-line reveal absolute flex flex-col gap-3 rounded-[10px] border p-5 shadow-lg outline-none',
          narrow
            ? cn(
                'inset-x-2',
                sheetTop
                  ? 'top-[calc(env(safe-area-inset-top)+56px)]'
                  : 'bottom-[calc(env(safe-area-inset-bottom)+8px)]',
              )
            : 'w-[360px] max-w-[calc(100vw-24px)]',
        )}
        style={
          !narrow && cardBox
            ? { top: cardBox.top, left: cardBox.left }
            : narrow
              ? undefined
              : { visibility: 'hidden' }
        }
      >
        <p className="text-muted font-mono text-[13px]" aria-hidden="true">
          Schritt {index + 1} von {steps.length}
        </p>
        <div className="flex items-start gap-3">
          <Icon className="text-accent mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="font-display text-[17px] leading-6 font-semibold">{step.title}</h2>
            <p className="mt-1">{step.text}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 pt-1">
          <Button type="button" variant="ghost" onClick={abort}>
            Beenden
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={prev} disabled={index === 0}>
              Zurück
            </Button>
            <Button type="button" onClick={next}>
              {last ? 'Fertig' : 'Weiter'}
            </Button>
          </div>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        Schritt {index + 1} von {steps.length}: {step.title}
      </p>
    </div>
  );
}
