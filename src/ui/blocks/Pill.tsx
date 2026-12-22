import { Ban, Check, OctagonAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/ui/lib/utils';

export type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'crit';

/* Leise: neutral und accent sind nur Meta-Text. Farbfläche gibt es nur für ok, warn und crit. */
const TONE: Record<Tone, string> = {
  neutral: 'text-muted',
  accent: 'text-fg font-medium',
  ok: 'bg-ok-soft text-ok rounded-full px-2 font-medium',
  warn: 'bg-warn-soft text-warn rounded-full px-2 font-medium',
  crit: 'bg-crit-soft text-crit rounded-full px-2 font-medium',
};

/** Kleine Beschriftung. Bedeutung steckt immer im Text, die Farbe verstärkt nur. */
export function Pill({
  tone = 'neutral',
  icon,
  className,
  children,
}: {
  tone?: Tone;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 py-0.5 text-[13px] leading-[18px] whitespace-nowrap',
        TONE[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/**
 * Stichwort eines Hinweises. Rot mit Symbol nur bei `crit` (überfällig), alles andere ist ruhiger Text.
 * So bleibt Rot selten und fällt auf, wo es zählt.
 */
export function Signal({ crit, children }: { crit: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 self-start',
        crit ? 'text-crit' : 'text-muted',
      )}
    >
      {crit && (
        <>
          <OctagonAlert aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="sr-only">Dringend: </span>
        </>
      )}
      {children}
    </span>
  );
}

/** „1 weiterer Hinweis“ hinter dem dringendsten. Alle stehen im Detail. */
export function MoreHints({ count }: { count: number }) {
  if (count < 1) return null;
  return (
    <>
      {' '}
      <span className="text-muted whitespace-nowrap">
        · {count} {count === 1 ? 'weiterer Hinweis' : 'weitere Hinweise'}
      </span>
    </>
  );
}

/** Talk-Status aus der Spalte Status in Lectures. */
export function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (s === 'veröffentlicht')
    return (
      <Pill tone="ok" icon={<Check aria-hidden="true" className="size-3.5" />}>
        {status}
      </Pill>
    );
  if (s === 'fix') return <Pill tone="accent">{status}</Pill>;
  if (/abgesagt|pausiert/.test(s))
    return (
      <Pill tone="neutral" icon={<Ban aria-hidden="true" className="size-3.5" />}>
        {status}
      </Pill>
    );
  if (s === 'durchgeführt') return <Pill tone="neutral">{status}</Pill>;
  return <Pill className="italic">{status || 'ohne Status'}</Pill>;
}
