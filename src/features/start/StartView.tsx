import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { visibleNav } from '@/app/nav';
import type { View } from '@/app/router';
import { useTalksData } from '@/data/repos/talks';
import { formatShort, relDays } from '@/domain/dates';
import { koordinationHolders } from '@/domain/people';
import { teamPhoto } from '@/domain/photos';
import { longDay, mineSummary } from '@/domain/start';
import { buildTalksModel } from '@/domain/talks/model';
import { useCurrentUser, useHasRole, useTeam } from '@/features/access/CurrentUser';
import { useShowBpsa } from '@/features/bpsa/useShowBpsa';
import { firstName } from '@/features/access/welcomeLogic';
import { useIntro } from '@/features/help/useIntro';
import { useTodos } from '@/features/todos/useTodos';
import { Avatar } from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';

/** Willkommensseite hinter dem Logo: Gruß, was ansteht, und die Wege in die App. */
export function StartView() {
  const user = useCurrentUser();
  const team = useTeam();
  const isHr = useHasRole('hr');
  const isBpsa = useShowBpsa();
  const isKoordination = useHasRole('koordination');
  const { openIntro, noticeVisible } = useIntro();
  const { data: todoData, todos, today } = useTodos();
  const { data: talkData } = useTalksData();

  const mine = useMemo(
    () =>
      todoData
        ? mineSummary(todos, today, {
            person: user,
            koordinationHolders: koordinationHolders(team),
            includeBpsa: false,
          })
        : '',
    [todoData, todos, today, user, team],
  );
  const next = useMemo(
    () => (talkData ? buildTalksModel(talkData, today).next : null),
    [talkData, today],
  );
  const nextTalk = next?.date
    ? `Nächster ${relDays(next.date, today)}, ${formatShort(next.date, today)}: ${next.title || next.speakers.map((s) => s.name).join(', ')}`
    : talkData
      ? 'Kein Termin geplant'
      : '';

  const lines: Partial<Record<View, string>> = {
    todos: mine || 'Was bei dir ansteht',
    talks: nextTalk || 'Lectures und ihr Ablauf',
    kandidaten: 'Bewerbungen und Onboarding',
    bpsa: 'To-dos der BPSA, nur zum Lesen',
    timeline: 'Rückblick und Planung',
  };

  return (
    <section
      aria-labelledby="start-title"
      className="mx-auto flex max-w-xl flex-col items-center gap-8 py-6 lg:py-14"
    >
      <div className="flex flex-col items-center text-center">
        <Avatar name={user.name} member src={teamPhoto(user.name)} size={112} />
        <h1
          id="start-title"
          className="font-display mt-6 text-[28px] leading-tight font-semibold text-balance sm:text-[34px]"
        >
          Schön, dass du da bist, {firstName(user.name)}.
        </h1>
        <p className="text-muted mt-2">Heute ist {longDay(today)}.</p>
      </div>

      <ul className="bg-surface border-line divide-line w-full divide-y overflow-hidden rounded-lg border">
        {visibleNav(isHr, isBpsa, isKoordination).map(({ view, label, icon: Icon }) => (
          <li key={view}>
            <a
              href={`#/${view}`}
              className="hover:bg-surface-2 flex min-h-16 items-center gap-4 px-4 py-3 transition-colors"
            >
              <Icon aria-hidden="true" className="text-accent size-5 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{label}</span>
                <span className="text-muted line-clamp-2 text-sm">{lines[view]}</span>
              </span>
              <ChevronRight aria-hidden="true" className="text-muted size-4 shrink-0" />
            </a>
          </li>
        ))}
      </ul>

      {!noticeVisible && (
        <Button type="button" variant="outline" onClick={openIntro}>
          Kurz erklärt: Tour starten
        </Button>
      )}
    </section>
  );
}
