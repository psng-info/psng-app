import { describe, expect, it } from 'vitest';
import { flagsOf, type FlagInput } from './flags';
import { TODAY } from './test-helpers';

const D = (d: number, m = 11, y = 2026) => new Date(y, m - 1, d);
const base = (o: Partial<FlagInput> = {}): FlagInput => ({
  k: {},
  status: 'Warte auf Termin',
  isAbbruch: false,
  active: true,
  member: false,
  last: D(25),
  dl: null,
  wv: null,
  ...o,
});
const tags = (p: FlagInput) => flagsOf(p, TODAY).map((f) => `${f.lvl}:${f.tag}`);

describe('flagsOf', () => {
  it('Deadline überfällig: crit mit Tagen', () => {
    const f = flagsOf(base({ dl: D(19) }), TODAY);
    expect(f[0]).toEqual({ lvl: 'crit', tag: 'Überfällig', why: 'Deadline 19.11., 7 Tage drüber' });
    expect(flagsOf(base({ dl: D(25) }), TODAY)[0]?.why).toBe('Deadline 25.11., 1 Tag drüber');
  });
  it('Deadline in 0 bis 7 Tagen: ruhiger Hinweis, noch nicht rot', () => {
    expect(flagsOf(base({ dl: D(26) }), TODAY)[0]).toMatchObject({
      lvl: 'info',
      why: 'Deadline heute',
    });
    expect(flagsOf(base({ dl: D(28) }), TODAY)[0]).toMatchObject({
      lvl: 'info',
      why: 'Deadline 28.11., in 2 Tagen',
    });
    expect(flagsOf(base({ dl: D(29) }), TODAY)[0]?.lvl).toBe('info');
    expect(flagsOf(base({ dl: D(27) }), TODAY)[0]?.why).toBe('Deadline 27.11., in 1 Tag');
    expect(tags(base({ dl: D(4, 12) }))).toEqual([]);
  });
  it('Follow-up bei Warte auf Termin ab 4 Tagen, nie rot', () => {
    expect(tags(base({ last: D(23) }))).toEqual([]);
    expect(tags(base({ last: D(22) }))).toEqual(['info:Follow-up']);
    expect(tags(base({ last: D(18) }))).toEqual(['info:Follow-up']);
  });
  it('Kontakt: Hinweis erst ab 14 Tagen oder ohne Datum', () => {
    const s = { status: '1:1 geführt' };
    expect(tags(base({ ...s, last: D(13) }))).toEqual([]);
    expect(tags(base({ ...s, last: D(12) }))).toEqual(['info:Kontakt']);
    expect(tags(base({ ...s, last: D(1, 10) }))).toEqual(['info:Kontakt']);
    expect(flagsOf(base({ ...s, last: null }), TODAY)[0]?.why).toBe(
      'Kein letzter Kontakt eingetragen',
    );
  });
  it('Check-in bei Probeaufgabe: Check-in sonst 1:1 als Bezug, ab 11 Tagen', () => {
    const s = { status: 'Probeaufgabe läuft' };
    expect(tags(base({ ...s, k: { 'Letzter Check-in': '16.11.2026' } }))).toEqual([]);
    expect(tags(base({ ...s, k: { 'Letzter Check-in': '15.11.2026' } }))).toEqual([
      'info:Check-in',
    ]);
    expect(tags(base({ ...s, k: { '1:1 am': '01.11.2026' } }))).toEqual(['info:Check-in']);
    expect(tags(base({ ...s, k: {} }))).toEqual([]);
  });
  it('Review ohne Team-Entscheidung: Weekly', () => {
    expect(tags(base({ status: 'Review' }))).toEqual(['info:Weekly']);
    expect(tags(base({ status: 'Review', k: { 'Team-Entscheidung': 'TRUE' } }))).toEqual([
      'info:Rückmeldung',
    ]);
  });
  it('Rückmeldung: Entscheidung ohne Benachrichtigung, auch für abgeschlossene, nie für Abbrüche', () => {
    const k = { 'Team-Entscheidung': 'TRUE', Benachrichtigt: 'FALSE', Integriert: 'TRUE' };
    expect(tags(base({ status: 'Core', active: false, k }))).toEqual(['info:Rückmeldung']);
    expect(tags(base({ status: 'Abbruch', active: false, isAbbruch: true, k }))).toEqual([]);
  });
  it('Integration offen bei Core und Helper, auch abgeschlossen', () => {
    expect(tags(base({ status: 'Helper', active: false }))).toEqual(['info:Integration']);
    expect(tags(base({ status: 'Core', active: false, k: { Integriert: 'TRUE' } }))).toEqual([]);
    expect(tags(base({ status: 'Pause', active: false }))).toEqual([]);
  });
  it('Wiedervorlage feuert auch für abgeschlossene: überfällig crit, heute und ≤7 Tage info', () => {
    const c = { status: 'Pool', active: false };
    expect(flagsOf(base({ ...c, wv: D(17) }), TODAY)[0]).toEqual({
      lvl: 'crit',
      tag: 'Wiedervorlage',
      why: 'Wiedervorlage fällig seit 17.11.',
    });
    expect(flagsOf(base({ ...c, wv: D(3, 12) }), TODAY)[0]).toMatchObject({
      lvl: 'info',
      why: 'Wiedervorlage 03.12., in 7 Tagen',
    });
    expect(flagsOf(base({ ...c, wv: D(26) }), TODAY)[0]).toMatchObject({
      lvl: 'info',
      why: 'Wiedervorlage heute',
    });
    expect(tags(base({ ...c, wv: D(4, 12) }))).toEqual([]);
  });
  it('der dringendste Hinweis steht vorn: Überfälliges, dann Rückmeldung, dann der Rest', () => {
    const k = { 'Team-Entscheidung': 'TRUE' };
    expect(tags(base({ status: 'Review', k, last: D(1), wv: D(17) }))).toEqual([
      'crit:Wiedervorlage',
      'info:Rückmeldung',
      'info:Kontakt',
    ]);
  });
  it('abgeschlossene Personen: keine Deadline- und Kontakt-Flags', () => {
    expect(tags(base({ status: 'Pause', active: false, last: null, dl: D(1) }))).toEqual([]);
  });
  it('Datum in anderem Jahr bekommt zweistelliges Jahr', () => {
    expect(
      flagsOf(base({ wv: D(3, 1, 2027), status: 'Pool', active: false }), D(1, 1, 2027))[0]?.why,
    ).toBe('Wiedervorlage 03.01., in 2 Tagen');
  });
});
