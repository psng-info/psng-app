import { describe, expect, it } from 'vitest';
import { buildPeople } from '@/domain/hr';
import { raw, TODAY } from '@/domain/hr/test-helpers';
import { MemorySheets } from '../sheets/test-helpers';
import { addCandidateNote, clearCandidateNote, revertCandidate, writeCandidate } from './hr';

const HEAD = [
  'Vorname',
  'Nachname',
  'Pipeline-Status',
  'E-Mail',
  'Buddy',
  '1:1 am',
  'Formular gesendet',
];

function sheets() {
  return new MemorySheets({
    Kandidaten: [
      HEAD,
      ['Anna', 'Alt', 'Neu eingegangen', 'a@x.org', '', '', 'FALSE'],
      ['Ben', 'Bunt', 'Review', 'b@x.org', 'Meta', '', ''],
    ],
    Notizen: [['Datum', 'Person', 'Quelle', 'Notiz', 'Von']],
  });
}

describe('revertCandidate', () => {
  it('schreibt die alten Werte zurück, Haken als TRUE/FALSE', async () => {
    const f = sheets();
    const change = await writeCandidate(f, 'Anna Alt', {
      'Pipeline-Status': 'Review',
      'Formular gesendet': true,
    });
    expect(change?.cells).toEqual([
      { col: 'Pipeline-Status', before: 'Neu eingegangen', after: 'Review' },
      { col: 'Formular gesendet', before: 'FALSE', after: true },
    ]);
    expect(f.tabs['Kandidaten']?.[1]?.[6]).toBe('TRUE');
    f.writes = [];
    if (change) await revertCandidate(f, change);
    expect(f.tabs['Kandidaten']?.[1]).toEqual([
      'Anna',
      'Alt',
      'Neu eingegangen',
      'a@x.org',
      '',
      '',
      'FALSE',
    ]);
    expect(f.writes).toEqual([
      ['Kandidaten!C2', 'Neu eingegangen'],
      ['Kandidaten!G2', false],
    ]);
  });

  it('Haken, der vorher leer war, wird wieder leer', async () => {
    const f = sheets();
    const change = await writeCandidate(f, 'Ben Bunt', { 'Formular gesendet': true });
    if (change) await revertCandidate(f, change);
    expect(f.tabs['Kandidaten']?.[2]?.[6]).toBe('');
  });

  it('Datum: andere Schreibweise im Sheet zählt als unverändert, altes Datum kommt zurück', async () => {
    const f = sheets();
    (f.tabs['Kandidaten']?.[1] ?? [])[5] = '1.12.26';
    const change = await writeCandidate(f, 'Anna Alt', { '1:1 am': '10.12.2026' });
    (f.tabs['Kandidaten']?.[1] ?? [])[5] = '10.12.26';
    if (change) await revertCandidate(f, change);
    expect(f.tabs['Kandidaten']?.[1]?.[5]).toBe('1.12.26');
  });

  it('Zelle inzwischen anders: conflict, nichts geschrieben', async () => {
    const f = sheets();
    const change = await writeCandidate(f, 'Anna Alt', { Buddy: 'Eric' });
    (f.tabs['Kandidaten']?.[1] ?? [])[4] = 'Jemand anders';
    f.writes = [];
    await expect(revertCandidate(f, change!)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'Inzwischen im Sheet geändert. Nicht rückgängig gemacht.',
    });
    expect(f.writes).toEqual([]);
  });

  it('eine von mehreren Zellen geändert: conflict, auch die anderen bleiben', async () => {
    const f = sheets();
    const change = await writeCandidate(f, 'Anna Alt', {
      Buddy: 'Eric',
      'Formular gesendet': true,
    });
    (f.tabs['Kandidaten']?.[1] ?? [])[6] = 'FALSE';
    f.writes = [];
    await expect(revertCandidate(f, change!)).rejects.toMatchObject({ kind: 'conflict' });
    expect(f.writes).toEqual([]);
    expect(f.tabs['Kandidaten']?.[1]?.[4]).toBe('Eric');
  });

  it('Person nicht mehr da: row_missing', async () => {
    const f = sheets();
    const change = await writeCandidate(f, 'Anna Alt', { Buddy: 'Eric' });
    (f.tabs['Kandidaten']?.[1] ?? [])[0] = 'Anja';
    await expect(revertCandidate(f, change!)).rejects.toMatchObject({ kind: 'row_missing' });
  });

  it('nichts zu schreiben: kein Eintrag', async () => {
    expect(await writeCandidate(sheets(), 'Anna Alt', {})).toBeNull();
  });
});

describe('clearCandidateNote', () => {
  const NOTE = {
    person: 'Ben Bunt',
    text: 'Hat zugesagt.',
    von: 'Lennert',
    today: new Date(2026, 11, 6),
  };

  it('leert die angehängte Zeile, andere Notizen bleiben', async () => {
    const f = sheets();
    f.tabs['Notizen']?.push(['01.12.2026', 'Ben Bunt', 'Orga-App', 'Alt', 'Eric']);
    const written = await addCandidateNote(f, NOTE);
    await clearCandidateNote(f, written!);
    expect(f.tabs['Notizen']?.[1]).toEqual(['01.12.2026', 'Ben Bunt', 'Orga-App', 'Alt', 'Eric']);
    expect(f.tabs['Notizen']?.[2]?.every((c) => c === '')).toBe(true);
  });

  it('Notiz inzwischen bearbeitet: conflict', async () => {
    const f = sheets();
    const written = await addCandidateNote(f, NOTE);
    (f.tabs['Notizen']?.[1] ?? [])[3] = 'Bearbeitet';
    await expect(clearCandidateNote(f, written!)).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('geleerte Zeile fällt in der Anzeige weg, Person hat wieder keine Notiz', async () => {
    const f = sheets();
    const written = await addCandidateNote(f, NOTE);
    const people = () =>
      buildPeople(
        raw([{ Vorname: 'Ben', Nachname: 'Bunt', 'Pipeline-Status': 'Review' }], {
          notizen: f.tabs['Notizen'] ?? [],
        }),
        TODAY,
      );
    expect(people()[0]?.notes).toHaveLength(1);
    await clearCandidateNote(f, written!);
    expect(people()[0]?.notes).toHaveLength(0);
  });
});
