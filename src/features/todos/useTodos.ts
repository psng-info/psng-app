import { useMemo } from 'react';
import { useTodosData } from '@/data/repos/todos';
import { formatDate, startOfDay } from '@/domain/dates';
import { koordinationHolders } from '@/domain/people';
import { parseTodos } from '@/domain/todos';
import { useTeam } from '@/features/access/CurrentUser';

/** Heute als lokale Mitternacht. Ändert sich nur, wenn der Tag wechselt. */
export function useToday(): Date {
  const key = formatDate(new Date());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => startOfDay(new Date()), [key]);
}

/** To-dos aus dem Sheet, geparst. Die Abfrage bleibt sichtbar (isPending, error, refetch). */
export function useTodos() {
  const query = useTodosData();
  const today = useToday();
  const team = useTeam();
  const koordination = useMemo(() => koordinationHolders(team), [team]);
  const todos = useMemo(
    () => parseTodos(query.data, today, { koordination, people: team }),
    [query.data, today, koordination, team],
  );
  return { ...query, todos, today };
}
