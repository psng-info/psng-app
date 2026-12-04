import { describe, expect, it } from 'vitest';
import { SheetsError } from '../sheets/SheetsAdapter';
import { findAccess, parseAccess } from './access';

const values = [
  ['E-Mail', 'Name', 'Rollen'],
  [' Anna.Beispiel@Example.org ', 'Anna', 'kern, HR'],
  ['ben@example.org', 'Ben', 'admin;kern'],
  ['cem@example.org', '', 'unbekannt'],
  ['', 'Ohne Mail', 'kern'],
  ['keine-mail', 'X', 'kern'],
];

describe('parseAccess', () => {
  const list = parseAccess(values);

  it('liest E-Mail klein und getrimmt, Name und Rollen', () => {
    expect(list).toHaveLength(3);
    expect(list[0]).toEqual({
      name: 'Anna',
      kuerzel: 'ANNA',
      emails: ['anna.beispiel@example.org'],
      roles: new Set(['kern', 'hr']),
      aliases: ['Anna'],
    });
    expect(list[1]?.roles).toEqual(new Set(['admin', 'kern']));
  });

  it('ohne gültige Rolle: kern, ohne Namen: Teil vor dem @', () => {
    expect(list[2]).toMatchObject({
      name: 'cem',
      emails: ['cem@example.org'],
      roles: new Set(['kern']),
    });
  });

  it('fehlende Spalte: missing_column', () => {
    expect(() =>
      parseAccess([
        ['E-Mail', 'Name'],
        ['a@b.de', 'A'],
      ]),
    ).toThrow(SheetsError);
  });

  it('kennt die Rollen koordination und bpsa', () => {
    const [p] = parseAccess([
      ['E-Mail', 'Name', 'Rollen'],
      ['a@example.org', 'Anna', 'kern, Koordination, BPSA'],
    ]);
    expect(p?.roles).toEqual(new Set(['kern', 'koordination', 'bpsa']));
  });
});

describe('parseAccess mit Spalte Kürzel', () => {
  const withKuerzel = [
    ['E-Mail', 'Name', 'Rollen', 'Kürzel'],
    ['anna@example.org', 'Anna Beispiel', 'kern', 'AB'],
    ['ben@example.org', 'Ben', 'kern'], // Zeile gekürzt
    ['cem@example.org', 'Cem', 'kern', ''],
  ];
  it('liest das Kürzel, sonst der Name in Großbuchstaben', () => {
    const [a, b, c] = parseAccess(withKuerzel);
    expect(a?.kuerzel).toBe('AB');
    expect(b?.kuerzel).toBe('BEN');
    expect(c?.kuerzel).toBe('CEM');
  });
  it('findet die Spalte über den Namen, nicht über die Position', () => {
    const [p] = parseAccess([
      ['Kürzel', 'Rollen', 'Name', 'E-Mail'],
      ['AB', 'bpsa', 'Anna Beispiel', 'anna@example.org'],
    ]);
    expect(p).toMatchObject({ kuerzel: 'AB', name: 'Anna Beispiel', roles: new Set(['bpsa']) });
  });
  it('Alias ist der Vorname', () => {
    expect(parseAccess(withKuerzel)[0]?.aliases).toEqual(['Anna']);
  });
});

describe('parseAccess: mehrere Zeilen, eine Person', () => {
  const list = parseAccess([
    ['E-Mail', 'Name', 'Rollen', 'Kürzel'],
    ['anna@example.org', 'Anna', 'kern', ''],
    ['Anna.Privat@Example.org ', ' anna ', 'hr, bpsa', 'AN'],
    ['ben@example.org', 'Ben', 'kern', 'BE'],
  ]);
  it('sammelt E-Mails, vereinigt Rollen, nimmt das erste gefüllte Kürzel', () => {
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      name: 'Anna',
      kuerzel: 'AN',
      emails: ['anna@example.org', 'anna.privat@example.org'],
      roles: new Set(['kern', 'hr', 'bpsa']),
    });
  });
  it('findAccess findet die Person über jede ihrer Adressen', () => {
    expect(findAccess(list, ' ANNA.PRIVAT@example.org')?.name).toBe('Anna');
    expect(findAccess(list, 'anna@example.org')?.name).toBe('Anna');
  });
});

describe('findAccess', () => {
  const list = parseAccess(values);
  it('vergleicht klein und getrimmt', () => {
    expect(findAccess(list, '  ANNA.BEISPIEL@example.ORG ')?.name).toBe('Anna');
  });
  it('unbekannte Adresse: undefined', () => {
    expect(findAccess(list, 'fremd@example.org')).toBeUndefined();
  });
});
