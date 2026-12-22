import { CheckCircle2, Sparkles } from 'lucide-react';
import { formatShort } from '@/domain/dates';
import { CLOSED, type Flag, type Progress } from '@/domain/hr';
import { Pill, ProgressSegments, Signal, type SegmentKind } from '@/ui/blocks';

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

/** Stichwort eines Hinweises: rot nur bei Überfälligem, neue Bewerbungen mit Stern, sonst ruhiger Text. */
export function FlagText({ flag }: { flag: Flag }) {
  if (flag.lvl === 'new')
    return (
      <span className="text-accent inline-flex items-center gap-1.5">
        <Sparkles aria-hidden="true" className="size-3.5 shrink-0" />
        {flag.tag}
      </span>
    );
  return <Signal crit={flag.lvl === 'crit'}>{flag.tag}</Signal>;
}
