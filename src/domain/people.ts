import { norm } from '@/domain/text';

/** Rollen laut Tab Zugang. `koordination` und `bpsa` sind Rollen, keine Personen oder Sheets. */
export const ROLES = ['kern', 'hr', 'admin', 'koordination', 'bpsa'] as const;
export type Role = (typeof ROLES)[number];

/** Eine Person des Kernteams. Mehrere Zeilen im Tab Zugang mit gleichem Namen ergeben eine Person. */
export interface Person {
  name: string;
  /** Kürzel aus dem Tab Zugang, sonst der Name in Großbuchstaben. */
  kuerzel: string;
  /** Alle E-Mail-Adressen, klein und getrimmt. */
  emails: string[];
  roles: Set<Role>;
  /** Schreibweisen in „Delegiert an“: der Vorname (erstes Wort des Namens). */
  aliases: string[];
}

export const normEmail = (e: string): string => e.trim().toLowerCase();

/** Baut eine Person. Ohne Kürzel: Name in Großbuchstaben. Alias: erstes Wort des Namens. */
export function makePerson(p: {
  name: string;
  kuerzel?: string;
  emails?: string[];
  roles?: Iterable<Role>;
}): Person {
  const name = p.name.trim();
  const first = name.split(/\s+/)[0] ?? '';
  return {
    name,
    kuerzel: p.kuerzel?.trim() || name.toUpperCase(),
    emails: [...new Set((p.emails ?? []).map(normEmail))],
    roles: new Set(p.roles ?? []),
    aliases: first ? [first] : [],
  };
}

/** Person mit dieser E-Mail-Adresse (klein, getrimmt). */
export function findPerson(people: Person[], email: string): Person | undefined {
  const wanted = normEmail(email);
  return people.find((p) => p.emails.includes(wanted));
}

/**
 * Vornamen aller Personen mit Rolle `koordination`. Ersetzt den Platzhalter „Koordination“ als Owner.
 * Vorname statt vollem Namen, weil „Delegiert an“ Vornamen enthält: so erscheint niemand doppelt im Person-Filter.
 */
export function koordinationHolders(people: Person[]): string[] {
  return [
    ...new Set(
      people.filter((p) => p.roles.has('koordination')).map((p) => p.aliases[0] ?? p.name),
    ),
  ];
}

/** Gleicher Name, unabhängig von Schreibweise (Groß-/Kleinschreibung, Akzente, Leerraum). */
export const sameName = (a: string, b: string): boolean => norm(a) === norm(b);
