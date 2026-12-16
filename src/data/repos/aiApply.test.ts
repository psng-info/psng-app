import { describe, expect, it } from 'vitest';
import { buildPreview, type Lookup } from '@/domain/ai/preview';
import type { AiPlan } from '@/domain/ai/plan';
import { TODAY } from '@/domain/hr/test-helpers';
import { MemorySheets } from '../sheets/test-helpers';
import { applyItems, revertAll } from './aiApply';

const TODO_HEAD = ['ID', 'To-do', 'Status', 'Owner', 'Notiz', 'Erledigt', 'Geändert', 'Erfasst'];
const HR_HEAD = ['Vorname', 'Nachname', 'Pipeline-Status', 'Buddy', 'Formular gesendet'];
const LECTURE_HEAD = ['ID', 'Datum', 'Speaker', 'Ort', 'Notizen'];
const ctx = { today: TODAY, by: 'Lea Kern', von: 'Lea' };
const ANNA = 'anna alt';

function sheets() {
  return new MemorySheets({
    'To-dos': [TODO_HEAD, ['T01', 'Flyer bauen', 'offen', 'LK', 'alt', '', '', '']],
    Kandidaten: [HR_HEAD, ['Anna', 'Alt', 'Review', '', 'FALSE']],
    Notizen: [['Datum', 'Person', 'Quelle', 'Notiz', 'Von']],
    Lectures: [LECTURE_HEAD, ['L001', '01.02.2027', 'Dr. Beispiel', '', 'früher']],
    'Talk-Schritte': [['Zeitpunkt', 'Talk', 'Schritt', 'Status', 'Owner', 'Von', 'Notiz']],
  });
}

const row = (f: MemorySheets, tab: string, i = 1): string[] =>
  (f.tabs[tab]?.[i] ?? []).map((v) => String(v ?? ''));

const look = (f: MemorySheets): Lookup => {
  const rec = (tab: string) =>
    Object.fromEntries((f.tabs[tab]?.[0] ?? []).map((h, c) => [String(h), row(f, tab)[c] ?? '']));
  return {
    todo: () => ({ title: 'Flyer bauen', raw: rec('To-dos') }),
    person: () => ({ name: 'Anna Alt', k: rec('Kandidaten') }),
    talk: () => ({ raw: rec('Lectures') }),
    owner: (n) => n,
  };
};

const plan: AiPlan = {
  todo: [{ id: 'T01', set: { Status: 'erledigt' }, note: 'fertig', why: '' }],
  hr: [{ key: ANNA, set: { Buddy: 'Lea', 'Formular gesendet': 'TRUE' }, note: 'nett', why: '' }],
  talk: [{ key: 'L001', set: { Ort: 'Hörsaal' }, note: 'Raum steht', why: '' }],
  steps: [{ key: 'L001', step: 'Raum', status: 'erledigt', owner: '', note: '', why: '' }],
  new: [{ set: { 'To-do': 'Mate kaufen' }, why: '' }],
};

describe('applyItems', () => {
  it('schreibt alle angehakten Einträge und nimmt alles wieder zurück', async () => {
    const f = sheets();
    const before = structuredClone(f.tabs);
    const res = await applyItems(f, buildPreview(plan, look(f)), ctx);

    expect(res.failed).toEqual([]);
    expect(res.done.size).toBe(5);
    expect(row(f, 'To-dos')[2]).toBe('erledigt');
    expect(row(f, 'To-dos')[4]).toContain('alt');
    expect(row(f, 'To-dos')[4]).toContain('fertig');
    expect(row(f, 'To-dos', 2)[1]).toBe('Mate kaufen');
    expect(row(f, 'Kandidaten')[3]).toBe('Lea');
    expect(row(f, 'Kandidaten')[4]).toBe('TRUE');
    expect(row(f, 'Notizen')[3]).toBe('nett');
    expect(row(f, 'Lectures')[3]).toBe('Hörsaal');
    expect(row(f, 'Lectures')[4]).toContain('früher');
    expect(row(f, 'Lectures')[4]).toContain('Raum steht');
    expect(row(f, 'Talk-Schritte')[2]).toBe('Raum');

    await revertAll(res.reverts)();
    for (const tab of ['To-dos', 'Kandidaten', 'Lectures']) {
      expect(row(f, tab)).toEqual(before[tab]?.[1]);
    }
    for (const [tab, i] of [
      ['To-dos', 2],
      ['Notizen', 1],
      ['Talk-Schritte', 1],
    ] as const) {
      expect(row(f, tab, i).every((v) => v === '')).toBe(true);
    }
  });

  it('lässt abgewählte Einträge aus', async () => {
    const f = sheets();
    const items = buildPreview(plan, look(f)).map((i) => ({ ...i, ok: i.kind === 'new' }));
    const res = await applyItems(f, items, ctx);
    expect([...res.done]).toEqual(['new:mate kaufen']);
    expect(row(f, 'To-dos')[2]).toBe('offen');
    expect(row(f, 'Notizen', 1).join('')).toBe('');
  });

  it('überschreibt nichts, was inzwischen geändert wurde, und macht mit dem Rest weiter', async () => {
    const f = sheets();
    const items = buildPreview(plan, look(f));
    f.tabs['To-dos']![1]![2] = 'wartet';
    f.tabs['Kandidaten']![1]![3] = 'Ben';
    f.tabs['Lectures']![1]![3] = 'Aula';
    const res = await applyItems(f, items, ctx);

    expect(res.failed.map((x) => x.id)).toEqual(['todo:T01', `hr:${ANNA}`, 'talk:L001']);
    expect(row(f, 'To-dos')[2]).toBe('wartet');
    expect(row(f, 'To-dos')[4]).toBe('alt');
    expect(row(f, 'Kandidaten')[3]).toBe('Ben');
    expect(row(f, 'Kandidaten')[4]).toBe('FALSE');
    expect(row(f, 'Notizen', 1).join('')).toBe('');
    expect(row(f, 'Lectures')[4]).toBe('früher');
    expect([...res.done]).toEqual(['step:L001|Raum', 'new:mate kaufen']);
  });
});

describe('revertAll', () => {
  it('versucht bei einem zweiten Anlauf nur, was offen blieb', async () => {
    const calls: string[] = [];
    let broken = true;
    const undo = revertAll([
      () => Promise.resolve(void calls.push('a')),
      () => {
        if (broken) return Promise.reject(new Error('offline'));
        calls.push('b');
        return Promise.resolve();
      },
    ]);
    await expect(undo()).rejects.toThrow('offline');
    broken = false;
    await undo();
    expect(calls).toEqual(['a', 'b']);
  });
});
