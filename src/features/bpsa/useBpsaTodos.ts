import { useMemo } from 'react';
import { useBpsaData } from '@/data/repos/bpsa';
import { koordinationHolders } from '@/domain/people';
import { parseTodos } from '@/domain/todos';
import { useHasRole, useTeam } from '@/features/access/CurrentUser';
import { useToday } from '@/features/todos/useTodos';

/**
 * To-dos aus dem BPSA-Sheet, nur lesen. Ohne Rolle bpsa (echte Anmeldung) wird nichts geladen,
 * `todos` bleibt leer und `enabled` ist false.
 */
export function useBpsaTodos() {
  const enabled = useHasRole('bpsa');
  const query = useBpsaData(enabled);
  const today = useToday();
  const team = useTeam();
  const koordination = useMemo(() => koordinationHolders(team), [team]);
  const todos = useMemo(
    () => parseTodos(query.data, today, { source: 'bpsa', koordination, people: team }),
    [query.data, today, koordination, team],
  );
  return { ...query, todos, enabled };
}
