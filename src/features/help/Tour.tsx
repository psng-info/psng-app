import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useHasRole } from '@/features/access/CurrentUser';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { useMoodEnabled } from '@/app/settings';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { BLOCK_LABEL, SKIPPABLE_BLOCKS, TOUR_STEPS, type TourStep } from './tourSteps';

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
function findElement(selector: string | undefined): Element | null {
  if (!selector) return null;
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
};

/** Erste Zeile einer Liste, deren Detail ein Schritt mit `open` braucht. */
const FIRST_ROW: Record<'talk' | 'person', string> = {
  talk: 'li[data-talk-key] > button',
  person: 'li[data-person-key] > button',
};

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
  const [moodOn] = useMoodEnabled();
  const isDesktop = useIsDesktop();
  // Schritte mit offenem Detail gibt es nur am Desktop (dort ist das Detail eine Seitenspalte).
  const steps = useMemo<TourStep[]>(
    () =>
      TOUR_STEPS.filter(
        (s) => (!s.role || isHr) && (!s.needsMood || moodOn) && (!s.open || isDesktop),
      ),
    [isHr, moodOn, isDesktop],
  );
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  const inBlock = step ? steps.filter((s) => s.block === step.block) : [];
  const posInBlock = step ? inBlock.findIndex((s) => s.id === step.id) : 0;
  const canSkipBlock = !!step && posInBlock === 0 && SKIPPABLE_BLOCKS.includes(step.block);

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
  // Block überspringen: zum ersten Schritt des nächsten Blocks.
  const skipBlock = useCallback(() => {
    if (!step) return;
    const at = steps.findIndex((s, i) => i > index && s.block !== step.block);
    if (at < 0) onFinished();
    else setIndex(at);
  }, [step, steps, index, onFinished]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  // Vorzeitig beendet: zurück zur Ansicht, in der die Tour gestartet wurde.
  const abort = useCallback(() => {
    if (window.location.hash !== startHash.current) {
      window.location.hash = startHash.current || '#/todos';
    }
    onClose();
  }, [onClose]);

  // Ansicht zum Schritt. Braucht er ein offenes Detail, öffnet die Tour die erste Zeile der Liste,
  // jeder Schritt ohne `open` setzt die Ansicht zurück und schließt es damit wieder.
  useEffect(() => {
    if (!step) return;
    const base = step.hash;
    const inDetail = (): boolean => window.location.hash.startsWith(`${base}/`);
    if (!step.open) {
      if (window.location.hash !== base) window.location.hash = base;
      return;
    }
    if (!inDetail() && window.location.hash !== base) window.location.hash = base;
    const selector = FIRST_ROW[step.open];
    let tries = 0;
    const id = window.setInterval(() => {
      tries += 1;
      if (inDetail() || tries > 60) {
        window.clearInterval(id);
        return;
      }
      const row = document.querySelector<HTMLElement>(selector);
      if (row && window.location.hash === base) {
        row.click();
        window.clearInterval(id);
      }
    }, 100);
    return () => window.clearInterval(id);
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
      const el = findElement(step.target);
      const found = el ? boxOf(el) : null;
      if (el && found && scrolledFor.current !== index) {
        scrolledFor.current = index;
        // Liegt das Ziel in der scrollbaren Detailspalte, scrollt diese, nicht die Seite.
        if (el.closest('aside')) el.scrollIntoView({ block: 'nearest' });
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
          {BLOCK_LABEL[step.block]} · {posInBlock + 1} von {inBlock.length}
        </p>
        <div className="flex items-start gap-3">
          <Icon className="text-accent mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="font-display text-[17px] leading-6 font-semibold">{step.title}</h2>
            <p className="mt-1">{step.text}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1">
          <div className="flex flex-wrap gap-x-1">
            <Button type="button" variant="ghost" onClick={abort}>
              Beenden
            </Button>
            {canSkipBlock && (
              <Button type="button" variant="ghost" onClick={skipBlock}>
                Block überspringen
              </Button>
            )}
          </div>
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
        {BLOCK_LABEL[step.block]}, Schritt {posInBlock + 1} von {inBlock.length}: {step.title}
      </p>
    </div>
  );
}
