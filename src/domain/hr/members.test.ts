import { describe, expect, it } from 'vitest';
import { isMember, memberNames } from './members';
import { buildPeople } from './model';
import { progress } from './steps';
import { raw, TODAY } from './test-helpers';

const MEMBERS = [[], ['Vorname', 'Nachname'], ['Ada ', 'Berg'], ['Emil', 'Sandoval'], ['Nur', '']];
const person = (k: Record<string, string>, members = MEMBERS) => {
  const p = buildPeople(raw([k], { members }), TODAY)[0];
  if (!p) throw new Error('keine Person');
  return p;
};
const tags = (p: ReturnType<typeof person>) => p.flags.map((f) => f.tag);

describe('memberNames', () => {
  it('findet die Kopfzeile, auch wenn sie nicht oben steht', () => {
    const m = memberNames(MEMBERS);
    expect(m.size).toBe(2);
    expect(isMember(m, 'ada  Berg')).toBe(true);
    expect(isMember(m, 'Emil (Emmo) Sandoval')).toBe(true);
    expect(isMember(m, 'Ada Tal')).toBe(false);
    expect(memberNames([['x']]).size).toBe(0);
  });
});

describe('Person steht in Members', () => {
  const ada = { Vorname: 'Ada', Nachname: 'Berg', Wiedervorlage: '16.11.2026' };
  it('Core ohne Haken und mit alter Wiedervorlage: kein Handlungsbedarf, Checkliste fertig', () => {
    const p = person({ ...ada, 'Pipeline-Status': 'Core', 'Team-Entscheidung': 'TRUE' });
    expect(p.flags).toEqual([]);
    expect(progress(p).text).toBe('Fertig integriert als Core');
  });
  it('Status noch in der Pipeline: genau ein Hinweis, den Status nachzuziehen', () => {
    const p = person({ ...ada, 'Pipeline-Status': 'Review', Deadline: '01.11.2026' });
    expect(tags(p)).toEqual(['Status']);
  });
  it('Pool und Pause: normale Regeln, zum Beispiel für Ehemalige', () => {
    expect(tags(person({ ...ada, 'Pipeline-Status': 'Pool' }))).toEqual(['Wiedervorlage']);
  });
  it('noch nicht in Members: Integration bleibt offen, ohne Wiedervorlage', () => {
    const p = person({ ...ada, 'Pipeline-Status': 'Core' }, []);
    expect(tags(p)).toEqual(['Integration']);
    expect(progress(p).mode).toBe('run');
  });
});
