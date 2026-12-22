import { useMemo } from 'react';
import { useBpsaData } from '@/data/repos/bpsa';
import { koordinationHolders } from '@/domain/people';
import { parseTodos } from '@/domain/todos';
import { useTeam } from '@/features/access/CurrentUser';
import { useToday } from '@/features/todos/useTodos';
import { useShowBpsa } from './useShowBpsa';

/**
 * To-dos aus dem BPSA-Sheet, nur lesen. Ohne Rolle bpsa (echte Anmeldung) oder bei ausgeblendeter BPSA wird
 * nichts geladen, `todos` bleibt leer (auch wenn noch Daten im Cache liegen) und `enabled` ist false.
 */
export function useBpsaTodos() {
  const enabled = useShowBpsa();
  const query = useBpsaData(enabled);
  const today = useToday();
  const team = useTeam();
  const koordination = useMemo(() => koordinationHolders(team), [team]);
  const todos = useMemo(
    () =>
      parseTodos(enabled ? query.data : undefined, today, {
        source: 'bpsa',
        koordination,
        people: team,
      }),
    [enabled, query.data, today, koordination, team],
  );
  return { ...query, todos, enabled };
}
