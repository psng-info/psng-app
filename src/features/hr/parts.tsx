import { CheckCircle2, Sparkles } from 'lucide-react';
import { formatShort } from '@/domain/dates';
import { CLOSED, type Flag, type Progress } from '@/domain/hr';
import { LevelIcon, LevelPill, Pill, ProgressSegments, type SegmentKind } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';

/** Flag als Pille: Symbol und Text, nie nur Farbe. */
export function FlagPill({ flag }: { flag: Flag }) {
  if (flag.lvl === 'new')
    return (
      <Pill tone="accent" icon={<Sparkles aria-hidden="true" className="size-3.5" />}>
        <span className="sr-only">Neu: </span>
        {flag.tag}
      </Pill>
    );
  return (
    <LevelPill level={flag.lvl}>
      <span className="sr-only">{flag.lvl === 'crit' ? 'Dringend' : 'Bald'}: </span>
      {flag.tag}
    </LevelPill>
  );
}

/** Stufe als Abzeichen. Abgeschlossene Stufen bekommen ein Häkchen-Symbol. */
export function StageBadge({ stage }: { stage: string }) {
  const closed = CLOSED.has(stage);
  return (
    <Pill
      tone={closed ? 'neutral' : 'accent'}
      icon={closed ? <CheckCircle2 aria-hidden="true" className="size-3.5" /> : null}
    >
      {stage || 'Ohne Status'}
    </Pill>
  );
}

const KIND: Record<Progress['checks'][number], SegmentKind> = {
  done: 'done',
  implied: 'implied',
  open: 'open',
};

/** Zehn Segmente, Bedeutung steht zusätzlich als Text (`progress.text`). */
export function ProgressBar({ progress }: { progress: Progress }) {
  return (
    <ProgressSegments
      segments={progress.checks.map((c) => ({ kind: KIND[c] }))}
      label={progress.text}
    />
  );
}

/** Datum in Monospace, `–` wenn leer. */
export function DateText({ d, today }: { d: Date | null; today: Date }) {
  return d ? (
    <time dateTime={d.toISOString().slice(0, 10)} className="font-mono text-sm">
      {formatShort(d, today)}
    </time>
  ) : (
    <span className="text-muted">–</span>
  );
}

/** Flag als Text mit Symbol (für dichte Zeilen): Rot, Gelb oder neutral bei „neu“. */
export function FlagText({ flag }: { flag: Flag }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-medium',
        flag.lvl === 'crit' && 'text-crit',
        flag.lvl === 'warn' && 'text-warn',
      )}
    >
      {flag.lvl === 'new' ? (
        <Sparkles aria-hidden="true" className="size-3.5 shrink-0" />
      ) : (
        <LevelIcon level={flag.lvl} />
      )}
      <span className="sr-only">
        {flag.lvl === 'crit' ? 'Dringend: ' : flag.lvl === 'warn' ? 'Bald: ' : 'Neu: '}
      </span>
      {flag.tag}
    </span>
  );
}
