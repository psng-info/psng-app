/**
 * done = erledigt, implied = vor dem Talk, open = offen, unk = nicht erfasst.
 * Der Balken zeigt nur den Fortschritt. Überfälliges steht als Text daneben.
 */
export type SegmentKind = 'done' | 'implied' | 'open' | 'unk';

export const SEGMENT_LABEL: Record<SegmentKind, string> = {
  done: 'erledigt',
  implied: 'vor dem Talk',
  open: 'offen',
  unk: 'nicht erfasst',
};
