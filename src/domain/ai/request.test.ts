import { describe, expect, it } from 'vitest';
import hr from '../../../tests/fixtures/hr.json';
import talks from '../../../tests/fixtures/talks.json';
import todos from '../../../tests/fixtures/todos.json';
import { buildPeople } from '@/domain/hr';
import { makePerson } from '@/domain/people';
import { buildTalksModel } from '@/domain/talks/model';
import { parseTodos } from '@/domain/todos';
import { emptyQueue, setNote } from './queue';
import { buildRequest } from './request';
import { emptyPlan, sanitizeRequest } from './plan';

const today = new Date(2026, 10, 26);

describe('buildRequest aus Demo-Fixtures', () => {
  const data = {
    todos: parseTodos(todos.todos, today),
    people: buildPeople(hr, today),
    talks: buildTalksModel(talks, today).talks,
    team: [
      makePerson({ name: 'Anna Alt', kuerzel: 'AA', emails: ['anna@example.org'] }),
      makePerson({ name: 'Ben Beispiel', kuerzel: 'BB' }),
      makePerson({ name: 'Ben Muster', kuerzel: 'BM' }),
    ],
  };
  const person = data.people.find((p) => p.editable);
  const talk = data.talks[0];

  it('Personen: nur Schlüssel, Vorname und Pipeline-Felder, keine Kontaktdaten', () => {
    expect(person && talk).toBeTruthy();
    let q = setNote(emptyQueue(), 'people', person?.key ?? '', 'Hat sich gemeldet');
    q = setNote(q, 'todos', data.todos[0]?.id ?? '', 'läuft');
    q = setNote(q, 'talks', talk?.key ?? '', 'Zoom steht');
    const { request: req } = buildRequest(q, data, { mode: 'fast', today });
    const keys = new Set(req.context.people.flatMap((r) => Object.keys(r)));
    for (const bad of ['Nachname', 'E-Mail', 'Handynummer', 'Telefon', 'Link']) {
      expect(keys.has(bad)).toBe(false);
    }
    expect(req.context.people[0]?.['Vorname']).toBeTruthy();
    expect(req.context.talks[0]?.['Schritte']).toContain(':');
    expect(req.today).toBe('26.11.2026');
    // Der Server filtert noch einmal und ändert dabei nichts Wesentliches.
    const again = sanitizeRequest(JSON.parse(JSON.stringify(req)));
    expect(again.people).toEqual(req.people);
    expect(JSON.stringify(req)).not.toMatch(/@/);
  });

  it('gibt Bereiche und das Team mit, vom Team nur Vornamen', () => {
    const { request } = buildRequest({ ...emptyQueue(), free: ['Neu'] }, data, {
      mode: 'fast',
      today,
    });
    expect(request.context.team).toEqual(['Anna', 'BB', 'BM']);
    expect(request.context.bereiche).toContain('Lectures');
    expect(sanitizeRequest(request).context.bereiche).toEqual(request.context.bereiche);
  });

  it('ignoriert vorgemerkte IDs, die es nicht mehr gibt', () => {
    const q = setNote(emptyQueue(), 'todos', 'T9999', 'x');
    expect(buildRequest(q, data, { mode: 'fast', today }).request.todos).toEqual([]);
  });

  it('der echte Schlüssel (voller Name) bleibt im Browser, die Antwort wird zurück übersetzt', () => {
    const key = person?.key ?? '';
    const q = setNote(emptyQueue(), 'people', key, 'Hat sich gemeldet');
    const change = (k: string) => ({ key: k, set: {}, note: 'n', why: '' });
    const { request, restore } = buildRequest(q, data, {
      mode: 'fast',
      today,
      previous: { ...emptyPlan(), hr: [change(key), change('p-fremd')] },
    });
    expect(key).not.toBe('');
    expect(JSON.stringify(request)).not.toContain(key);
    expect(request.people[0]?.key).toBe('P1');
    expect(request.context.people[0]?.['key']).toBe('P1');
    expect(request.previous?.hr.map((c) => c.key)).toEqual(['P1']);
    const back = restore({ ...emptyPlan(), hr: [change('P1'), change('P7')] });
    expect(back.hr.map((c) => c.key)).toEqual([key]);
  });

  it('ohne freie Eingaben bleiben openTalks und openPeople leer; wantReply Standard false', () => {
    const q = setNote(emptyQueue(), 'todos', data.todos[0]?.id ?? '', 'läuft');
    const { request } = buildRequest(q, data, { mode: 'fast', today });
    expect(request.wantReply).toBe(false);
    expect(request.context.openTalks).toEqual([]);
    expect(request.context.openPeople).toEqual([]);
  });

  it('mit freien Eingaben gehen aktive openTalks und openPeople (mit Decknamen) mit und werden zurück übersetzt', () => {
    const queuedPerson = data.people.find((p) => p.editable && p.active);
    const otherActive = data.people.find(
      (p) => p.editable && p.active && p.key !== queuedPerson?.key,
    );
    const closedPerson = data.people.find((p) => p.status === 'Abgesagt');
    const queuedTalk = data.talks.find((t) => t.status.toLowerCase() !== 'abgesagt');
    const cancelledTalk = { ...data.talks[0]!, key: 'L999', status: 'abgesagt' };
    expect(queuedPerson && otherActive && closedPerson && queuedTalk).toBeTruthy();

    let q = setNote(emptyQueue(), 'people', queuedPerson!.key, 'Notiz');
    q = setNote(q, 'talks', queuedTalk!.key, 'Update');
    q = { ...q, free: ['Rückmeldung von ' + otherActive!.name.split(' ')[0]] };

    const { request, restore } = buildRequest(
      q,
      { ...data, talks: [...data.talks, cancelledTalk] },
      { mode: 'fast', today, wantReply: true },
    );

    expect(request.wantReply).toBe(true);
    expect(request.people[0]?.key).toBe('P1');
    const openEntry = request.context.openPeople.find(
      (r) => r['Vorname'] === (otherActive!.k['Vorname'] ?? otherActive!.name.split(' ')[0]),
    );
    expect(openEntry).toBeTruthy();
    expect(Object.keys(openEntry!).sort()).toEqual(['Pipeline-Status', 'Vorname', 'key']);
    expect(request.context.openPeople.some((r) => r['Pipeline-Status'] === 'Abgesagt')).toBe(false);
    expect(
      request.context.openPeople.some((r) => r['Vorname'] === queuedPerson!.k['Vorname']),
    ).toBe(false);
    expect(request.context.openTalks.some((t) => t['key'] === queuedTalk!.key)).toBe(false);
    expect(request.context.openTalks.some((t) => t['key'] === 'L999')).toBe(false);
    expect(JSON.stringify(request)).not.toContain(queuedPerson!.key);
    expect(JSON.stringify(request)).not.toContain(otherActive!.key);
    expect(JSON.stringify(request)).not.toMatch(/@/);

    const restored = restore({
      ...emptyPlan(),
      hr: [
        { key: 'P1', set: {}, note: 'a', why: '' },
        { key: openEntry!['key']!, set: {}, note: 'b', why: '' },
      ],
    });
    expect(restored.hr.map((c) => c.key)).toEqual([queuedPerson!.key, otherActive!.key]);
  });
});
