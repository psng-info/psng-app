import { CircleAlert, TriangleAlert } from 'lucide-react';
import type { ConflictInfo, Todo } from '@/domain/todos';
import { cn } from '@/ui/lib/utils';
import { Checkbox } from '@/ui/shadcn/checkbox';
import type { Person } from '@/domain/people';
import { Avatar, LogoMark } from '@/ui/blocks';
import { teamPhoto } from '@/domain/photos';
import {
  dueShort,
  hasNoOwner,
  isClosedDone,
  linksByOrg,
  ownerLabel,
  ownerPeople,
  ownerTitle,
} from './format';

/**
 * Eine Zeile der To-do-Liste: Checkbox zum Abhaken, ID, Titel mit einer Meta-Zeile, rechts die Fälligkeit.
 * Die ganze Zeile öffnet das Detail, nur die Checkbox ist ein eigener Knopf.
 * Pro Zeile höchstens ein farbiges Merkmal: überfällig (rot, mit Symbol und Text).
 */
export function TodoRow({
  todo: t,
  today,
  selected,
  pending,
  justDone,
  writable,
  child = false,
  linked,
  conflict,
  offlineHint,
  team = [],
  onOpen,
  onToggle,
}: {
  todo: Todo;
  today: Date;
  selected: boolean;
  pending: boolean;
  /** In dieser Sitzung abgehakt: bleibt sichtbar und tritt etwas zurück. */
  justDone: boolean;
  /** Abhaken erlaubt (PSNG-Zeile, online). */
  writable: boolean;
  /** Verknüpftes BPSA-To-do unter einer PSNG-Zeile. */
  child?: boolean;
  /** IDs verknüpfter To-dos. */
  linked: string[];
  conflict?: ConflictInfo | null | undefined;
  offlineHint?: string | undefined;
  /** Das Team aus dem Tab Zugang, löst Kürzel in Vornamen auf. */
  team?: readonly Person[];
  onOpen: (t: Todo) => void;
  onToggle: (t: Todo) => void;
}) {
  const done = isClosedDone(t);
  const due = dueShort(t, today);
  const prioA = t.prio === 'A' && !t.isDone;
  const noOwner = hasNoOwner(t);
  const meta: string[] = [];
  if (t.area) meta.push(t.area);
  if (t.waitingFor) meta.push(`wartet auf ${t.waitingFor}`);
  const showCheck = t.source === 'psng';

  return (
    <li
      data-todo-id={t.id}
      className={cn(
        'border-line hover:bg-surface-2 flex items-center border-t transition-colors first:border-t-0',
        selected && 'bg-surface-2 shadow-[inset_2px_0_0_var(--accent-brand)]',
        // Ohne Checkbox (BPSA, nur lesen) bleibt die Spalte frei, damit IDs und Titel fluchten. Kinder rücken weiter ein.
        !showCheck && (child ? 'pl-14 sm:pl-[60px]' : 'pl-11'),
        justDone && 'row-settle',
        t.isDone && !justDone && 'text-muted',
      )}
    >
      {showCheck && (
        <span className="flex size-11 shrink-0 items-center justify-center">
          <Checkbox
            checked={done}
            disabled={!writable || pending}
            title={writable ? undefined : offlineHint}
            onCheckedChange={() => onToggle(t)}
            aria-label={
              done
                ? `Wieder öffnen: ${t.id} ${t.title}`
                : `Als erledigt markieren: ${t.id} ${t.title}`
            }
            className="relative size-5 rounded-full transition-colors duration-[160ms] after:absolute after:-inset-3 after:content-[''] [&_svg]:size-3.5"
          />
        </span>
      )}
      <button
        type="button"
        data-todo-open
        aria-current={selected ? 'true' : undefined}
        aria-busy={pending || undefined}
        onClick={() => onOpen(t)}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-3 py-[9px] pr-3 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2',
        )}
      >
        <span className="text-muted hidden w-12 shrink-0 font-mono text-[13px] sm:block lg:max-xl:hidden">
          {t.id}
        </span>
        <span className="block min-w-0 flex-1">
          <span
            className={cn(
              'text-fg block text-base leading-[22px] break-words md:text-[15px] md:leading-5',
              done && 'text-muted line-through',
            )}
          >
            {t.title}
          </span>
          {/* Unter 640 px steht die Verknüpfung in einer eigenen Zeile, damit die Meta-Zeile nicht gequetscht wird. */}
          <span className="text-muted mt-0.5 flex min-w-0 flex-col text-[13px] leading-[18px] sm:flex-row sm:items-center sm:gap-x-2">
            <span className="min-w-0 sm:truncate lg:max-xl:whitespace-normal">
              {/* Unter 640 px fehlen die Spalten rechts: ID, Fälligkeit und Prio stehen vorn in der Meta-Zeile. */}
              <span className="sm:hidden lg:max-xl:inline">
                <span className="font-mono">{t.id}</span>
                {due.text && (
                  <span className={cn('font-mono', due.late && 'text-crit font-medium')}>
                    {' · '}
                    {due.late && (
                      <CircleAlert
                        className="mr-0.5 inline size-3.5 align-[-2px]"
                        aria-hidden="true"
                      />
                    )}
                    {due.text}
                    {due.late && <span className="sr-only"> (überfällig)</span>}
                  </span>
                )}
                {prioA && ' · Prio A'}
                {' · '}
              </span>
              {/* Nur unter einer PSNG-Zeile: im Tab BPSA gehört ohnehin alles dazu. */}
              {child && t.source === 'bpsa' && (
                <span className="text-fg font-medium">
                  <LogoMark org="bpsa" size={16} className="mr-1 align-text-bottom" />
                  BPSA ·{' '}
                </span>
              )}
              <span
                title={ownerTitle(t)}
                className={cn(noOwner && !t.isDone && 'text-fg font-medium')}
              >
                {ownerPeople(t, team)
                  .slice(0, 2)
                  .map((p) => (
                    <Avatar
                      key={p.kuerzel}
                      name={p.name}
                      member
                      size={16}
                      src={teamPhoto(p.name)}
                      className="mr-1 align-text-bottom"
                    />
                  ))}
                {ownerLabel(t, team)}
              </span>
              {meta.map((m) => ` · ${m}`).join('')}
            </span>
            {linksByOrg(linked).map(({ org, ids }) => (
              <span key={org} title={`Verknüpft mit ${ids.join(', ')}`} className="shrink-0">
                <LogoMark org={org} size={16} className="mr-1 align-text-bottom" />
                <span className="sr-only">Verknüpft mit </span>
                {ids.length > 1 && `${ids.length} × `}
                {org.toUpperCase()}
                <span className="sr-only"> {ids.join(', ')}</span>
              </span>
            ))}
          </span>
          {conflict && (
            <span
              title={conflict.reason}
              className="text-crit mt-0.5 flex items-center gap-1 text-[13px] leading-[18px]"
            >
              <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
              {conflict.label}
            </span>
          )}
        </span>
        {/* Feste Spalte, damit die Kennzeichen untereinander stehen. */}
        <span className="hidden size-5 shrink-0 sm:block lg:max-xl:hidden">
          {prioA && (
            <span
              title="Prio A"
              className="border-line-strong text-fg inline-flex size-5 items-center justify-center rounded-[4px] border font-mono text-[11px] font-medium"
            >
              <span aria-hidden="true">A</span>
              <span className="sr-only">Prio A</span>
            </span>
          )}
        </span>
        <span
          title={t.deadline ? `Deadline ${t.deadline.toLocaleDateString('de-DE')}` : undefined}
          className={cn(
            'hidden w-28 shrink-0 items-center justify-end gap-1 text-right font-mono text-[13px] sm:flex lg:max-xl:hidden',
            due.late ? 'text-crit font-medium' : 'text-muted',
          )}
        >
          {due.late && <CircleAlert className="size-3.5" aria-hidden="true" />}
          {due.text}
          {due.late && <span className="sr-only"> (überfällig)</span>}
        </span>
      </button>
    </li>
  );
}
