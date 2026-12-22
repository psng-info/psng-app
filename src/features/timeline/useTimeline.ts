import { useMemo } from 'react';
import { useTalksData } from '@/data/repos/talks';
import { useTimelineData } from '@/data/repos/timeline';
import { buildTalksModel } from '@/domain/talks/model';
import { lectureItems, parseTimeline, splitPaths } from '@/domain/timeline';
import { useHasRole } from '@/features/access/CurrentUser';
import { useToday } from '@/features/todos/useTodos';

/**
 * Punkte aus dem Timeline-Sheet plus Lectures, nur lesen. Ohne Rolle koordination wird das
 * Timeline-Sheet nie gelesen. Ohne Lecture-Daten bleibt der Rest sichtbar.
 */
export function useTimeline() {
  const enabled = useHasRole('koordination');
  const query = useTimelineData(enabled);
  const talks = useTalksData();
  const today = useToday();
  const parsed = useMemo(() => parseTimeline(query.data), [query.data]);
  const lectures = useMemo(
    () => (talks.data ? lectureItems(buildTalksModel(talks.data, today).talks, today) : []),
    [talks.data, today],
  );
  const { items, paths } = useMemo(
    () => splitPaths([...parsed.items, ...lectures]),
    [parsed.items, lectures],
  );
  return {
    ...query,
    enabled,
    items,
    paths,
    issues: parsed.issues,
    today,
    lecturesFailed: talks.isError && !talks.data,
    fetching: query.isFetching || talks.isFetching,
    reload: (): void => {
      void query.refetch();
      void talks.refetch();
    },
  };
}
