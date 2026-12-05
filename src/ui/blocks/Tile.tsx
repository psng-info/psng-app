import type { ReactNode } from 'react';
import { cn } from '@/ui/lib/utils';
import { LevelIcon } from './Pill';

const LEVEL_TEXT = { crit: 'text-crit', warn: 'text-warn' } as const;
const BASE =
  'border-line bg-surface flex min-h-11 flex-col items-start gap-0.5 rounded-[10px] border p-3 text-left';

/** Filter-Kachel (Schalter): Zahl, Beschriftung, Stufe als Symbol. */
export function Tile({
  count,
  label,
  level,
  pressed,
  onToggle,
}: {
  count: number;
  label: string;
  level?: 'crit' | 'warn' | undefined;
  pressed: boolean;
  onToggle: () => void;
}) {
  const quiet = count === 0;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      className={cn(
        BASE,
        'hover:border-line-strong hover:bg-surface-2 cursor-pointer transition-colors',
        pressed && 'bg-accent-soft border-accent-brand hover:bg-accent-soft',
        quiet && !pressed && 'text-muted',
      )}
    >
      <span
        className={cn(
          'flex items-center gap-1.5 font-mono text-2xl leading-8 font-medium tabular-nums',
          level && !quiet && LEVEL_TEXT[level],
        )}
      >
        {count}
        {level && !quiet && <LevelIcon level={level} />}
      </span>
      <span className="text-[13px] leading-[18px]">{label}</span>
    </button>
  );
}

/** Zahlen-Kachel ohne Schalter. */
export function StatTile({
  value,
  label,
  hint,
  icon,
}: {
  value: string;
  label: string;
  hint?: string | undefined;
  icon?: ReactNode;
}) {
  return (
    <div className={cn(BASE, 'justify-center')}>
      <span className="flex items-center gap-2 font-mono text-2xl leading-8 font-medium tabular-nums">
        {icon}
        {value}
      </span>
      <span className="text-[13px] leading-[18px]">{label}</span>
      {hint && <span className="text-muted text-[13px] leading-[18px]">{hint}</span>}
    </div>
  );
}
