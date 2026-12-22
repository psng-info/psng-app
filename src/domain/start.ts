import { mineTodos, type MineOptions, type Todo } from './todos';

/** Eigene To-dos in einem Satzteil: „2 überfällig, 3 diese Woche“, sonst „12 offen“ oder „Nichts offen“. */
export function mineSummary(todos: readonly Todo[], today: Date, opts: MineOptions): string {
  const groups = mineTodos(todos, today, opts);
  const count = (name: string): number => groups.find((g) => g.group === name)?.items.length ?? 0;
  const late = count('Überfällig');
  const week = count('Diese Woche');
  const urgent = [late && `${late} überfällig`, week && `${week} diese Woche`].filter(Boolean);
  if (urgent.length) return urgent.join(', ');
  const open = groups.reduce((n, g) => n + g.items.length, 0);
  return open ? `${open} offen, nichts davon eilt` : 'Nichts offen';
}

/** „Dienstag, 22. Dezember“. */
export const longDay = (d: Date): string =>
  d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
