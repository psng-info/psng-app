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
    areas: [],
  };
};

const plan: AiPlan = {
  todo: [{ id: 'T01', set: { Status: 'erledigt' }, note: 'fertig', why: '' }],
  hr: [{ key: ANNA, set: { Buddy: 'Lea', 'Formular gesendet': 'TRUE' }, note: 'nett', why: '' }],
  talk: [{ key: 'L001', set: { Ort: 'Hörsaal' }, note: 'Raum steht', why: '' }],
  steps: [{ key: 'L001', step: 'Raum', status: 'erledigt', owner: '', note: '', why: '' }],
  new: [{ set: { 'To-do': 'Mate kaufen' }, why: '' }],
  reply: '',
};

describe('applyItems', () => {
  it('schreibt alle angehakten Einträge und nimmt alles wieder zurück', async () => {
    const f = sheets();
    const before = structuredClone(f.tabs);
    const res = await applyItems(f, buildPreview(plan, look(f)), ctx);

    expect(res.failed).toEqual([]);
    expect(res.partial).toEqual({});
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

  it('rollt geschriebene Felder sofort zurück, wenn die Notiz fehlschlägt, damit ein zweiter Versuch ohne Konflikt klappt', async () => {
    const f = sheets();
    let failTodoNote = true;
    let failHrNote = true;
    const origUpdate = f.updateCell.bind(f);
    const origAppend = f.append.bind(f);
    f.updateCell = (id, a1, v) => {
      if (failTodoNote && a1.startsWith("'To-dos'!E")) {
        return Promise.reject(new Error('Netz weg'));
      }
      return origUpdate(id, a1, v);
    };
    f.append = (id, range, values) => {
      if (failHrNote && range.startsWith('Notizen!')) {
        return Promise.reject(new Error('Netz weg'));
      }
      return origAppend(id, range, values);
    };

    const items = buildPreview(plan, look(f)).filter((i) => i.kind === 'todo' || i.kind === 'hr');
    const res = await applyItems(f, items, ctx);

    expect(res.done.size).toBe(0);
    expect(res.failed.map((x) => x.id)).toEqual(['todo:T01', `hr:${ANNA}`]);
    expect(res.reverts).toEqual([]);
    expect(res.partial).toEqual({});
    expect(row(f, 'To-dos')[2]).toBe('offen');
    expect(row(f, 'Kandidaten')[3]).toBe('');
    expect(row(f, 'Kandidaten')[4]).toBe('FALSE');

    failTodoNote = false;
    failHrNote = false;
    const retry = await applyItems(f, items, ctx);
    expect(retry.failed).toEqual([]);
    expect([...retry.done]).toEqual(['todo:T01', `hr:${ANNA}`]);
    expect(row(f, 'To-dos')[2]).toBe('erledigt');
    expect(row(f, 'To-dos')[4]).toContain('fertig');
    expect(row(f, 'Kandidaten')[3]).toBe('Lea');
    expect(row(f, 'Notizen')[3]).toBe('nett');
  });

  it('legt einen Notiz-Rest in partial ab, wenn Notiz und sofortiger Rollback scheitern, und der zweite Versuch schreibt nur die Notiz', async () => {
    const f = sheets();
    let breakWrites = false;
    const origUpdate = f.updateCell.bind(f);
    const origAppend = f.append.bind(f);
    f.updateCell = (id, a1, v) => {
      // Nach den initialen Feldänderungen scheitern Notiz-Schreiben und der sofortige Rollback.
      if (a1.startsWith("'To-dos'!E")) {
        breakWrites = true;
        return Promise.reject(new Error('offline'));
      }
      if (breakWrites) return Promise.reject(new Error('offline'));
      return origUpdate(id, a1, v);
    };
    f.append = (id, range, values) => {
      if (breakWrites && range.startsWith('Notizen!')) {
        return Promise.reject(new Error('offline'));
      }
      return origAppend(id, range, values);
    };

    const items = buildPreview(plan, look(f)).filter((i) => i.kind === 'todo' || i.kind === 'hr');
    const firstTodo = items[0]!;
    const res1 = await applyItems(f, [firstTodo], ctx);
    expect(res1.failed.map((x) => x.id)).toEqual(['todo:T01']);
    expect(res1.reverts).toHaveLength(1);
    expect(res1.partial['todo:T01']?.lines).toEqual([
      { col: 'Notiz', old: '', next: 'fertig', add: true },
    ]);

    // Jetzt auch HR mit fehlgeschlagener Notiz und fehlgeschlagenem Rollback testen.
    breakWrites = false;
    const hrItem = items[1]!;
    f.updateCell = (id, a1, v) => {
      if (breakWrites && a1.startsWith('Kandidaten!')) {
        return Promise.reject(new Error('offline'));
      }
      return origUpdate(id, a1, v);
    };
    f.append = (_id, range) => {
      if (range.startsWith('Notizen!')) {
        breakWrites = true;
        return Promise.reject(new Error('offline'));
      }
      return Promise.resolve(1);
    };
    const resHr = await applyItems(f, [hrItem], ctx);
    expect(resHr.failed.map((x) => x.id)).toEqual([`hr:${ANNA}`]);
    expect(resHr.reverts).toHaveLength(1);
    expect(resHr.partial[`hr:${ANNA}`]?.lines).toEqual([
      { col: 'Notiz', old: '', next: 'nett', add: true },
    ]);

    // Leitung wieder frei: mit den partial-Einträgen klappt der zweite Versuch ohne Konflikt.
    breakWrites = false;
    f.updateCell = origUpdate;
    f.append = origAppend;
    const res2 = await applyItems(
      f,
      [res1.partial['todo:T01']!, resHr.partial[`hr:${ANNA}`]!],
      ctx,
    );
    expect(res2.failed).toEqual([]);
    expect([...res2.done]).toEqual(['todo:T01', `hr:${ANNA}`]);
    expect(row(f, 'To-dos')[2]).toBe('erledigt');
    expect(row(f, 'To-dos')[4]).toContain('fertig');
    expect(row(f, 'Kandidaten')[3]).toBe('Lea');
    expect(row(f, 'Notizen')[3]).toBe('nett');

    await revertAll([...res1.reverts, ...resHr.reverts, ...res2.reverts])();
    expect(row(f, 'To-dos')[2]).toBe('offen');
    expect(row(f, 'To-dos')[4]).toBe('alt');
    expect(row(f, 'Kandidaten')[3]).toBe('');
    expect(row(f, 'Notizen', 1).join('')).toBe('');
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
