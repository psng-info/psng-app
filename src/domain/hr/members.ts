import { norm } from '@/domain/text';

/** Name in Vergleichsform, ohne Klammerzusatz („Emil (Emmo) Sandoval“ → „emil sandoval“). */
const plainName = (name: string): string => norm(name.replace(/\([^)]*\)/g, ' '));

/**
 * Namen aus dem Tab Members. Die Kopfzeile steht dort nicht sicher in Zeile 1, deshalb wird sie gesucht.
 * Ohne Kopfzeile ist die Menge leer, dann gilt allein der Tab Kandidaten.
 */
export function memberNames(values: string[][]): ReadonlySet<string> {
  const head = values.findIndex((r) => r.includes('Vorname') && r.includes('Nachname'));
  if (head < 0) return new Set();
  const first = values[head]?.indexOf('Vorname') ?? -1;
  const last = values[head]?.indexOf('Nachname') ?? -1;
  const names = values
    .slice(head + 1)
    .filter((r) => r[first]?.trim() && r[last]?.trim())
    .map((r) => plainName(`${r[first]} ${r[last]}`));
  return new Set(names);
}

export const isMember = (members: ReadonlySet<string>, name: string): boolean =>
  members.has(plainName(name));
