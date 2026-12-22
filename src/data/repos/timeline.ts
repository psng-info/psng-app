import { useQuery } from '@tanstack/react-query';
import { useSheets } from '../AdapterContext';
import { RANGES, REFETCH, SHEET_IDS, STALE_MS, TABS } from '../config';
import { SheetsError } from '../sheets/SheetsAdapter';
import { requireColumns } from '../sheets/table';

/** Bewusst nicht in PERSISTED_KEYS: die Timeline wird nie offline gespeichert. */
export const TIMELINE_KEY = ['timeline'] as const;

/** Link zum Sheet „PSNG Timeline“ (bearbeitet wird dort, nie in der App). */
export const TIMELINE_SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_IDS.timeline}/edit`;

/** Einträge der Timeline, nur lesen. Läuft nur mit Rolle koordination (`enabled`). */
export function useTimelineData(enabled: boolean) {
  const sheets = useSheets();
  return useQuery({
    queryKey: TIMELINE_KEY,
    enabled,
    staleTime: STALE_MS.timeline,
    refetchInterval: REFETCH.timeline,
    retry: (count, err) => count < 1 && !(err instanceof SheetsError),
    queryFn: async () => {
      const [values] = await sheets.batchGet(SHEET_IDS.timeline, [RANGES.timeline]);
      const rows = values ?? [];
      requireColumns(rows, ['ID', 'Start', 'Titel', 'Zeile', 'Status'], TABS.timeline);
      return rows;
    },
  });
}
