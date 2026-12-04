import { sameName, type Person } from '@/domain/people';
import { tokensOf } from './parse';
import type { Todo } from './types';

/** Modi, in denen ein To-do ohne Owner bei der Koordination liegt. */
const KOORDINATION_MODES = new Set(['selbst', 'koordinieren', 'entscheiden']);

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Wort in Text, mit Unicode-Wortgrenzen (kein `\b`, das kennt keine Umlaute). Groß-/Kleinschreibung egal. */
export function hasWord(text: string, word: string): boolean {
  const w = word.trim();
  if (!w) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(w)}(?![\\p{L}\\p{N}])`, 'iu').test(text);
}

/**
 * Gehört das To-do zu dieser Person („Meine To-dos“)?
 * (a) „Owner“ enthält das Kürzel der Person,
 * (b) „Owner“ leer, Quelle PSNG, Modus selbst, koordinieren oder entscheiden, und die Person ist bei der Koordination
 *     (Rolle koordination bzw. in `koordinationHolders`),
 * (c) „Delegiert an“ enthält einen Alias der Person (Vorname).
 */
export function belongsTo(
  todo: Todo,
  person: Person,
  koordinationHolders: readonly string[] = [],
): boolean {
  const kuerzel = person.kuerzel.trim().toLowerCase();
  if (kuerzel && tokensOf(todo.owner).some((t) => t.toLowerCase() === kuerzel)) return true;

  const holder =
    person.roles.has('koordination') ||
    koordinationHolders.some((h) => [person.name, ...person.aliases].some((n) => sameName(h, n)));
  if (
    holder &&
    todo.source === 'psng' &&
    !todo.owner.trim() &&
    KOORDINATION_MODES.has(todo.mode.trim().toLowerCase())
  )
    return true;

  return person.aliases.some((a) => hasWord(todo.delegatedTo, a));
}
