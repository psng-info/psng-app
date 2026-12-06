import { ChevronDown, Pencil, X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { OFFLINE_HINT, useOnline } from '@/data/online';
import { formatDate, parseDate } from '@/domain/dates';
import { formAnswers, progress, STEPS, type HrSet, type Person, type Step } from '@/domain/hr';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { Checkbox } from '@/ui/shadcn/checkbox';
import { SheetTitle } from '@/ui/shadcn/sheet';
import { ContactReveal } from './ContactReveal';
import { DateText, FlagPill, ProgressBar, StageBadge } from './parts';

interface Props {
  person: Person;
  today: Date;
  onEdit: (person: Person, set: HrSet) => void;
  onStatus: (person: Person) => void;
  onReview: (person: Person) => void;
  /** Im Bottom-Sheet: Name ist der Sheet-Titel, das Sheet bringt sein eigenes Schließen mit. */
  inSheet: boolean;
  onClose: () => void;
}

function Fact({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cn('flex flex-col', wide && 'col-span-2')}>
      <dt className="text-muted text-xs">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

/** Detail einer Person: Stand, Checkliste, Status ändern, Kontakt nur auf Klick. Rechte Spalte oder Bottom-Sheet. */
export function PersonDetail({
  person: p,
  today,
  onEdit,
  onStatus,
  onReview,
  inSheet,
  onClose,
}: Props) {
  const online = useOnline();
  const g = progress(p);
  const k = p.k;
  const where = [k['Stadt / Uni'], k['Status & Fach']].filter(Boolean).join(' · ');
  const answers = formAnswers(p);
  const note = p.note;
  const noteText = note?.['Notiz'] ?? '';

  return (
    <div className="flex flex-col gap-4">
      <header>
        <div className="flex items-center gap-2">
          <StageBadge stage={p.stage} />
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
            <SheetTitle className="text-[17px] leading-6 break-words">{p.name}</SheetTitle>
          ) : (
            <h3 className="font-display text-[17px] leading-6 font-semibold break-words">
              {p.name}
            </h3>
          )}
          {where && <p className="text-muted text-[15px] leading-5 break-words">{where}</p>}
        </div>
      </header>

      {p.flags.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Handlungsbedarf">
          {p.flags.map((f) => (
            <li key={f.tag}>
              <FlagPill flag={f} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-1.5">
        <ProgressBar progress={g} />
        <p className="text-muted text-sm">{g.text}</p>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
        {k['Interesse / Bereich'] && (
          <Fact wide label="Interesse">
            {k['Interesse / Bereich']}
          </Fact>
        )}
        {k['Zeit pro Woche'] && <Fact label="Zeit pro Woche">{k['Zeit pro Woche']}</Fact>}
        {!p.formOnly && <Fact label="Buddy">{k['Buddy'] || '–'}</Fact>}
        {!p.formOnly && (
          <>
            <Fact label="1:1 am">
              <DateText d={parseDate(k['1:1 am'])} today={today} />
            </Fact>
            <Fact label="Deadline">
              <DateText d={p.dl} today={today} />
            </Fact>
            <Fact label="Letzter Kontakt">
              <DateText d={p.last} today={today} />
            </Fact>
            {p.wv && (
              <Fact label="Wiedervorlage">
                <DateText d={p.wv} today={today} />
              </Fact>
            )}
            {k['Probeaufgabe'] && (
              <Fact wide label="Probeaufgabe">
                {k['Probeaufgabe']}
              </Fact>
            )}
            {k['Review / Ergebnis'] && (
              <Fact wide label="Review">
                {k['Review / Ergebnis']}
              </Fact>
            )}
          </>
        )}
      </dl>

      {(noteText || k['Kommentar']) && (
        <div className="bg-surface-2 rounded-lg p-3">
          <p className="text-muted text-xs">
            {noteText
              ? `Letzte Notiz${note?.['Datum'] ? ` · ${note['Datum']}` : ''}${note?.['Von'] ? ` · ${note['Von']}` : ''}`
              : 'Kommentar'}
          </p>
          <p className="mt-1 line-clamp-4 text-sm whitespace-pre-wrap">
            {noteText || k['Kommentar']}
          </p>
        </div>
      )}

      {p.editable && (
        <details className="group" data-tour="hr-checkliste" open>
          <summary className="hover:bg-surface-2 -mx-2 flex min-h-11 cursor-pointer items-center rounded-md px-2 text-[15px] font-medium">
            Checkliste
            <ChevronDown
              className="ml-auto size-4 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <ul className="mt-1 flex flex-col">
            {STEPS.map((st, i) => (
              <StepRow
                key={st.text}
                step={st}
                state={g.checks[i] ?? 'open'}
                value={st.col ? (k[st.col] ?? '') : ''}
                today={today}
                disabled={!online}
                onTick={(set) => onEdit(p, set)}
                onReview={() => onReview(p)}
              />
            ))}
          </ul>
        </details>
      )}

      {answers.length > 0 && (
        <details className="group">
          <summary className="hover:bg-surface-2 -mx-2 flex min-h-11 cursor-pointer items-center rounded-md px-2 text-sm font-medium">
            Formularantworten
            <ChevronDown
              className="ml-auto size-4 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <dl className="mt-1 flex flex-col gap-2">
            {answers.map((a) => (
              <Fact key={a.label} label={a.label}>
                {a.value}
              </Fact>
            ))}
          </dl>
        </details>
      )}

      <footer className="mt-auto flex flex-wrap items-center gap-2">
        <ContactReveal person={p} />
        {p.editable && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!online}
            title={online ? undefined : OFFLINE_HINT}
            onClick={() => onStatus(p)}
            data-tour="hr-status"
          >
            <Pencil aria-hidden="true" />
            Status ändern
          </Button>
        )}
      </footer>
    </div>
  );
}

function StepRow({
  step,
  state,
  value,
  today,
  disabled,
  onTick,
  onReview,
}: {
  step: Step;
  state: 'done' | 'implied' | 'open';
  value: string;
  today: Date;
  /** Offline: Häkchen und Ergebnis sind gesperrt (Schreiben braucht eine Verbindung). */
  disabled: boolean;
  onTick: (set: HrSet) => void;
  onReview: () => void;
}) {
  const done = state === 'done';
  const col = step.col;
  const id = useId();
  let control: ReactNode;
  let hint: string | null = null;

  if (step.kind === 'auto') {
    control = (
      <span className="inline-flex size-11 items-center justify-center text-sm" aria-hidden="true">
        {done ? '✓' : '○'}
      </span>
    );
    hint = done ? 'automatisch erkannt' : 'automatisch';
  } else if (step.kind === 'note') {
    control = (
      <Button type="button" variant="outline" size="sm" onClick={onReview} disabled={disabled}>
        {value ? 'Ergebnis ändern' : 'Ergebnis eintragen'}
      </Button>
    );
  } else if (step.kind === 'date') {
    control = (
      <Checkbox
        id={id}
        checked={done}
        disabled={done || disabled}
        onCheckedChange={(c) => c === true && col && onTick({ [col]: formatDate(today) })}
      />
    );
    hint = value || null;
  } else {
    control = (
      <Checkbox
        id={id}
        checked={done}
        disabled={disabled}
        onCheckedChange={(c) => col && onTick({ [col]: c === true })}
      />
    );
    hint = state === 'implied' ? 'gilt als erledigt' : null;
  }

  const labelled = step.kind === 'box' || step.kind === 'date';
  return (
    <li className="flex min-h-11 items-center gap-1">
      {labelled ? (
        <label htmlFor={id} className="flex min-h-11 flex-1 cursor-pointer items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center">{control}</span>
          <span className={cn('flex-1 text-sm', done && 'text-muted')}>
            {step.text}
            {hint && <span className="text-muted ml-2 font-mono text-xs">{hint}</span>}
          </span>
        </label>
      ) : (
        <div className="flex min-h-11 flex-1 items-center gap-1">
          {step.kind === 'auto' && control}
          <span className={cn('flex-1 text-sm', done && 'text-muted')}>
            {step.text}
            {hint && <span className="text-muted ml-2 text-xs">{hint}</span>}
          </span>
          {step.kind === 'note' && control}
        </div>
      )}
    </li>
  );
}
