import { sameName, type Person } from '@/domain/people';
import { KOORDINATION_MODES, tokensOf } from './parse';
import type { Todo } from './types';

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Wort in Text, mit Unicode-Wortgrenzen (kein `\b`, das kennt keine Umlaute). Groß-/Kleinschreibung egal. */
export function hasWord(text: string, word: string): boolean {
  const w = word.trim();
  if (!w) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(w)}(?![\\p{L}\\p{N}])`, 'iu').test(text);
}

/**
 * Gehört das To-do zu dieser Person („Meine To-dos“, Personenfilter)? Strikte Reihenfolge:
 * (a) „Owner“ nicht leer: nur ein Treffer mit dem Kürzel der Person zählt, sonst gehört es ihr nicht.
 * (b) „Owner“ leer und „Delegiert an“ enthält einen Alias der Person (Vorname als ganzes Wort).
 * (c) ÜBERGANGSREGEL, entfällt, sobald alle To-dos einen Owner haben: „Owner“ und „Delegiert an“ leer,
 *     Quelle PSNG, Modus selbst, koordinieren oder entscheiden, und die Person ist bei der Koordination
 *     (Rolle koordination bzw. in `koordinationHolders`).
 */
export function belongsTo(
  todo: Todo,
  person: Person,
  koordinationHolders: readonly string[] = [],
): boolean {
  const ownerTokens = tokensOf(todo.owner);
  if (ownerTokens.length) {
    const kuerzel = person.kuerzel.trim().toLowerCase();
    return !!kuerzel && ownerTokens.some((t) => t.toLowerCase() === kuerzel);
  }

  if (todo.delegatedTo.trim()) return person.aliases.some((a) => hasWord(todo.delegatedTo, a));

  const holder =
    person.roles.has('koordination') ||
    koordinationHolders.some((h) => [person.name, ...person.aliases].some((n) => sameName(h, n)));
  return holder && todo.source === 'psng' && KOORDINATION_MODES.has(todo.mode.trim().toLowerCase());
}
