import { formatShort } from '@/domain/dates';
import { sameName, type Person } from '@/domain/people';
import { tokensOf, type ConflictFn, type Todo } from '@/domain/todos';

/** „31.12. · in 35 T.“, „20.11. · 6 T. drüber“, „26.11. · heute“. */
export function dueLabel(t: Todo, today: Date): string {
  if (!t.deadline || t.dd === null) return '';
  const rel = t.dd === 0 ? 'heute' : t.dd > 0 ? `in ${t.dd} T.` : `${-t.dd} T. drüber`;
  return `${formatShort(t.deadline, today)} · ${rel}`;
}

/**
 * Fälligkeit für die Zeilenliste: überfällig „14 T. drüber“, sonst „heute“, „morgen“ oder das Datum.
 * `late` ist wahr nur für offene, überfällige To-dos. Leer ohne Deadline.
 */
export function dueShort(t: Todo, today: Date): { text: string; late: boolean } {
  if (!t.deadline || t.dd === null) return { text: '', late: false };
  if (t.late) return { text: `${-t.dd} T. drüber`, late: true };
  if (t.dd === 0) return { text: 'heute', late: false };
  if (t.dd === 1) return { text: 'morgen', late: false };
  return { text: formatShort(t.deadline, today), late: false };
}

/** Vorname zu einem Kürzel aus dem Team (Tab Zugang). Unbekannte Kürzel bleiben, wie sie sind. */
function firstNameOf(kuerzel: string, team: readonly Person[]): string {
  const p = team.find((x) => x.kuerzel.toLowerCase() === kuerzel.toLowerCase());
  return p?.name.split(/\s+/)[0] || kuerzel;
}

/** Verantwortliche ohne Klammerzusatz, für To-dos mit leerer Spalte Owner. */
const plainOwners = (t: Todo): string[] =>
  t.owners.map((o) => o.replace(/\s*\(.*?\)/g, '').trim()).filter(Boolean);

/** Team-Personen hinter dem Feld Owner, sonst hinter den Verantwortlichen (für Avatare). Unbekannte fehlen. */
export function ownerPeople(t: Todo, team: readonly Person[]): Person[] {
  const tokens = tokensOf(t.owner);
  const found = tokens.length
    ? tokens.map((k) => team.find((x) => x.kuerzel.toLowerCase() === k.toLowerCase()))
    : plainOwners(t).map((o) =>
        team.find((x) => [x.name, ...x.aliases].some((n) => sameName(n, o))),
      );
  return found.filter((p) => p !== undefined);
}

/** Kürzel für Maus und Screenreader, z. B. „Kürzel: AB“. Leer, wenn nichts im Feld Owner steht. */
export function ownerTitle(t: Todo): string | undefined {
  const tokens = tokensOf(t.owner);
  return tokens.length ? `Kürzel: ${tokens.join(', ')}` : undefined;
}

/** Hat das To-do keinen Owner (weder Kürzel noch Verantwortliche)? */
export const hasNoOwner = (t: Todo): boolean =>
  tokensOf(t.owner).length === 0 && t.owners.length === 0;

/** Owner für die Meta-Zeile: Vornamen aus der Spalte Owner (über das Team aufgelöst), sonst die Namen der Verantwortlichen, sonst „Ohne Owner“. */
export function ownerLabel(t: Todo, team: readonly Person[] = []): string {
  const tokens = tokensOf(t.owner);
  if (tokens.length) return tokens.map((k) => firstNameOf(k, team)).join(', ');
  if (t.owners.length) return plainOwners(t).join(', ');
  return 'Ohne Owner';
}

/** Auswahl für Owner: eine Option je Kürzel („Anna Beispiel (AB)“), nach Name sortiert. */
export function ownerOptions(team: readonly Person[]): { value: string; label: string }[] {
  return [...new Map(team.map((p) => [p.kuerzel.toLowerCase(), p])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
    .map((p) => ({ value: p.kuerzel, label: `${p.name} (${p.kuerzel})` }));
}

/** Erledigt oder verworfen: das Häkchen ist gesetzt und lässt sich wieder lösen. */
export const isClosedDone = (t: Todo): boolean =>
  t.status === 'erledigt' || t.status === 'verworfen';

/** Nur https-Links werden Links, alles andere bleibt Text. */
export const isSafeLink = (s: string): boolean => /^https:\/\//.test(s);

/** Zu welcher Organisation gehört eine To-do-ID? BPSA-IDs beginnen mit B, PSNG-IDs mit T. */
export const orgOf = (id: string): 'psng' | 'bpsa' => (/^b/i.test(id.trim()) ? 'bpsa' : 'psng');

/** Verknüpfte IDs je Organisation, damit die Zeile ein Logo statt mehrerer IDs zeigt. */
export function linksByOrg(ids: readonly string[]): { org: 'psng' | 'bpsa'; ids: string[] }[] {
  return (['psng', 'bpsa'] as const)
    .map((org) => ({ org, ids: ids.filter((id) => orgOf(id) === org) }))
    .filter((g) => g.ids.length > 0);
}

export type { ConflictFn };
