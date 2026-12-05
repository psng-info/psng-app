import type { StepState, Talk } from './types';

/**
 * Der nächste offene Schritt mit Fälligkeit: überfällige zuerst (der älteste), sonst der früheste.
 * Abgesagte oder pausierte Talks und Talks ohne offenen Schritt haben keinen.
 */
export function nextOpenStep(talk: Pick<Talk, 'steps' | 'status'>): StepState | null {
  if (/abgesagt|pausiert/i.test(talk.status)) return null;
  const open = talk.steps.filter((s) => s.status === 'open' && s.due);
  open.sort((a, b) => (a.due?.getTime() ?? 0) - (b.due?.getTime() ?? 0));
  return open[0] ?? null;
}
