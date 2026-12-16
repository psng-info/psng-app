import { useQuery } from '@tanstack/react-query';
import { findPerson, makePerson, normEmail, ROLES, type Person, type Role } from '@/domain/people';
import { col, rowsOf, type Values } from '@/domain/rows';
import { norm } from '@/domain/text';
import { RANGES, SHEET_IDS, STALE_MS } from '../config';
import { useSheets } from '../AdapterContext';
import { SheetsError } from '../sheets/SheetsAdapter';
import { requireColumns } from '../sheets/table';

export type { Role };
export type AccessEntry = Person;
export { normEmail, findPerson as findAccess };

/**
 * Tab Zugang: E-Mail, Name, Rollen (kommagetrennt), optional Kürzel (Spalte über die Kopfzeile gefunden).
 * Zeilen mit gleichem Namen sind eine Person: E-Mails gesammelt, Rollen vereinigt.
 * Unbekannte Rollen werden ignoriert. Wer auf der Liste steht, aber keine gültige Rolle hat, bekommt `kern`
 * (die Liste selbst ist die Freigabe).
 */
export function parseAccess(values: Values): Person[] {
  requireColumns(values, ['E-Mail', 'Name', 'Rollen'], 'Zugang');
  interface Draft {
    name: string;
    kuerzel: string;
    emails: string[];
    roles: Set<Role>;
  }
  const byName = new Map<string, Draft>();
  for (const row of rowsOf(values)) {
    const email = normEmail(col(row, 'E-Mail'));
    if (!email.includes('@')) continue;
    const name = col(row, 'Name') || email.split('@')[0] || email;
    const key = norm(name);
    const draft = byName.get(key) ?? { name, kuerzel: '', emails: [], roles: new Set<Role>() };
    byName.set(key, draft);
    draft.emails.push(email);
    draft.kuerzel ||= (row['Kürzel'] ?? '').trim();
    for (const part of col(row, 'Rollen')
      .toLowerCase()
      .split(/[\s,;]+/)) {
      const role = ROLES.find((r) => r === part);
      if (role) draft.roles.add(role);
    }
  }
  return [...byName.values()].map((d) =>
    makePerson({ ...d, roles: d.roles.size ? d.roles : ['kern'] }),
  );
}

/** Zugangsliste aus dem eigenen Zugang-Sheet. Erst laden, wenn angemeldet. */
export function useAccessList(email: string | null) {
  const sheets = useSheets();
  return useQuery({
    queryKey: ['access', email],
    enabled: email !== null,
    staleTime: STALE_MS.access,
    retry: (count, err) => count < 1 && !(err instanceof SheetsError),
    queryFn: async () => {
      const [values] = await sheets.batchGet(SHEET_IDS.access, [RANGES.access]);
      return parseAccess(values ?? []);
    },
  });
}
