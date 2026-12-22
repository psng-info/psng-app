import { describe, expect, it } from 'vitest';
import { buildPreview, type Lookup } from './preview';
import { emptyPlan, type AiPlan, type Rec } from './plan';

const todos: Record<string, { title: string; raw: Rec }> = {
  T1: {
    title: 'Poster',
    raw: { Status: 'offen', Notiz: 'alt', Deadline: '02.12.2026', Owner: 'AB' },
  },
  T2: { title: 'Text', raw: { 'To-do': 'Text siehe https://x.org/a', Status: 'offen' } },
};

const look: Lookup = {
  todo: (id) => todos[id],
  person: (key) =>
    key === 'p-a'
      ? { name: 'Anna Alt', k: { 'Pipeline-Status': 'Review', Integriert: 'FALSE', Buddy: 'Meta' } }
      : undefined,
  talk: (key) => (key === 'k' ? { raw: { Status: 'angefragt', Ort: 'Aula' } } : undefined),
  owner: (name) => ({ anna: 'AB', ab: 'AB', ben: 'BC' })[name.toLowerCase()],
  areas: ['Verein', 'Team'],
};

describe('buildPreview', () => {
  it('zeigt nur echte Änderungen und verwirft Unbekanntes und Ungültiges', () => {
    const plan: AiPlan = {
      ...emptyPlan(),
      todo: [
        {
          id: 'T1',
          set: { Status: 'erledigt', Prio: 'Z', Deadline: '2.12.2026' },
          note: '',
          why: 'w',
        },
        { id: 'T9', set: { Status: 'erledigt' }, note: '', why: '' },
      ],
      hr: [
        { key: 'p-a', set: { Integriert: 'TRUE', 'Pipeline-Status': 'Review' }, note: '', why: '' },
        { key: 'p-a', set: { 'Pipeline-Status': 'Quatsch' }, note: '', why: '' },
      ],
      talk: [{ key: 'k', set: { Status: 'fix', Ort: 'Aula' }, note: '', why: '' }],
      steps: [
        { key: 'k', step: 'Raum/Zoom', status: 'erledigt', owner: '', note: '', why: '' },
        { key: 'zz', step: 'Raum/Zoom', status: 'erledigt', owner: '', note: '', why: '' },
      ],
    };
    const items = buildPreview(plan, look);
    expect(items.map((i) => i.id)).toEqual([
      'todo:T1',
      'hr:p-a',
      'hr:p-a',
      'talk:k',
      'step:k|Raum/Zoom',
    ]);
    expect(items[0]?.skipped).toEqual(['Prio: „Z“ ist nicht erlaubt.']);
    expect(items[0]?.lines).toEqual([{ col: 'Status', old: 'offen', next: 'erledigt' }]);
    expect(items[1]?.lines).toEqual([{ col: 'Integriert', old: '○', next: '✓' }]);
    // Nur Ungültiges: bleibt sichtbar, ist aber gesperrt.
    expect(items[2]).toMatchObject({ ok: false, lines: [] });
    expect(items[2]?.blocked).toContain('Pipeline-Status');
    expect(items[3]?.lines).toEqual([{ col: 'Status', old: 'angefragt', next: 'fix' }]);
  });

  it('neue To-dos: Regelverstoß sperrt den Eintrag, Abwahl überlebt eine Neuberechnung', () => {
    const plan = {
      ...emptyPlan(),
      new: [
        { set: { 'To-do': 'Gut', Prio: 'B' }, why: '' },
        { set: { 'To-do': 'Dringend', Prio: 'A' }, why: '' },
      ],
    };
    const first = buildPreview(plan, look);
    expect(first[0]?.ok).toBe(true);
    expect(first[1]?.blocked).toBe('Prio A braucht eine Deadline.');
    expect(first[1]?.ok).toBe(false);
    const unticked = first.map((i) => (i.id === 'new:gut' ? { ...i, ok: false } : i));
    const again = buildPreview(plan, look, unticked);
    expect(again[0]?.ok).toBe(false);
  });

  it('eine ungültige HR-Angabe verwirft weder die gültige noch die Notiz', () => {
    const set = { 'Pipeline-Status': 'Quatsch', Integriert: 'TRUE' };
    const plan = { ...emptyPlan(), hr: [{ key: 'p-a', set, note: 'War beim Weekly', why: '' }] };
    const [item] = buildPreview(plan, look);
    expect(item).toMatchObject({ kind: 'hr', ok: true, note: 'War beim Weekly' });
    expect(item && 'set' in item ? item.set : null).toEqual({ Integriert: true });
    expect(item?.lines).toContainEqual({
      col: 'Notiz',
      old: '',
      next: 'War beim Weekly',
      add: true,
    });
    expect(item?.skipped).toHaveLength(1);
  });

  it('überschreibt nie eine Zelle, die Claude nur gekürzt oder ohne Links gesehen hat', () => {
    const plan = {
      ...emptyPlan(),
      todo: [{ id: 'T2', set: { 'To-do': 'Text neu', Status: 'läuft' }, note: '', why: '' }],
    };
    const [item] = buildPreview(plan, look);
    expect(item && 'set' in item ? item.set : null).toEqual({ Status: 'läuft' });
    expect(item?.skipped[0]).toContain('Bitte direkt ändern');
  });

  it('Owner: mehrere werden einzeln aufgelöst, Unbekannte fallen einzeln weg', () => {
    const add = (Owner: string) =>
      buildPreview({ ...emptyPlan(), new: [{ set: { 'To-do': 'Neu', Owner }, why: '' }] }, look)[0];
    expect(add('Anna, Ben')).toMatchObject({ fields: { Owner: 'AB, BC' }, skipped: [] });
    expect(add('Anna und Ben')).toMatchObject({ fields: { Owner: 'AB, BC' }, skipped: [] });
    expect(add('Ben, Niemand')).toMatchObject({
      fields: { Owner: 'BC' },
      skipped: ['Owner: „Niemand“ ist nicht im Team.'],
    });
    const plan = {
      ...emptyPlan(),
      todo: [{ id: 'T1', set: { Owner: 'Anna, Ben' }, note: '', why: '' }],
    };
    expect(buildPreview(plan, look)[0]?.lines).toEqual([
      { col: 'Owner', old: 'AB', next: 'AB, BC' },
    ]);
  });

  it('Bereich: Schreibweise wie im Sheet, ohne Bereich ein Hinweis', () => {
    const add = (set: Rec) =>
      buildPreview(
        { ...emptyPlan(), new: [{ set: { 'To-do': 'Neu', ...set }, why: '' }] },
        look,
      )[0];
    expect(add({ Bereich: 'verein' })).toMatchObject({ fields: { Bereich: 'Verein' } });
    expect(add({ Bereich: 'verein' })?.hint).toBeUndefined();
    expect(add({})).toMatchObject({
      ok: true,
      hint: expect.stringContaining('Bereich fehlt') as string,
    });
  });

  it('Owner: Vorname wird Kürzel, Unbekannte werden gemeldet statt geschrieben', () => {
    const plan = {
      ...emptyPlan(),
      todo: [{ id: 'T1', set: { Owner: 'Ben' }, note: '', why: '' }],
      new: [{ set: { 'To-do': 'Neu', Prio: 'B', Owner: 'Niemand' }, why: '' }],
    };
    const [todo, neu] = buildPreview(plan, look);
    expect(todo?.lines).toEqual([{ col: 'Owner', old: 'AB', next: 'BC' }]);
    expect(neu).toMatchObject({ ok: true, skipped: ['Owner: „Niemand“ ist nicht im Team.'] });
    expect(neu && 'fields' in neu ? neu.fields : {}).not.toHaveProperty('Owner');
  });
});
