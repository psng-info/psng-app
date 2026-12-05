import type { Person } from '@/domain/people';
import { mineCount, type ConflictFn, type MineGroupResult, type Todo } from '@/domain/todos';
import { Section } from '@/ui/blocks';
import { TodoRow } from './TodoRow';

/** Die gruppierte Liste. Gruppenkopf mit Zahl, pro To-do eine Zeile, verknüpfte BPSA-To-dos eingerückt darunter. */
export function TodoList({
  groups,
  today,
  selectedId,
  pending,
  recent,
  online,
  offlineHint,
  links,
  conflict,
  team,
  onOpen,
  onToggle,
}: {
  groups: MineGroupResult[];
  today: Date;
  selectedId: string | undefined;
  pending: ReadonlySet<string>;
  /** IDs, die in dieser Sitzung abgehakt wurden. */
  recent: ReadonlySet<string>;
  online: boolean;
  offlineHint: string;
  /** To-do-ID (groß) → IDs verknüpfter To-dos. */
  links: ReadonlyMap<string, string[]>;
  conflict: ConflictFn | undefined;
  team?: readonly Person[];
  onOpen: (t: Todo) => void;
  onToggle: (t: Todo) => void;
}) {
  const row = (t: Todo, child: boolean) => (
    <TodoRow
      key={`${t.source}-${t.id || t.row}`}
      todo={t}
      today={today}
      selected={selectedId === t.id}
      pending={pending.has(t.id)}
      justDone={recent.has(t.id)}
      writable={online}
      offlineHint={offlineHint}
      child={child}
      linked={links.get(t.id.toUpperCase()) ?? []}
      conflict={conflict && !t.isDone ? conflict(t) : null}
      {...(team ? { team } : {})}
      onOpen={onOpen}
      onToggle={onToggle}
    />
  );
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <Section key={g.group} title={g.group} count={String(mineCount(g))}>
          <ul className="border-line bg-surface overflow-hidden rounded-[10px] border">
            {g.items.flatMap(({ todo, children }) => [
              row(todo, false),
              ...children.map((c) => row(c, true)),
            ])}
          </ul>
        </Section>
      ))}
    </div>
  );
}
