import type { Tile } from '@/domain/todos';
import { StatFilters, type StatEntry } from '@/ui/blocks';

/** Kurze Beschriftung je Schnellfilter, so wie sie in der Zahlenzeile steht. */
const LABEL: Record<string, string> = {
  late: 'überfällig',
  week: 'diese Woche',
  wait: 'wartet',
  noowner: 'ohne Owner',
  a: 'Prio A',
  hr: 'Widerspruch HR',
};

/**
 * Zahlenzeile der To-dos: „8 überfällig · 1 diese Woche · 7 wartet“. Jede Zahl ist ein Schalter für die Liste.
 * Nur „überfällig“ und „Widerspruch HR“ tragen Rot, mit Symbol (siehe StatFilters).
 */
export function QuickFilters({
  tiles,
  counts,
  active,
  onToggle,
}: {
  tiles: readonly Tile[];
  counts: Record<string, number>;
  active: string | null;
  onToggle: (key: string) => void;
}) {
  const entries: StatEntry[] = tiles.map((t) => ({
    key: t.key,
    label: LABEL[t.key] ?? t.label,
    count: counts[t.key] ?? 0,
    ...(t.key === 'late' || t.key === 'hr' ? { level: 'crit' as const } : {}),
  }));
  return <StatFilters entries={entries} active={active} onToggle={onToggle} />;
}
