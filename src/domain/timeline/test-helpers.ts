import type { TimelineItem } from './types';

/** Heute für die Timeline-Tests: 22.12.2026. */
export const TODAY = new Date(2026, 11, 22);

export const day = (y: number, m: number, d: number): Date => new Date(y, m - 1, d);

/** Erfundener Punkt, einzelne Felder überschreibbar. */
export function item(over: Partial<TimelineItem> = {}): TimelineItem {
  return {
    id: 'TL01',
    lane: 'Events',
    start: day(2027, 1, 15),
    end: null,
    precision: 'Tag',
    title: 'Beispiel',
    status: 'geplant',
    size: 1,
    source: '',
    link: '',
    note: '',
    isTalk: false,
    isBpsa: false,
    path: '',
    ...over,
  };
}
