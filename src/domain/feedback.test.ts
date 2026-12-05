import { describe, expect, it } from 'vitest';
import {
  EMPTY_FEEDBACK,
  feedbackRow,
  INITIAL_INVITE,
  inviteLater,
  inviteNever,
  inviteNewSession,
  inviteSent,
  missingFeedbackColumns,
  parseInvite,
  shouldInvite,
  validateFeedback,
  viewLabel,
} from './feedback';

const HEADER = [
  'Zeitstempel',
  'Name',
  'E-Mail',
  'Bewertung',
  'Was hilft',
  'Was stört oder fehlt',
  'Idee',
  'Ansicht',
];
const NOW = new Date(2026, 11, 5, 9, 30, 15);
const ok = { name: 'Meta', rating: '4', helps: 'Übersicht', lacks: '', idea: '' };

describe('validateFeedback', () => {
  it('verlangt Name und mindestens ein Textfeld', () => {
    expect(validateFeedback(EMPTY_FEEDBACK)).toEqual({
      name: 'Bitte einen Namen eintragen.',
      form: 'Bitte mindestens eines der drei Textfelder ausfüllen.',
    });
    expect(validateFeedback(ok)).toEqual({});
    expect(validateFeedback({ ...ok, helps: '  ', idea: 'x' })).toEqual({});
  });
  it('lässt die Bewertung leer oder 1 bis 5 zu', () => {
    expect(validateFeedback({ ...ok, rating: '' })).toEqual({});
    expect(validateFeedback({ ...ok, rating: '6' }).rating).toBeDefined();
  });
});

describe('feedbackRow', () => {
  it('baut die Zeile nach Kopfzeile, auch bei umgestellter Reihenfolge', () => {
    expect(feedbackRow(HEADER, ok, 'meta@example.org', 'talks', NOW)).toEqual([
      '05.12.2026 09:30:15',
      'Meta',
      'meta@example.org',
      '4',
      'Übersicht',
      '',
      '',
      'talks',
    ]);
    const row = feedbackRow(['Idee', 'Name', 'Fremd'], { ...ok, idea: 'Mehr' }, 'a@b.c', 'x', NOW);
    expect(row).toEqual(['Mehr', 'Meta', '']);
  });
  it('wirft bei ungültiger Eingabe und meldet fehlende Spalten', () => {
    expect(() => feedbackRow(HEADER, EMPTY_FEEDBACK, 'a@b.c', 'todos', NOW)).toThrow();
    expect(missingFeedbackColumns(HEADER)).toEqual([]);
    expect(missingFeedbackColumns(['Name'])).toContain('Idee');
  });
});

describe('viewLabel', () => {
  it('nennt nur den Bereich, nie IDs oder Schlüssel', () => {
    expect(viewLabel('#/talks/03.12.2026%20%C2%B7%20Speaker')).toBe('talks');
    expect(viewLabel('#/todos/T104')).toBe('todos');
    expect(viewLabel('#/todos/alle/T104')).toBe('todos/alle');
    expect(viewLabel('')).toBe('todos');
    expect(viewLabel('#/unbekannt')).toBe('todos');
  });
});

describe('Einladung', () => {
  const now = Date.UTC(2026, 11, 5);
  const o = { now, isAdmin: false, introVisible: false };
  const at = (n: number) => ({ ...INITIAL_INVITE, sessions: n });

  it('erscheint ab der 3. Sitzung', () => {
    expect(shouldInvite(at(2), o)).toBe(false);
    expect(shouldInvite(at(3), o)).toBe(true);
  });
  it('nie für admin und nicht zusammen mit dem Intro-Streifen', () => {
    expect(shouldInvite(at(5), { ...o, isAdmin: true })).toBe(false);
    expect(shouldInvite(at(5), { ...o, introVisible: true })).toBe(false);
  });
  it('„Später“ wartet 3 Sitzungen', () => {
    let s = inviteLater(at(3));
    expect(shouldInvite(s, o)).toBe(false);
    s = inviteNewSession(inviteNewSession(s));
    expect(shouldInvite(s, o)).toBe(false);
    expect(shouldInvite(inviteNewSession(s), o)).toBe(true);
  });
  it('„Nicht mehr fragen“ gilt dauerhaft', () => {
    expect(shouldInvite(inviteNever(at(9)), o)).toBe(false);
  });
  it('nach Feedback 30 Tage Ruhe', () => {
    const s = { ...inviteSent(at(3), now), sessions: 20 };
    expect(shouldInvite(s, { ...o, now: now + 29 * 86_400_000 })).toBe(false);
    expect(shouldInvite(s, { ...o, now: now + 30 * 86_400_000 })).toBe(true);
  });
  it('liest Gespeichertes robust', () => {
    expect(parseInvite(null)).toEqual(INITIAL_INVITE);
    expect(parseInvite('kaputt')).toEqual(INITIAL_INVITE);
    expect(parseInvite('{"sessions":4,"never":true,"nextAt":"x"}')).toEqual({
      sessions: 4,
      nextAt: 3,
      never: true,
      quietUntil: 0,
    });
  });
});
