import { useQuery } from '@tanstack/react-query';
import { useSheets } from '../AdapterContext';
import { RANGES, REFETCH, SHEET_IDS, STALE_MS, TABS } from '../config';
import { SheetsError } from '../sheets/SheetsAdapter';
import { requireColumns } from '../sheets/table';

export const BPSA_KEY = ['bpsa-todos'] as const;

/** Link zum BPSA-Sheet (öffnet im Browser, bearbeitet wird dort, nie in der App). */
export const BPSA_SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_IDS.bpsa}/edit`;

/**
 * To-dos aus dem BPSA-Sheet, nur lesen. Die Abfrage läuft nur, wenn `enabled` (Rolle bpsa der echten Anmeldung).
 * Fehler (403, 404, Netz) bleiben in dieser Abfrage: die PSNG-Ansichten laufen weiter.
 * Es gibt für dieses Sheet bewusst keine Schreibfunktion.
 */
export function useBpsaData(enabled: boolean) {
  const sheets = useSheets();
  return useQuery({
    queryKey: BPSA_KEY,
    enabled,
    staleTime: STALE_MS.bpsa,
    refetchInterval: REFETCH.bpsa,
    retry: (count, err) => count < 1 && !(err instanceof SheetsError),
    queryFn: async () => {
      const [values] = await sheets.batchGet(SHEET_IDS.bpsa, [RANGES.bpsa]);
      const rows = values ?? [];
      requireColumns(rows, ['ID', 'To-do'], TABS.todos);
      return rows;
    },
  });
}
