import { describe, expect, it } from 'vitest';
import { buildTalksModel, findLectureRow, isTalkId, nextTalkId, resolveTalk } from './model';
import { lectureChanges, stepLogRow } from './write';
import {
  FORM_HEADERS,
  LECTURE_HEADERS,
  REPORT_HEADERS,
  SPEAKER_HEADERS,
  STEP_HEADERS,
  TODAY,
  table,
} from './test-helpers';

const WITH_ID = [...LECTURE_HEADERS, 'ID'];
const lectures = (withId: boolean) =>
  table(withId ? WITH_ID : LECTURE_HEADERS, [
    { Datum: '03.12.2026', Speaker: 'Anna Beispiel', Titel: 'A', ID: 'L007' },
    { Datum: '10.12.2026', Speaker: 'Bernd Muster', Titel: 'B', ID: '' },
  ]);

const build = (
  withId: boolean,
  steps: Record<string, string>[] = [],
  reports: Record<string, string>[] = [],
) =>
  buildTalksModel(
    {
      lectures: lectures(withId),
      speakers: table(SPEAKER_HEADERS, []),
      steps: table(STEP_HEADERS, steps),
      reports: table(REPORT_HEADERS, reports),
      speakerForm: table(FORM_HEADERS, []),
    },
    TODAY,
  );

describe('Talk-ID als Schlüssel', () => {
  it('ohne Spalte ID bleibt der alte Schlüssel', () => {
    const [a] = build(false).talks;
    expect(a?.key).toBe('03.12.2026 · Anna Beispiel');
    expect(a?.legacyKey).toBe(a?.key);
  });
  it('mit ID wird sie zum Schlüssel, leere ID fällt zurück', () => {
    const [a, b] = build(true).talks;
    expect(a?.key).toBe('L007');
    expect(a?.legacyKey).toBe('03.12.2026 · Anna Beispiel');
    expect(b?.key).toBe('10.12.2026 · Bernd Muster');
  });
  it('isTalkId', () => {
    expect(isTalkId('L007')).toBe(true);
    expect(isTalkId('l12')).toBe(true);
    expect(isTalkId('03.12.2026 · L1')).toBe(false);
  });
});

describe('findLectureRow mit ID', () => {
  const v = lectures(true);
  it('findet über die Spalte ID, auch klein geschrieben', () => {
    expect(findLectureRow(v, 'L007')).toBe(2);
    expect(findLectureRow(v, 'l007')).toBe(2);
  });
  it('unbekannte ID oder fehlende Spalte: null', () => {
    expect(findLectureRow(v, 'L099')).toBeNull();
    expect(findLectureRow(lectures(false), 'L007')).toBeNull();
  });
  it('alter Schlüssel funktioniert weiter', () => {
    expect(findLectureRow(v, '10.12.2026 · Bernd Muster')).toBe(3);
  });
  it('lectureChanges schreibt über die ID', () => {
    const r = lectureChanges(v, 'L007', { Status: 'fix' });
    expect(r?.row).toBe(2);
    expect(r?.cells.map((c) => c.col)).toEqual(['Status']);
  });
});

describe('Log und Berichte: ID oder alter Schlüssel', () => {
  const steps = [
    { Zeitpunkt: '01.11.2026', Talk: 'L007', Schritt: 'Raum/Zoom', Status: 'erledigt' },
    {
      Zeitpunkt: '02.11.2026',
      Talk: '03.12.2026 · Anna Beispiel',
      Schritt: 'Abstract',
      Status: 'erledigt',
    },
  ];
  it('beide Formen landen im Log des Talks', () => {
    const a = build(true, steps).talks[0];
    expect(a?.log.map((l) => l.step).sort()).toEqual(['Abstract', 'Raum/Zoom']);
  });
  it('ohne Spalte ID zählt der alte Schlüssel wie bisher', () => {
    const a = build(false, steps).talks[0];
    expect(a?.log.map((l) => l.step)).toEqual(['Abstract']);
  });
  it('Berichte: ID und alter Schlüssel', () => {
    const m = build(
      true,
      [],
      [{ Lecture: 'L007' }, { Lecture: '03.12.2026 · Anna Beispiel' }, { Lecture: 'L008' }],
    );
    expect(m.talks[0]?.reports).toHaveLength(2);
    expect(m.talks[1]?.reports).toHaveLength(0);
  });
  it('neue Schreibzeilen nutzen den Schlüssel (ID)', () => {
    const a = build(true).talks[0];
    const entry = { talk: a?.key ?? '', step: 'x', status: '', owner: '', note: '', by: '' };
    const row = stepLogRow(STEP_HEADERS, entry, TODAY);
    expect(row[STEP_HEADERS.indexOf('Talk')]).toBe('L007');
  });
});

describe('resolveTalk (Route)', () => {
  const talks = build(true).talks;
  it('ID, alter Schlüssel und kleingeschriebene ID öffnen denselben Talk', () => {
    expect(resolveTalk(talks, 'L007')?.key).toBe('L007');
    expect(resolveTalk(talks, '03.12.2026 · Anna Beispiel')?.key).toBe('L007');
    expect(resolveTalk(talks, 'l007')?.key).toBe('L007');
  });
  it('unbekannt oder leer: undefined', () => {
    expect(resolveTalk(talks, 'L999')).toBeUndefined();
    expect(resolveTalk(talks, undefined)).toBeUndefined();
  });
});

describe('nextTalkId', () => {
  it('höchste ID plus 1', () => {
    expect(nextTalkId(lectures(true))).toBe('L008');
  });
  it('ohne Spalte oder ohne IDs: L001', () => {
    expect(nextTalkId(lectures(false))).toBe('L001');
    expect(nextTalkId([])).toBe('L001');
    expect(nextTalkId(table(WITH_ID, [{ Datum: '01.01.2026' }]))).toBe('L001');
  });
  it('Lücken werden nicht gefüllt, ab L999 vierstellig', () => {
    expect(nextTalkId(table(WITH_ID, [{ ID: 'L001' }, { ID: 'L010' }, { ID: 'x' }]))).toBe('L011');
    expect(nextTalkId(table(WITH_ID, [{ ID: 'L999' }]))).toBe('L1000');
  });
});
