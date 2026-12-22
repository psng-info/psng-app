import {
  Ban,
  Check,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDot,
  ExternalLink,
  Hourglass,
  LoaderCircle,
  Pause,
  RotateCcw,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { SHEET_IDS } from '@/data/config';
import { formatShort } from '@/domain/dates';
import type { Person } from '@/domain/people';
import { tokensOf, type ConflictInfo, type LinkTarget, type Todo } from '@/domain/todos';
import { QueueButton, QueuedNote } from '@/features/ai/QueueNote';
import { controlClass } from '@/ui/blocks/fields';
import { LogoMark } from '@/ui/blocks/LogoMark';
import { NativeSelect } from '@/ui/blocks/NativeSelect';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { SheetTitle } from '@/ui/shadcn/sheet';
import { dueLabel, isClosedDone, isSafeLink, orgOf, ownerLabel, ownerOptions } from './format';

const STATUS_ICON: Record<string, LucideIcon> = {
  offen: Circle,
  läuft: CircleDot,
  wartet: Hourglass,
  geparkt: Pause,
  erledigt: CircleCheck,
  verworfen: Ban,
};

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-baseline gap-x-3 py-1.5 text-[15px] leading-5">
      <dt className="text-muted">{term}</dt>
      <dd className="min-w-0 break-words whitespace-pre-line">{children}</dd>
    </div>
  );
}

/** Link in das Sheet, auf die Zeile des To-dos. */
function sheetUrl(t: Todo): string {
  const id = t.source === 'bpsa' ? SHEET_IDS.bpsa : SHEET_IDS.todos;
  return `https://docs.google.com/spreadsheets/d/${id}/edit#gid=0&range=A${t.row}`;
}

/** Owner als Auswahl aus dem Team (Kürzel). Der aktuelle Wert bleibt auswählbar, auch wenn er nicht im Team steht. */
function OwnerSelect({
  todo,
  team,
  disabled,
  title,
  onChange,
}: {
  todo: Todo;
  team: Person[];
  disabled: boolean;
  title: string | undefined;
  onChange: (kuerzel: string) => void;
}) {
  const options = ownerOptions(team);
  const tokens = tokensOf(todo.owner);
  const known =
    tokens.length === 1
      ? options.find((o) => o.value.toLowerCase() === tokens[0]?.toLowerCase())
      : undefined;
  const value = tokens.length === 0 ? '' : (known?.value ?? todo.owner);
  const all = [
    // Spalte Owner leer: dieselbe Person zeigen wie die Zeile (aus „Delegiert an“ oder Koordination).
    { value: '', label: tokens.length ? 'Ohne Owner' : ownerLabel(todo, team) },
    ...(tokens.length > 0 && !known ? [{ value: todo.owner, label: ownerLabel(todo, team) }] : []),
    ...options,
  ];
  return (
    <>
      <label htmlFor="detail-owner" className="sr-only">
        Owner ändern
      </label>
      <NativeSelect
        id="detail-owner"
        value={value}
        disabled={disabled}
        title={title}
        onChange={(e) => onChange(e.target.value)}
        className={cn(controlClass, 'truncate py-1')}
      >
        {all.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>
    </>
  );
}

/**
 * Detail eines To-dos: Abhaken oben, alle Felder, Owner ändern, Notiz direkt ergänzen, Link ins Sheet.
 * BPSA-Zeilen sind nur lesbar. Steht in der rechten Spalte (ab 1024 px) oder im Bottom-Sheet.
 */
export function TodoDetail({
  todo: t,
  today,
  linked,
  team,
  ownerColumn,
  online,
  offlineHint,
  pending,
  conflict,
  inSheet,
  onClose,
  onToggle,
  onSetOwner,
  onAddNote,
  onOpenLinked,
}: {
  todo: Todo;
  today: Date;
  linked: LinkTarget[];
  team: Person[];
  /** Es gibt die Spalte Owner im Sheet. */
  ownerColumn: boolean;
  online: boolean;
  offlineHint: string;
  pending: boolean;
  conflict: ConflictInfo | null;
  /** Im Bottom-Sheet: Titel ist der Sheet-Titel, das Sheet bringt sein eigenes Schließen mit. */
  inSheet: boolean;
  onClose: () => void;
  onToggle: (t: Todo) => void;
  onSetOwner: (t: Todo, kuerzel: string) => void;
  onAddNote: (t: Todo, text: string) => void;
  onOpenLinked: (id: string) => void;
}) {
  const [note, setNote] = useState('');
  const writable = t.source === 'psng';
  const canWrite = writable && online;
  const closed = isClosedDone(t);
  const StatusIcon = STATUS_ICON[t.status] ?? Circle;
  const due = dueLabel(t, today);
  const saveNote = (): void => {
    if (!note.trim() || !canWrite) return;
    onAddNote(t, note.trim());
    setNote('');
  };

  return (
    <div className="flex flex-col gap-5" aria-busy={pending || undefined}>
      <header>
        <div className="flex items-center gap-2">
          <span className="text-muted font-mono text-[13px]">{t.id}</span>
          <span className="text-fg inline-flex items-center gap-1.5 text-[13px] leading-[18px]">
            <StatusIcon className="size-3.5" aria-hidden="true" />
            {t.status}
            {t.doneOn && closed && <span className="text-muted font-mono">{t.doneOn}</span>}
          </span>
          {!inSheet && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Detail schließen"
              title="Detail schließen (Esc)"
              className="-mt-1 -mr-2 ml-auto"
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
        <div className="mt-1 pr-8">
          {inSheet ? (
            <SheetTitle className="text-[17px] leading-6 break-words">{t.title}</SheetTitle>
          ) : (
            <h3 className="font-display text-[17px] leading-6 font-semibold break-words">
              {t.title}
            </h3>
          )}
        </div>
      </header>

      {writable && (
        <div>
          {closed ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              disabled={!canWrite || pending}
              title={online ? undefined : offlineHint}
              onClick={() => onToggle(t)}
            >
              <RotateCcw aria-hidden="true" />
              Wieder öffnen
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={!canWrite || pending}
              title={online ? undefined : offlineHint}
              onClick={() => onToggle(t)}
            >
              <Check aria-hidden="true" />
              Abhaken
              <kbd className="hidden font-mono text-[13px] opacity-80 lg:inline">x</kbd>
            </Button>
          )}
          {pending && (
            <p role="status" className="text-muted mt-2 flex items-center gap-2 text-[13px]">
              <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
              Speichert …
            </p>
          )}
        </div>
      )}

      {conflict && (
        <p className="text-crit flex items-start gap-2 text-[15px]" title={conflict.reason}>
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {conflict.reason ?? conflict.label}
        </p>
      )}

      <dl className="divide-line divide-y">
        <Row term="Owner">
          {ownerColumn && writable ? (
            <>
              <OwnerSelect
                todo={t}
                team={team}
                disabled={!canWrite}
                title={online ? undefined : offlineHint}
                onChange={(k) => onSetOwner(t, k)}
              />
              {!t.owner.trim() && t.owners.length > 0 && (
                <span className="text-muted mt-1 block text-[13px] leading-[18px]">
                  Noch kein Owner im Sheet. Bisher zuständig: {t.owners.join(', ')}.
                </span>
              )}
            </>
          ) : (
            <>
              {t.owners.join(', ') || 'Ohne Owner'}
              {writable && !ownerColumn && (
                <span className="text-muted mt-1 block text-[13px] leading-[18px]">
                  Spalte Owner fehlt noch im Sheet.
                </span>
              )}
            </>
          )}
        </Row>
        {due && (
          <Row term="Deadline">
            <span className={cn('font-mono text-[15px]', t.late && 'text-crit font-medium')}>
              {t.late && (
                <CircleAlert className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />
              )}
              {due}
              {t.late && <span className="sr-only"> (überfällig)</span>}
            </span>
          </Row>
        )}
        {t.prio && <Row term="Prio">{t.prio}</Row>}
        {t.area && <Row term="Bereich">{t.area}</Row>}
        {t.goal && <Row term="Ziel">{t.goal}</Row>}
        {t.nextStep && <Row term="Nächster Schritt">{t.nextStep}</Row>}
        {t.waitingFor && <Row term="Wartet auf">{t.waitingFor}</Row>}
        {t.delegatedTo && <Row term="Delegiert an">{t.delegatedTo}</Row>}
        {t.context && <Row term="Kontext">{t.context}</Row>}
        {isSafeLink(t.link) && (
          <Row term="Link">
            <a
              href={t.link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent -my-2 inline-flex min-h-11 items-center gap-1 underline underline-offset-2"
            >
              öffnen
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span className="sr-only">(neuer Tab)</span>
            </a>
          </Row>
        )}
        {linked.length > 0 && (
          <Row term="Verknüpft">
            <ul className="flex flex-col">
              {linked.map((l) => (
                <li key={l.id}>
                  {l.found ? (
                    <button
                      type="button"
                      onClick={() => onOpenLinked(l.id)}
                      title={`${l.title} (${l.status})`}
                      className="text-accent inline-flex min-h-11 items-baseline gap-2 py-2.5 text-left underline underline-offset-2"
                    >
                      <LogoMark org={orgOf(l.id)} size={18} className="self-center" />
                      <span className="font-mono text-[13px]">{l.id}</span>
                      <span className="line-clamp-2 min-w-0">{l.title}</span>
                    </button>
                  ) : (
                    <span className="text-muted" title="ID nicht gefunden">
                      <span className="font-mono text-[13px]">{l.id}</span> (nicht gefunden)
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Row>
        )}
      </dl>

      <section aria-label="Notiz" className="flex flex-col gap-2">
        <h4 className="font-display text-muted text-[13px] leading-[18px] font-semibold">Notiz</h4>
        {t.note ? (
          <p className="bg-surface-2 rounded-lg p-3 text-[15px] leading-5 whitespace-pre-line">
            {t.note}
          </p>
        ) : (
          <p className="text-muted text-[15px]">Noch keine Notiz.</p>
        )}
        {writable && (
          <>
            <label htmlFor="detail-note" className="sr-only">
              Neue Notiz
            </label>
            <textarea
              id="detail-note"
              rows={3}
              value={note}
              disabled={!online}
              placeholder="Notiz ergänzen, wird mit Datum angehängt"
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  saveNote();
                }
              }}
              className={cn(controlClass, 'resize-y')}
            />
            <div className="flex flex-wrap items-center justify-end gap-3">
              <span className="text-muted mr-auto hidden text-[13px] lg:inline">
                Strg+Enter speichert
              </span>
              <QueueButton kind="todos" id={t.id} text={note} onQueued={() => setNote('')} />
              <Button
                type="button"
                variant="outline"
                disabled={!note.trim() || !canWrite}
                title={online ? undefined : offlineHint}
                onClick={saveNote}
              >
                Notiz speichern
              </Button>
            </div>
            <QueuedNote kind="todos" id={t.id} />
          </>
        )}
      </section>

      <footer className="border-line text-muted flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t pt-3 font-mono text-[13px]">
        <span>
          {t.created && <>erfasst {t.created}</>}
          {t.created && t.touched && ' · '}
          {t.touched && <>bearbeitet {formatShort(t.touched, today)}</>}
        </span>
        <a
          href={sheetUrl(t)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent inline-flex min-h-11 items-center gap-1 font-body text-[15px] underline underline-offset-2"
        >
          Im Sheet öffnen
          <ExternalLink className="size-3.5" aria-hidden="true" />
          <span className="sr-only">(neuer Tab)</span>
        </a>
      </footer>
    </div>
  );
}
