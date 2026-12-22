import { startOfDay } from '@/domain/dates';
import { cell, isOff, tnOf } from '@/domain/talks/steps';
import type { Talk } from '@/domain/talks/types';
import { norm } from '@/domain/text';
import type { TimelineItem, TimelineStatus } from './types';

function statusOf(talk: Talk, date: Date, today: Date): TimelineStatus {
  const status = norm(talk.status);
  if (date < startOfDay(today) || status === norm('durchgeführt')) return 'umgesetzt';
  if (status === norm('veröffentlicht')) return 'umgesetzt';
  return status === 'idee' ? 'offen' : 'geplant';
}

/** Talks aus dem Lecture-Sheet als Punkte im Bereich „Lectures“. */
export function lectureItems(talks: Talk[], today: Date): TimelineItem[] {
  return talks.flatMap((talk): TimelineItem[] => {
    const { date } = talk;
    if (!date || isOff(talk)) return [];
    const tn = tnOf(talk);
    const names = talk.names.join(', ');
    return [
      {
        id: talk.key,
        lane: 'Lectures',
        start: date,
        end: null,
        precision: 'Tag',
        // `talk.title` enthält ohne Titel den Platzhalter des Modells, dann lieber die Namen.
        title: cell(talk.raw, 'Titel') ? talk.title : names || talk.title,
        status: statusOf(talk, date, today),
        size: tn >= 50 ? 3 : tn >= 20 ? 2 : 1,
        source: 'Lecture-Sheet',
        link: '',
        note: names,
        isTalk: true,
        isBpsa: /BPSA/.test(cell(talk.raw, 'Reihe')),
        path: '',
      },
    ];
  });
}
