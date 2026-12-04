import { describe, expect, it } from 'vitest';
import { findPerson, koordinationHolders, makePerson } from './people';

describe('makePerson', () => {
  it('Kürzel-Fallback: Name in Großbuchstaben, Alias: erstes Wort', () => {
    const p = makePerson({ name: ' Anna Beispiel ', emails: [' A@Example.org '] });
    expect(p).toMatchObject({
      name: 'Anna Beispiel',
      kuerzel: 'ANNA BEISPIEL',
      aliases: ['Anna'],
      emails: ['a@example.org'],
    });
  });
  it('übernimmt ein gesetztes Kürzel', () => {
    expect(makePerson({ name: 'Anna', kuerzel: ' AB ' }).kuerzel).toBe('AB');
  });
});

describe('findPerson / koordinationHolders', () => {
  const people = [
    makePerson({ name: 'Anna', emails: ['a@example.org', 'a2@example.org'], roles: ['kern'] }),
    makePerson({ name: 'Ben', emails: ['b@example.org'], roles: ['kern', 'koordination'] }),
    makePerson({ name: 'Cem', roles: ['koordination'] }),
  ];
  it('findet über jede Adresse', () => {
    expect(findPerson(people, ' A2@EXAMPLE.org')?.name).toBe('Anna');
    expect(findPerson(people, 'x@example.org')).toBeUndefined();
  });
  it('Rolleninhaber der Koordination', () => {
    expect(koordinationHolders(people)).toEqual(['Ben', 'Cem']);
    expect(koordinationHolders(people.slice(0, 1))).toEqual([]);
  });
});

describe('koordinationHolders mit vollem Namen', () => {
  it('liefert den Vornamen, wie er in „Delegiert an“ steht', () => {
    const p = makePerson({
      name: 'Lennert van de Kreeke',
      kuerzel: 'LVDK',
      roles: ['koordination'],
    });
    expect(koordinationHolders([p])).toEqual(['Lennert']);
  });
});
