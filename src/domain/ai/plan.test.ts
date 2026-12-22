import { describe, expect, it } from 'vitest';
import { HR_BOOL, HR_EDIT } from '@/domain/hr/edit';
import { STEPS } from '@/domain/talks/steps';
import { LECTURE_EDITABLE } from '@/domain/talks/write';
import { STEP_LOG_STATUS } from '@/domain/talks/write';
import { newTodoRow } from '@/domain/todos';
import {
  AI_MODELS,
  HR_BOOL_COLS,
  HR_SET_COLS,
  NEW_TODO_COLS,
  PLAN_SCHEMA,
  STEP_KEYS,
  STEP_STATUS,
  TALK_SET_COLS,
  buildUserPrompt,
  isCut,
  parsePlan,
  redactContact,
  sanitizeRequest,
} from './plan';

describe('Whitelists bleiben gleich zur App', () => {
  it('HR-Spalten', () => {
    // Notizen hängt die App an, darum steht die Spalte nicht in der Liste.
    expect([...HR_SET_COLS]).toEqual(HR_EDIT.filter((c) => c !== 'Kommentar'));
    expect([...HR_BOOL_COLS].sort()).toEqual([...HR_BOOL].sort());
  });
  it('Talk-Spalten und Schritte', () => {
    const direct = ['Abstract', 'YouTube-Link', 'Notizen'];
    expect([...TALK_SET_COLS]).toEqual(LECTURE_EDITABLE.filter((c) => !direct.includes(c)));
    expect([...STEP_KEYS]).toEqual(STEPS.map((s) => s.key));
    expect([...STEP_STATUS]).toEqual([...STEP_LOG_STATUS]);
  });
  it('neue To-dos: jede Spalte wird von newTodoRow übernommen', () => {
    const row = newTodoRow(
      [...NEW_TODO_COLS],
      { ID: 'T01', ...Object.fromEntries(NEW_TODO_COLS.map((c) => [c, 'x'])) },
      new Date(2026, 10, 26),
    );
    expect(row).toHaveLength(NEW_TODO_COLS.length);
  });
  it('Modelle: Haiku Standard, Sonnet gründlich', () => {
    expect(AI_MODELS).toEqual({ fast: 'claude-haiku-5-5', thorough: 'claude-sonnet-5-6' });
  });
});

describe('redactContact', () => {
  it('entfernt E-Mail, Telefon und Links, lässt Datum stehen', () => {
    const out = redactContact(
      'Mail an a.b@uni-x.de, Tel +49 170 1234567, https://x.org/y, am 30.10.2026',
    );
    expect(out).not.toMatch(/@|1234567|https/);
    expect(out).toContain('30.10.2026');
  });
  it('entfernt auch Links ohne https', () => {
    expect(redactContact('siehe www.x.org/y und HTTPS://x.org')).not.toMatch(/x\.org/i);
  });
  it('hält Datum mit Uhrzeit nicht für eine Telefonnummer', () => {
    const text = 'Treffen 26.11.2026 14:00, dann 03.12.2026 18:30';
    expect(redactContact(text)).toBe(text);
    expect(redactContact('ab 26.11.2026 0170 1234567')).not.toContain('1234567');
  });
  it('isCut erkennt gekürzte und bereinigte Zellen', () => {
    expect(isCut('kurz, am 26.11.2026 14:00')).toBe(false);
    expect(isCut('siehe https://x.org')).toBe(true);
    expect(isCut('a'.repeat(5000))).toBe(true);
  });
});

describe('sanitizeRequest', () => {
  const base = {
    mode: 'thorough',
    today: '26.11.2026',
    todos: [{ id: 'T1', note: 'Mail an x@y.de schreiben' }],
    people: [{ key: 'p-anna', note: 'ruft an: 0170 12345678' }],
    talks: [],
    free: ['Poster drucken'],
    context: {
      todos: [{ ID: 'T1', 'To-do': 'A', Link: 'https://geheim', Notiz: 'n' }],
      people: [
        {
          key: 'p-anna',
          Vorname: 'Anna',
          Nachname: 'Alt',
          'E-Mail': 'a@x.org',
          Handynummer: '0170',
          Kommentar: 'ok',
          'Pipeline-Status': 'Review',
        },
      ],
      talks: [],
      openTodos: [],
      ziele: [],
      bereiche: [],
      team: [],
    },
  };
  it('Bereiche und Team stehen im Prompt', () => {
    const context = { ...base.context, bereiche: ['Verein', 'Team'], team: ['Anna', 'Ben'] };
    const text = buildUserPrompt(sanitizeRequest({ ...base, context }));
    expect(text).toContain('Bereiche für To-dos: Verein | Team');
    expect(text).toContain('Owner von To-dos): Anna | Ben');
  });
  it('lässt eigene Texte unverändert', () => {
    const mail = `Von a@b.de, Tel 0170 1234567, https://x.de ${'x'.repeat(5000)}`;
    const r = sanitizeRequest({ ...base, free: [mail], extra: ['an a@b.de'] });
    expect(r.people[0]?.note).toBe('ruft an: 0170 12345678');
    expect(r.todos[0]?.note).toBe('Mail an x@y.de schreiben');
    expect(r.free).toEqual([mail]);
    expect(r.extra).toEqual(['an a@b.de']);
  });
  it('wirft Kontaktdaten und fremde Spalten aus den Sheets serverseitig raus', () => {
    const r = sanitizeRequest(base);
    const p = r.context.people[0] ?? {};
    expect(Object.keys(p).sort()).toEqual(['Pipeline-Status', 'Vorname', 'key']);
    expect(r.context.todos[0]).not.toHaveProperty('Link');
    expect(JSON.stringify(r)).not.toMatch(/Nachname|x\.org|geheim/);
    expect(r.mode).toBe('thorough');
  });
  it('Personen ohne eigene Notiz in der Anfrage fliegen aus dem Kontext', () => {
    const r = sanitizeRequest({ ...base, people: [] });
    expect(r.context.people).toEqual([]);
  });
  it('unbekannter Modus fällt auf fast, leere Anfrage wirft', () => {
    expect(sanitizeRequest({ ...base, mode: 'opus' }).mode).toBe('fast');
    expect(() => sanitizeRequest({ mode: 'fast', today: 'x' })).toThrow('Nichts vorgemerkt.');
    expect(() => sanitizeRequest('x')).toThrow();
  });
  it('kürzt zu viele Einträge', () => {
    const many = Array.from({ length: 100 }, (_, i) => `T${i}`);
    expect(sanitizeRequest({ ...base, free: many }).free).toHaveLength(20);
  });
  it('erlaubt wantReply, openTalks und openPeople (nur mit free), filtert fremde Spalten', () => {
    const r = sanitizeRequest({
      ...base,
      wantReply: true,
      context: {
        ...base.context,
        openTalks: [
          {
            key: 'L001',
            Datum: '01.02.2027',
            Titel: 'Psilocybin https://geheim',
            Status: 'fix',
            Ort: 'Hörsaal',
          },
        ],
        openPeople: [
          {
            key: 'P2',
            Vorname: 'Ben',
            Nachname: 'Geheim',
            'E-Mail': 'b@x.org',
            'Pipeline-Status': 'Review',
          },
        ],
      },
    });
    expect(r.wantReply).toBe(true);
    expect(r.context.openTalks).toEqual([
      {
        key: 'L001',
        Datum: '01.02.2027',
        Titel: 'Psilocybin [Link entfernt]',
        Status: 'fix',
      },
    ]);
    expect(r.context.openPeople).toEqual([
      { key: 'P2', Vorname: 'Ben', 'Pipeline-Status': 'Review' },
    ]);
    const prompt = buildUserPrompt(r);
    expect(prompt).toContain('Aktive Talks zum Zuordnen');
    expect(prompt).toContain('Schritte: Anfrage,');
    expect(prompt).toContain('Aktive Personen (HR, Vorname + Status) zum Zuordnen');
    expect(prompt).toContain('Antwort-Entwurf');

    const noFree = sanitizeRequest({
      ...base,
      wantReply: 'true',
      free: [],
      context: {
        ...base.context,
        openPeople: [{ key: 'P2', Vorname: 'Ben', 'Pipeline-Status': 'Review' }],
      },
    });
    expect(noFree.wantReply).toBe(false);
    expect(noFree.context.openPeople).toEqual([]);
  });

  it('Prompt enthält Notizen, aber keinen Nachnamen', () => {
    const text = buildUserPrompt(sanitizeRequest(base));
    expect(text).toContain('Poster drucken');
    expect(text).not.toContain('Alt');
  });
});

describe('parsePlan', () => {
  it('nimmt Paar-Listen, filtert Spalten, Schritte und kaputte Einträge', () => {
    const plan = parsePlan({
      todo: [
        {
          id: 'T1',
          set: [
            { col: 'Status', value: 'erledigt' },
            { col: 'ID', value: 'T9' },
          ],
          why: 'x',
        },
        { id: 'T2', set: [{ col: 'Link', value: 'x' }], why: '' },
        null,
      ],
      hr: [
        {
          key: 'p-a',
          set: [
            { col: 'Integriert', value: 'ja' },
            { col: 'E-Mail', value: 'x@y.de' },
          ],
          why: '',
        },
      ],
      new: [
        {
          set: [
            { col: 'To-do', value: 'Neu' },
            { col: 'Prio', value: 'B' },
          ],
          why: '',
        },
        { set: [], why: '' },
      ],
      talk: [{ key: 'k', set: { Status: 'fix', Speaker: 'X' }, why: '' }],
      steps: [
        { key: 'k', step: 'Raum/Zoom', status: 'erledigt', owner: '', note: '', why: '' },
        { key: 'k', step: 'Unbekannt', status: 'erledigt', owner: '', note: '', why: '' },
      ],
    });
    expect(plan.todo).toEqual([{ id: 'T1', set: { Status: 'erledigt' }, note: '', why: 'x' }]);
    expect(plan.hr[0]?.set).toEqual({ Integriert: 'TRUE' });
    expect(plan.new).toHaveLength(1);
    expect(plan.talk[0]?.set).toEqual({ Status: 'fix' });
    expect(plan.steps).toHaveLength(1);
  });
  it('Notizspalten und Platzhalter landen nie in einer Zelle', () => {
    const plan = parsePlan({
      todo: [{ id: 'T1', set: { Notiz: 'weg', 'To-do': 'Siehe [Link entfernt]' }, note: 'neu' }],
      hr: [{ key: 'P1', set: { Kommentar: 'weg' }, note: 'War da' }],
      talk: [{ key: 'k', set: { 'YouTube-Link': 'x', Notizen: 'weg' }, note: 'Zoom' }],
    });
    expect(plan.todo[0]).toMatchObject({ set: {}, note: 'neu' });
    expect(plan.hr[0]).toMatchObject({ set: {}, note: 'War da' });
    expect(plan.talk[0]).toMatchObject({ set: {}, note: 'Zoom' });
  });
  it('mehrere Einträge zur selben Person werden einer', () => {
    const plan = parsePlan({
      hr: [
        { key: 'P1', set: { Integriert: 'ja' }, note: 'eins', why: '' },
        { key: 'P1', set: {}, note: 'zwei', why: '' },
      ],
    });
    expect(plan.hr).toHaveLength(1);
    expect(plan.hr[0]?.note).toMatch(/eins[\s\S]*zwei/);
  });
  it('übernimmt reply, Müll ergibt leeren Plan', () => {
    expect(parsePlan({ reply: '  Hallo! Mail an a@b.de  ' }).reply).toBe('Hallo! Mail an a@b.de');
    expect(parsePlan('x')).toEqual({
      todo: [],
      hr: [],
      new: [],
      talk: [],
      steps: [],
      reply: '',
    });
  });
});

describe('PLAN_SCHEMA', () => {
  it('ist für strukturierte Ausgabe geeignet: überall additionalProperties false, alle Felder required', () => {
    const walk = (n: unknown): void => {
      if (!n || typeof n !== 'object') return;
      const o = n as Record<string, unknown>;
      if (o['type'] === 'object') {
        expect(o['additionalProperties']).toBe(false);
        expect([...(o['required'] as string[])].sort()).toEqual(
          Object.keys(o['properties'] as object).sort(),
        );
      }
      Object.values(o).forEach(walk);
    };
    walk(PLAN_SCHEMA);
  });
});
