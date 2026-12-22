import { daysFrom, formatShort, parseDate } from '@/domain/dates';
import { yes } from '@/domain/text';
import type { Flag, Rec } from './types';

export interface FlagInput {
  k: Rec;
  status: string;
  isAbbruch: boolean;
  active: boolean;
  /** Steht im Tab Members. */
  member: boolean;
  last: Date | null;
  dl: Date | null;
  wv: Date | null;
}

const tage = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
const inTagen = (n: number) => `in ${n} ${n === 1 ? 'Tag' : 'Tagen'}`;

/** Das Team hat entschieden, die Person wartet auf Antwort: steht direkt nach Überfälligem. */
export const REPLY_TAG = 'Rückmeldung';

const order = (f: Flag): number => (f.lvl === 'crit' ? 0 : f.tag === REPLY_TAG ? 1 : 2);

/**
 * Handlungsbedarf einer Person, der dringendste Hinweis zuerst. Heute wird übergeben.
 * Rot (crit) ist nur, was ein Datum hat und überfällig ist. Alles andere ist ein ruhiger Hinweis.
 */
export function flagsOf(p: FlagInput, today: Date): Flag[] {
  const { k, status } = p;
  const flags: Flag[] = [];
  const fmt = (d: Date) => formatShort(d, today);
  const inTeam = status === 'Core' || status === 'Helper';

  // Members ist der letzte Schritt: Wer dort steht, braucht aus der Bewerbung nichts mehr.
  if (p.member && inTeam) return [];
  if (p.member && p.active) {
    return [
      {
        lvl: 'info',
        tag: 'Status',
        why: 'Steht schon in Members, Status auf Core oder Helper setzen',
      },
    ];
  }

  if (p.active) {
    if (p.dl) {
      const dd = daysFrom(p.dl, today);
      if (dd < 0) {
        flags.push({
          lvl: 'crit',
          tag: 'Überfällig',
          why: `Deadline ${fmt(p.dl)}, ${tage(-dd)} drüber`,
        });
      } else if (dd <= 7) {
        flags.push({
          lvl: 'info',
          tag: 'Deadline',
          why: dd === 0 ? 'Deadline heute' : `Deadline ${fmt(p.dl)}, ${inTagen(dd)}`,
        });
      }
    }
    if (p.last) {
      const ago = -daysFrom(p.last, today);
      if (status === 'Warte auf Termin' && ago >= 4) {
        flags.push({
          lvl: 'info',
          tag: 'Follow-up',
          why: `Keine Antwort seit ${ago} Tagen (${fmt(p.last)}), Follow-up schicken`,
        });
      } else if (ago >= 14) {
        flags.push({
          lvl: 'info',
          tag: 'Kontakt',
          why: `Letzter Kontakt vor ${ago} Tagen (${fmt(p.last)})`,
        });
      }
    } else {
      flags.push({ lvl: 'info', tag: 'Kontakt', why: 'Kein letzter Kontakt eingetragen' });
    }
    if (status === 'Probeaufgabe läuft') {
      const ref = parseDate(k['Letzter Check-in']) ?? parseDate(k['1:1 am']);
      if (ref) {
        const ago = -daysFrom(ref, today);
        if (ago > 10) {
          flags.push({
            lvl: 'info',
            tag: 'Check-in',
            why: `Letzter Check-in vor ${ago} Tagen, Buddy meldet sich`,
          });
        }
      }
    }
    if (status === 'Review' && !yes(k['Team-Entscheidung'])) {
      flags.push({
        lvl: 'info',
        tag: 'Weekly',
        why: 'Review da, Ergebnis ins nächste Weekly bringen',
      });
    }
  }

  // Diese Regeln gelten auch für abgeschlossene Personen.
  if (!p.isAbbruch && yes(k['Team-Entscheidung']) && !yes(k['Benachrichtigt'])) {
    flags.push({
      lvl: 'info',
      tag: REPLY_TAG,
      why: 'Team hat entschieden, innerhalb von 48 h benachrichtigen',
    });
  }
  if (inTeam && !yes(k['Integriert'])) {
    flags.push({
      lvl: 'info',
      tag: 'Integration',
      why: 'Integrations-Checkliste offen, danach in Members eintragen',
    });
  }
  // Aufgenommen heißt: Die Wiedervorlage aus der Bewerbung ist erledigt.
  if (p.wv && !inTeam) {
    const dd = daysFrom(p.wv, today);
    if (dd <= 7) {
      flags.push({
        lvl: dd < 0 ? 'crit' : 'info',
        tag: 'Wiedervorlage',
        why:
          dd < 0
            ? `Wiedervorlage fällig seit ${fmt(p.wv)}`
            : dd === 0
              ? 'Wiedervorlage heute'
              : `Wiedervorlage ${fmt(p.wv)}, ${inTagen(dd)}`,
      });
    }
  }
  return flags.sort((a, b) => order(a) - order(b));
}
