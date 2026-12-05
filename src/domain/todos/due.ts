import { daysFrom } from '@/domain/dates';
import type { Todo } from './types';

/** Gruppen nach Fälligkeit in Anzeigereihenfolge. Gilt für „Meine To-dos“ und die Liste aller To-dos. */
export const DUE_GROUPS = ['Überfällig', 'Diese Woche', 'Später', 'Ohne Deadline'] as const;
export type DueGroup = (typeof DUE_GROUPS)[number];

/** Gruppe nach Deadline: Überfällig (vor heute), Diese Woche (heute bis Sonntag), Später, sonst ohne Deadline. */
export function dueGroupOf(todo: Todo, today: Date): DueGroup {
  if (!todo.deadline) return 'Ohne Deadline';
  const n = daysFrom(todo.deadline, today);
  if (n < 0) return 'Überfällig';
  const untilSunday = (7 - today.getDay()) % 7;
  return n <= untilSunday ? 'Diese Woche' : 'Später';
}
