import { describe, expect, it } from 'vitest';
import { EMPTY_REPORT } from '@/domain/talks/report';
import {
  FORM_REPORT_HEADERS,
  oneTalk,
  STEP_HEADERS,
  stepOf,
  table,
  TODAY,
} from '@/domain/talks/test-helpers';
import { MemorySheets } from '../sheets/test-helpers';
import {
  clearReport,
  clearStepLog,
  createReport,
  logStep,
  revertLecture,
  updateLecture,
} from './talks';

const LHEAD = ['ID', 'Datum', 'Titel', 'Speaker', 'Status', 'Ort', 'TN gesamt'];
const KEY = '10.12.2026 · Bernd Muster';

function sheets(withId = true) {
  const head = withId ? LHEAD : LHEAD.slice(1);
  const rows = [
    ['L001', '03.12.2026', 'T1', 'Anna Beispiel', 'fix', '', ''],
    ['L002', '10.12.2026', 'T2', 'Bernd Muster', 'Idee', 'Raum 1', '5'],
  ].map((r) => (withId ? r : r.slice(1)));
  return new MemorySheets({
    Lectures: [head, ...rows],
    'Talk-Schritte': table(STEP_HEADERS, []),
    'Talk-Berichte': table(FORM_REPORT_HEADERS, []),
  });
}

const ENTRY = {
  talk: 'L002',
  step: 'Raum/Zoom',
  status: 'erledigt',
  owner: 'Eric',
  note: 'ok',
  by: 'Lennert',
};

describe('clearStepLog', () => {
  it('leert die angehängte Zeile, die Zeile bleibt als leere Zeile stehen', async () => {
    const f = sheets();
    const written = await logStep(f, ENTRY, TODAY);
    expect(f.tabs['Talk-Schritte']).toHaveLength(2);
    await clearStepLog(f, written);
    expect(f.tabs['Talk-Schritte']?.[1]?.every((c) => c === '')).toBe(true);
    expect(f.tabs['Talk-Schritte']).toHaveLength(2);
  });

  it('mit Formel-Anfang in der Notiz (Apostroph beim Schreiben)', async () => {
    const f = sheets();
    const written = await logStep(f, { ...ENTRY, note: '=1+1' }, TODAY);
    await clearStepLog(f, written);
    expect(f.tabs['Talk-Schritte']?.[1]?.every((c) => c === '')).toBe(true);
  });

  it('Zeile inzwischen geändert: conflict, nichts geschrieben', async () => {
    const f = sheets();
    const written = await logStep(f, ENTRY, TODAY);
    f.writes = [];
    (f.tabs['Talk-Schritte']?.[1] ?? [])[6] = 'anderer Text';
    await expect(clearStepLog(f, written)).rejects.toMatchObject({ kind: 'conflict' });
    expect(f.writes).toEqual([]);
  });

  it('Zeile nicht mehr da: conflict', async () => {
    const f = sheets();
    const written = await logStep(f, ENTRY, TODAY);
    f.tabs['Talk-Schritte'] = table(STEP_HEADERS, []);
    await expect(clearStepLog(f, written)).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('zwei gleiche Zeilen: die letzte wird geleert', async () => {
    const f = sheets();
    const written = await logStep(f, ENTRY, TODAY);
    await logStep(f, ENTRY, TODAY);
    await clearStepLog(f, written);
    expect(f.tabs['Talk-Schritte']?.[1]?.[1]).toBe('L002');
    expect(f.tabs['Talk-Schritte']?.[2]?.every((c) => c === '')).toBe(true);
  });

  it('die Schritt-Anzeige überspringt die geleerte Zeile, der vorige Stand gilt wieder', async () => {
    const f = sheets();
    const entry = { ...ENTRY, talk: KEY };
    await logStep(f, { ...entry, status: 'offen', note: '' }, new Date(2026, 10, 20));
    const written = await logStep(f, entry, TODAY);
    const talk = (): ReturnType<typeof oneTalk> =>
      oneTalk(
        { Datum: '10.12.2026', Speaker: 'Bernd Muster', Status: 'fix' },
        {
          steps: (f.tabs['Talk-Schritte'] ?? [])
            .slice(1)
            .map((r) => Object.fromEntries(STEP_HEADERS.map((h, i) => [h, r[i] ?? '']))),
        },
      );
    expect(stepOf(talk(), 'Raum/Zoom').status).toBe('done');
    await clearStepLog(f, written);
    const after = talk();
    expect(after.log).toHaveLength(1);
    expect(stepOf(after, 'Raum/Zoom').status).not.toBe('done');
  });
});

describe('clearReport', () => {
  const input = { ...EMPTY_REPORT, onsite: '13', good: '=HYPERLINK("x")' };
  const entry = { talk: 'L002', input: { ...EMPTY_REPORT }, by: 'Lennert' };

  it('leert die angehängte Berichtszeile', async () => {
    const f = sheets();
    const written = await createReport(f, { ...entry, input }, new Date(2026, 11, 6, 10, 0));
    expect(f.tabs['Talk-Berichte']).toHaveLength(2);
    await clearReport(f, written);
    expect(f.tabs['Talk-Berichte']?.[1]?.every((c) => c === '')).toBe(true);
  });

  it('Zeile geändert: conflict', async () => {
    const f = sheets();
    const written = await createReport(f, { ...entry, input }, new Date(2026, 11, 6, 10, 0));
    (f.tabs['Talk-Berichte']?.[1] ?? [])[1] = 'L003';
    await expect(clearReport(f, written)).rejects.toMatchObject({ kind: 'conflict' });
  });
});

describe('revertLecture', () => {
  it('schreibt die alten Werte zurück (nur die geänderten Zellen)', async () => {
    const f = sheets();
    const change = await updateLecture(f, 'L002', { Ort: 'Raum 9', Status: 'fix' });
    expect(change.cells).toEqual([
      { col: 'Ort', before: 'Raum 1', after: 'Raum 9' },
      { col: 'Status', before: 'Idee', after: 'fix' },
    ]);
    f.writes = [];
    await revertLecture(f, change);
    expect(f.tabs['Lectures']?.[2]).toEqual([
      'L002',
      '10.12.2026',
      'T2',
      'Bernd Muster',
      'Idee',
      'Raum 1',
      '5',
    ]);
    expect(f.writes).toHaveLength(2);
  });

  it('jemand hat dieselbe Zelle inzwischen geändert: conflict, nichts geschrieben', async () => {
    const f = sheets();
    const change = await updateLecture(f, 'L002', { Ort: 'Raum 9' });
    (f.tabs['Lectures']?.[2] ?? [])[5] = 'Raum 10';
    f.writes = [];
    await expect(revertLecture(f, change)).rejects.toMatchObject({ kind: 'conflict' });
    expect(f.writes).toEqual([]);
  });

  it('Zeile nicht mehr da: conflict', async () => {
    const f = sheets();
    const change = await updateLecture(f, 'L002', { Ort: 'Raum 9' });
    (f.tabs['Lectures']?.[2] ?? [])[0] = 'L099';
    await expect(revertLecture(f, change)).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('Datum in anderer Schreibweise gilt als unverändert', async () => {
    const f = sheets();
    const change = await updateLecture(f, 'L002', { Datum: '11.12.2026' });
    (f.tabs['Lectures']?.[2] ?? [])[1] = '11.12.26';
    await revertLecture(f, change);
    expect(f.tabs['Lectures']?.[2]?.[1]).toBe('10.12.2026');
  });

  it('ohne ID: neues Datum ändert den Schlüssel, Rückgängig findet die Zeile darüber', async () => {
    const f = sheets(false);
    const change = await updateLecture(f, KEY, { Datum: '17.12.2026' });
    expect(change.newKey).toBe('17.12.2026 · Bernd Muster');
    await revertLecture(f, change);
    expect(f.tabs['Lectures']?.[2]?.[0]).toBe('10.12.2026');
  });

  it('ohne Änderung: leere Zellenliste', async () => {
    const f = sheets();
    const change = await updateLecture(f, 'L002', { Ort: 'Raum 1' });
    expect(change.cells).toEqual([]);
  });
});
