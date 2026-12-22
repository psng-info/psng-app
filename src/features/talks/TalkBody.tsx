import {
  ChevronDown,
  ExternalLink,
  ListTodo,
  LoaderCircle,
  Lock,
  Pencil,
  Play,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { SHEET_IDS } from '@/data/config';
import { OFFLINE_HINT } from '@/data/online';
import { stepId } from '@/data/repos/talks';
import { useTodosData } from '@/data/repos/todos';
import { formatShort, relDays } from '@/domain/dates';
import { speakerPhoto } from '@/domain/photos';
import { col, type Row } from '@/domain/rows';
import { isProcessFlag, splitSteps } from '@/domain/talks/model';
import { cell, coord, hasYT, isHeld, isOff, onsite, tnOf } from '@/domain/talks/steps';
import { PHASES, type StepState, type Talk, type TalkSpeaker } from '@/domain/talks/types';
import { parseTodos, relatedTodos } from '@/domain/todos';
import {
  Avatar,
  OwnerChip,
  Pill,
  Signal,
  ProgressSegments,
  SegmentLegend,
  SubHeading,
} from '@/ui/blocks';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { Button } from '@/ui/shadcn/button';
import { Checkbox } from '@/ui/shadcn/checkbox';
import { cn } from '@/ui/lib/utils';
import { useTalkActions } from './actions';
import { ReportForm } from './ReportForm';
import {
  dueText,
  firstSpeakerForm,
  isUrl,
  linkText,
  progressOf,
  shortAnswer,
  STATUS_TEXT,
} from './format';

interface Ctx {
  today: Date;
  isMember: (owner: string) => boolean;
}

const DIVIDER = 'border-line border-t pt-5';

/**
 * Einklappbarer Abschnitt (`details`). Am Handy startet er zu, am Desktop (Detail als Spalte) offen,
 * außer mit `startClosed`. Wer ihn selbst auf- oder zuklappt, behält den Zustand.
 */
function Fold({
  summary,
  startClosed = false,
  className,
  children,
}: {
  summary: ReactNode;
  startClosed?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(isDesktop && !startClosed);
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className={cn('group/fold', className)}
    >
      <summary className="hover:text-fg text-muted flex min-h-11 cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-not-open/fold:-rotate-90"
        />
        <h4 className="font-display flex items-center gap-1.5 text-[13px] leading-[18px] font-semibold">
          {summary}
        </h4>
      </summary>
      <div className="pt-1">{children}</div>
    </details>
  );
}

/** Beschriftung und Wert, leere Werte fallen weg. */
function Facts({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false);
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Links({ value }: { value: string }) {
  const parts = value.split(/\s+/).filter(Boolean);
  if (!parts.length) return null;
  return (
    <span className="flex flex-col gap-0.5">
      {parts.map((p, i) =>
        isUrl(p) ? (
          <ExtLink key={i} href={p}>
            {linkText(p)}
          </ExtLink>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
}

/** Externer Link. Nur http(s): Zellinhalte wie `javascript:…` werden nie zu einem Link. */
function ExtLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  if (!isUrl(href)) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'text-accent -my-2 inline-flex min-h-11 items-center gap-1 underline underline-offset-2',
        className,
      )}
    >
      {children}
      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
    </a>
  );
}

const Prose = ({ children }: { children: string }) => (
  <p className="max-w-prose text-sm leading-relaxed whitespace-pre-line">{children}</p>
);

// --- Hinweise -----------------------------------------------------------

function FlagList({ talk }: { talk: Talk }) {
  const actions = useTalkActions();
  // Überfälliges, bald Fälliges und fehlende Owner zeigen die Schritte selbst.
  const flags = talk.flags.filter((f) => !isProcessFlag(f));
  if (!flags.length) return null;
  const busy = actions?.pendingTalks.has(talk.key) ?? false;
  return (
    <ul className="flex flex-col gap-2" aria-label="Hinweise">
      {flags.map((f, i) => (
        <li
          key={i}
          className="flex flex-col items-start gap-1 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2"
        >
          {/* Mobil steht der Hinweis unter dem Stichwort, damit der Text nicht versetzt beginnt. */}
          <Signal crit={f.level === 'crit'}>{f.tag}</Signal>
          <span className="min-w-0 sm:flex-1 sm:basis-56">{f.why}</span>
          {f.fix && actions && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy || actions.offline}
              title={actions.offline ? OFFLINE_HINT : undefined}
              onClick={() => f.fix && actions.applyFix(talk, f.fix)}
            >
              {f.fix.label}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

// --- Ablauf -------------------------------------------------------------

const SYMBOL: Record<StepState['status'], { glyph: string; cls: string }> = {
  done: { glyph: '✓', cls: 'text-accent font-bold' },
  implied: { glyph: '✓', cls: 'text-muted' },
  open: { glyph: '○', cls: 'text-fg' },
  unk: { glyph: '?', cls: 'text-muted' },
  na: { glyph: '–', cls: 'text-muted' },
};

function stepNote(s: StepState): string {
  if (s.lastNote?.note) return s.lastNote.note;
  if (s.status === 'unk') return 'nicht erfasst (vor der SOP)';
  if (s.status === 'implied') return 'vor dem Talk, nicht einzeln erfasst';
  if (s.isAuto) return 'automatisch aus dem Sheet';
  if (s.lastStatus) {
    const d = s.lastStatus.date;
    return `${s.lastStatus.status}${d ? ` · ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.` : ''}`;
  }
  return '';
}

function StepRow({ talk, step, ctx }: { talk: Talk; step: StepState; ctx: Ctx }) {
  const actions = useTalkActions();
  const sym = SYMBOL[step.status];
  const note = stepNote(step);
  const due = step.due && step.status === 'open' ? dueText(step.due, ctx.today) : null;
  const pending = actions?.pendingSteps.has(stepId(talk.key, step.def.key)) ?? false;
  const checkable = !!actions && (step.status === 'open' || step.status === 'unk');
  return (
    <li
      aria-busy={pending || undefined}
      className="border-line grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-1 gap-y-0 border-t py-0.5 first:border-t-0"
    >
      <span className="row-span-2 flex size-11 items-center justify-center self-start">
        {checkable ? (
          <Checkbox
            checked={pending}
            disabled={pending || actions.offline}
            title={actions.offline ? OFFLINE_HINT : undefined}
            onCheckedChange={() => actions.markDone(talk, step)}
            aria-label={`Als erledigt markieren: ${step.def.label}`}
            className="relative after:absolute after:-inset-3 after:content-['']"
          />
        ) : (
          <span aria-hidden="true" className={cn('font-mono text-base leading-5', sym.cls)}>
            {sym.glyph}
          </span>
        )}
      </span>
      <div
        className={cn(
          'min-w-0 pt-2.5 pb-1 text-[15px] leading-5',
          step.status === 'done' || step.status === 'implied' || step.status === 'unk'
            ? 'text-muted'
            : '',
        )}
      >
        <span className="sr-only">{STATUS_TEXT[step.status]}: </span>
        <span className={cn('break-words', pending && 'line-through')}>{step.def.label}</span>
        {note && <span className="text-muted block text-xs leading-snug">{note}</span>}
        {pending && (
          <span role="status" className="text-accent mt-0.5 flex items-center gap-1.5 text-xs">
            <LoaderCircle className="size-3.5 motion-safe:animate-spin" aria-hidden="true" />
            Speichert …
          </span>
        )}
      </div>
      {step.status !== 'implied' && (
        <div className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-0">
          {due && step.due && (
            <span
              className={cn('font-mono text-xs', due.tone === 'late' ? 'text-crit' : 'text-muted')}
            >
              {formatShort(step.due, ctx.today)} · {due.text}
            </span>
          )}
          {actions ? (
            <button
              type="button"
              onClick={() => actions.editStep(talk, step)}
              disabled={actions.offline}
              title={actions.offline ? OFFLINE_HINT : undefined}
              aria-label={`${step.def.label} bearbeiten, Owner: ${step.owner || 'fehlt'}`}
              data-tour="step-owner"
              className="hover:bg-surface-2 focus-visible:outline-accent -mx-1 -my-2.5 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 md:my-0 md:min-h-9"
            >
              {step.owner ? (
                <OwnerChip name={step.owner} member={ctx.isMember(step.owner)} />
              ) : (
                <span className="text-muted text-sm">Owner fehlt</span>
              )}
              <Pencil aria-hidden="true" className="text-muted size-3.5" />
            </button>
          ) : step.owner ? (
            <OwnerChip name={step.owner} member={ctx.isMember(step.owner)} />
          ) : (
            <span className="text-muted text-sm">Owner fehlt</span>
          )}
        </div>
      )}
    </li>
  );
}

/** Die nächsten offenen Schritte ganz oben, zum direkten Abhaken. */
function NextSteps({ talk, ctx }: { talk: Talk; ctx: Ctx }) {
  const { next, later, done } = splitSteps(talk);
  if (next.length === 0 && (done.length === 0 || later.some((s) => s.status === 'unk')))
    return null;
  return (
    <section aria-label="Als Nächstes" data-tour="talk-next-steps">
      <SubHeading className="text-fg mb-1 text-[15px] leading-5">Als Nächstes</SubHeading>
      {next.length > 0 ? (
        <ul>
          {next.map((s) => (
            <StepRow key={s.def.key} talk={talk} step={s} ctx={ctx} />
          ))}
        </ul>
      ) : (
        <p className="text-muted text-[15px]">
          {later.length > 0 ? 'Bis zum Talk ist alles erledigt.' : 'Alle Schritte sind erledigt.'}
        </p>
      )}
    </section>
  );
}

/** Schritte nach Phase gegliedert, leere Phasen fehlen. */
function StepsByPhase({ talk, steps, ctx }: { talk: Talk; steps: StepState[]; ctx: Ctx }) {
  return (
    <div className="flex flex-col gap-3">
      {PHASES.map((name, i) => {
        const list = steps.filter((s) => s.def.phase === i);
        if (!list.length) return null;
        return (
          <div key={name}>
            <h5 className="text-muted text-[13px] leading-[18px] font-bold">{name}</h5>
            <ul>
              {list.map((s) => (
                <StepRow key={s.def.key} talk={talk} step={s} ctx={ctx} />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function Ablauf({ talk, ctx }: { talk: Talk; ctx: Ctx }) {
  const actions = useTalkActions();
  const p = progressOf(talk);
  const { later, done } = splitSteps(talk);
  const late = later.filter((s) => s.late).length;
  const na = talk.steps.filter((s) => s.status === 'na');
  const report = talk.steps.find((s) => s.def.key === 'Talk-Bericht');
  return (
    <div className="min-w-0">
      <div data-tour="talk-striche">
        <SubHeading className="mb-1">
          Ablauf · {p.done} von {p.total}
        </SubHeading>
        <ProgressSegments segments={p.segments} label={p.label} className="mb-2" />
        <SegmentLegend />
      </div>
      <div className="mt-2 flex flex-col">
        {later.length > 0 && (
          <Fold
            startClosed
            summary={
              <>
                Weitere Schritte
                <span className="font-body font-normal">
                  · {later.length}
                  {late > 0 && <span className="text-crit">, davon {late} überfällig</span>}
                </span>
              </>
            }
          >
            <StepsByPhase talk={talk} steps={later} ctx={ctx} />
          </Fold>
        )}
        {done.length > 0 && (
          <Fold
            startClosed
            summary={
              <>
                Erledigt<span className="font-body font-normal">· {done.length}</span>
              </>
            }
          >
            <StepsByPhase talk={talk} steps={done} ctx={ctx} />
          </Fold>
        )}
      </div>
      {/* Fester Platz: Wandert der Schritt „Talk-Bericht“ in eine andere Gruppe, bleibt die Eingabe erhalten. */}
      {actions && report && report.status !== 'na' && (
        <div className="mt-3" data-tour="talk-bericht">
          <SubHeading className="mb-1">Talk-Bericht</SubHeading>
          <ReportForm talk={talk} />
        </div>
      )}
      {na.length > 0 && !isOff(talk) && (
        <p className="text-muted mt-3 text-xs">Entfällt: {na.map((s) => s.def.key).join(', ')}</p>
      )}
    </div>
  );
}

// --- Eckdaten und Speaker -----------------------------------------------

function Eckdaten({ talk, ctx }: { talk: Talk; ctx: Ctx }) {
  const actions = useTalkActions();
  const saving = actions?.pendingTalks.has(talk.key) ?? false;
  const r = talk.raw;
  const form = firstSpeakerForm(talk);
  const owner = cell(r, 'Owner');
  const mod = talk.steps.find((s) => s.def.key === 'Moderation');
  const event = cell(r, 'Event-Link') || cell(r, 'Luma');
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <SubHeading className="mb-0">Eckdaten</SubHeading>
        {actions && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saving || actions.offline}
            title={actions.offline ? OFFLINE_HINT : undefined}
            onClick={() => actions.editFacts(talk)}
          >
            <Pencil aria-hidden="true" />
            Eckdaten bearbeiten
          </Button>
        )}
      </div>
      {saving && (
        <p role="status" className="text-accent mb-2 flex items-center gap-1.5 text-xs">
          <LoaderCircle className="size-3.5 motion-safe:animate-spin" aria-hidden="true" />
          Speichert …
        </p>
      )}
      <Facts
        items={[
          [
            'Datum',
            talk.date ? (
              <>
                <span className="font-mono text-[0.8125rem]">
                  {talk.date.toLocaleDateString('de-DE', {
                    weekday: 'short',
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })}
                  {cell(r, 'Uhrzeit') ? `, ${cell(r, 'Uhrzeit')}` : ''}
                </span>
                <span className="text-muted"> · {relDays(talk.date, ctx.today)}</span>
              </>
            ) : (
              <span className="text-muted">noch offen</span>
            ),
          ],
          [
            'Ort',
            cell(r, 'Ort') ||
              (onsite(talk) ? <span className="text-muted">Ort fehlt</span> : 'online'),
          ],
          ['Format', cell(r, 'Format')],
          ['Sprache', cell(r, 'Sprache')],
          ['Reihe', cell(r, 'Reihe')],
          ['Kooperation', cell(r, 'Kooperation')],
          [
            'Owner',
            owner ? (
              <OwnerChip name={owner} member={ctx.isMember(owner)} />
            ) : (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <OwnerChip name={coord(talk)} member={ctx.isMember(coord(talk))} />
                <span className="text-muted text-xs">Standard, nicht eingetragen</span>
              </span>
            ),
          ],
          ['Moderation', cell(r, 'Moderation') || mod?.lastNote?.note || ''],
          ['Event-Link', event ? <Links value={event} /> : ''],
          ['Veröffentlichung', cell(r, 'Veröffentlichung')],
          ...(form
            ? ([
                ['Livestream', shortAnswer(col(form, 'Livestream'))],
                ['Fotos', shortAnswer(col(form, 'Fotos vom Abend'))],
                ['Folien teilen', shortAnswer(col(form, 'Freigabe der Präsentationsfolien'))],
                ['Technik', col(form, 'Technik')],
                ['Interessenkonflikte', col(form, 'Interessenkonflikte')],
                ['Sonstiges', col(form, 'Sonstiges')],
              ] as [string, ReactNode][])
            : []),
        ]}
      />
    </div>
  );
}

function SpeakerBlock({ x }: { x: TalkSpeaker }) {
  const [showContact, setShowContact] = useState(false);
  const s: Row | Record<string, string> = x.speaker?.raw ?? {};
  const f = x.form;
  const pick = (k: string): string => (s as Record<string, string>)[k] ?? '';
  const mail = pick('E-Mail') || col(f, 'E-Mail');
  const tel = (pick('Telefon') || col(f, 'Handynummer')).replace(/^'/, '');
  const bio = pick('Bio') || col(f, 'Kurzbio');
  const links = pick('Website / Social') || col(f, 'Social Media');
  const photo = col(f, 'Porträtfoto');
  const status = pick('Status');
  return (
    <div className="border-line bg-bg flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Avatar name={x.name} src={speakerPhoto(x.name)} size={64} />
        <span className="font-display font-semibold">
          {[pick('Akad. Titel'), x.name].filter(Boolean).join(' ')}
        </span>
        {status && <Pill>{status}</Pill>}
        {!x.speaker && <Pill>nicht im Tab Speaker</Pill>}
      </div>
      <Facts
        items={[
          ['Affiliation', pick('Affiliation') || col(f, 'Affiliation')],
          ['Kontakt via', pick('Kontakt via (PSNG)')],
          ['Empfohlen von', pick('Empfohlen von')],
          [
            'Endorsement',
            pick('Endorsement') ? (
              <>
                {pick('Endorsement')}
                {pick('Endorsement-Text') && (
                  <span className="text-muted block">{pick('Endorsement-Text')}</span>
                )}
              </>
            ) : (
              ''
            ),
          ],
          ['Hat empfohlen', pick('Hat empfohlen')],
          ['Letzter Kontakt', pick('Letzter Kontakt')],
          ['Nächster Schritt', pick('Nächster Schritt')],
          ['Links', links ? <Links value={links} /> : ''],
          ['Foto', photo ? <Links value={photo} /> : ''],
        ]}
      />
      {bio && (
        <div>
          <p className="text-muted text-xs font-bold">Bio</p>
          <Prose>{bio}</Prose>
        </div>
      )}
      {pick('Notizen') && (
        <div>
          <p className="text-muted text-xs font-bold">Notizen</p>
          <Prose>{pick('Notizen')}</Prose>
        </div>
      )}
      {(mail || tel) &&
        (showContact ? (
          <div className="border-line flex flex-col gap-1 rounded-md border border-dashed p-2 text-sm">
            {mail && (
              <span className="font-mono text-[0.8125rem] break-all">
                <a href={`mailto:${mail}`} className="underline underline-offset-2">
                  {mail}
                </a>
              </span>
            )}
            {tel && <span className="font-mono text-[0.8125rem]">{tel}</span>}
            <button
              type="button"
              onClick={() => setShowContact(false)}
              className="text-muted mt-1 min-h-11 self-start text-sm underline underline-offset-2"
            >
              Kontakt ausblenden
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowContact(true)}
            className="border-line hover:border-accent inline-flex min-h-11 items-center gap-2 self-start rounded-md border px-3 text-sm"
          >
            <Lock aria-hidden="true" className="size-4" />
            Kontakt anzeigen (nur intern)
          </button>
        ))}
    </div>
  );
}

// --- Nach dem Talk ------------------------------------------------------

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <div className="border-line bg-bg flex min-w-24 flex-col rounded-lg border px-3 py-1.5">
      <b className="font-mono text-[17px] leading-6 font-medium tabular-nums">{value || '–'}</b>
      <span className="text-muted text-[13px] leading-[18px]">{label}</span>
    </div>
  );
}

function AfterTalk({ talk }: { talk: Talk }) {
  const r = talk.raw;
  const good = cell(r, 'Was gut lief');
  const bad = cell(r, 'Was schlecht lief');
  const tn = tnOf(talk);
  return (
    <div className={cn(DIVIDER, 'flex flex-col gap-3')}>
      <SubHeading className="mb-0">Nach dem Talk</SubHeading>
      <div className="flex flex-wrap gap-2">
        <Kpi value={cell(r, 'TN vor Ort')} label="TN vor Ort" />
        <Kpi value={cell(r, 'TN online')} label="TN online" />
        <Kpi value={tn ? String(tn) : ''} label="TN gesamt" />
        <Kpi value={cell(r, 'Views nach 4 Wo.')} label="Views nach 4 Wo." />
      </div>
      {hasYT(talk) && isUrl(cell(r, 'YouTube-Link')) ? (
        <ExtLink href={cell(r, 'YouTube-Link')} className="self-start font-bold">
          <Play aria-hidden="true" className="size-3.5" />
          Aufnahme auf YouTube
        </ExtLink>
      ) : (
        <p className="text-muted text-sm">
          {/^nein/i.test(cell(r, 'Veröffentlichung'))
            ? 'Keine Veröffentlichung (Freigabe = nein).'
            : 'Noch kein YouTube-Link.'}
        </p>
      )}
      <Facts
        items={[
          ['Lief gut', good ? <Prose>{good}</Prose> : ''],
          ['Verbessern', bad ? <Prose>{bad}</Prose> : ''],
        ]}
      />
      {talk.reports.map((p) => {
        const keys = Object.keys(p).filter((h) => h !== '_row' && h !== 'Lecture' && p[h]);
        const by = cell(p, 'Ausgefüllt von');
        const stamp = cell(p, 'Zeitstempel').slice(0, 10);
        return (
          <details key={p._row} className="border-line bg-bg rounded-lg border">
            <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">
              Talk-Bericht{by ? ` von ${by}` : ''}
              {stamp ? ` · ${stamp}` : ''}
            </summary>
            <div className="border-line border-t p-3">
              <Facts items={keys.map((h) => [h, cell(p, h)] as [string, ReactNode])} />
            </div>
          </details>
        );
      })}
    </div>
  );
}

// --- Verknüpfte To-dos ---------------------------------------------------

/** Wird nur gemountet, wenn die Karte offen ist (TalkBody), lädt dann die To-dos. */
function RelatedTodos({ talk, today }: { talk: Talk; today: Date }) {
  const query = useTodosData();
  const list = useMemo(() => {
    if (!query.data) return [];
    const related = relatedTodos(parseTodos(query.data, today), talk, today);
    return [...related].sort((a, b) => Number(a.isDone) - Number(b.isDone));
  }, [query.data, talk, today]);
  return (
    <Fold
      className={DIVIDER}

      summary={
        <span className="inline-flex items-center gap-1.5">
          <ListTodo aria-hidden="true" className="size-4" />
          Verknüpfte To-dos ({query.data ? list.length : '…'})
        </span>
      }
    >
      {query.isError ? (
        <p className="text-muted text-sm">Die To-dos konnten nicht geladen werden.</p>
      ) : !query.data ? (
        <p role="status" className="text-muted text-sm">
          To-dos werden geladen …
        </p>
      ) : list.length === 0 ? (
        <p className="text-muted text-sm">Keine verknüpften To-dos.</p>
      ) : (
        <ul className="flex flex-col">
          {list.map((t) => (
            <li key={t.id || t.row} className="border-line border-t first:border-t-0">
              <a
                href={`#/todos/${encodeURIComponent(t.id)}`}
                className="hover:bg-accent-soft grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-md px-1 py-2 text-sm"
              >
                <span className="text-muted font-mono text-xs">{t.id}</span>
                <span className={cn('break-words', t.isDone && 'text-muted line-through')}>
                  {t.title}
                </span>
                <Pill tone={t.isDone ? 'ok' : t.late ? 'crit' : 'neutral'}>
                  {t.isDone ? 'erledigt' : t.late ? 'überfällig' : t.status}
                </Pill>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Fold>
  );
}

// --- Gesamt -------------------------------------------------------------

/**
 * Inhalt des Talk-Details in einer Spalte: Als Nächstes, Hinweise, Ablauf, Eckdaten, Speaker, Abstract,
 * Nachbereitung, verknüpfte To-dos, Notizen. Der Kopf (Titel, Schließen) kommt von TalkDetail.
 */
export function TalkBody({ talk, ctx }: { talk: Talk; ctx: Ctx }) {
  const r = talk.raw;
  const sheetUrl = `https://docs.google.com/spreadsheets/d/${SHEET_IDS.lectures}/edit#gid=0&range=A${talk.row}`;
  return (
    <div className="flex flex-col gap-5">
      <NextSteps talk={talk} ctx={ctx} />
      <FlagList talk={talk} />
      <Ablauf talk={talk} ctx={ctx} />
      <div className={DIVIDER}>
        <Eckdaten talk={talk} ctx={ctx} />
      </div>
      <div className={cn(DIVIDER, 'flex flex-col gap-3')}>
        <SubHeading className="mb-0">
          {talk.speakers.length > 1 ? 'Speaker:innen' : 'Speaker'}
        </SubHeading>
        {talk.speakers.map((x) => (
          <SpeakerBlock key={x.name} x={x} />
        ))}
      </div>
      {cell(r, 'Abstract') && (
        <Fold summary="Abstract" className={DIVIDER}>
          <Prose>{cell(r, 'Abstract')}</Prose>
        </Fold>
      )}
      {isHeld(talk) && <AfterTalk talk={talk} />}
      <RelatedTodos talk={talk} today={ctx.today} />
      {cell(r, 'Notizen') && (
        <Fold summary="Notizen" className={DIVIDER}>
          <Prose>{cell(r, 'Notizen')}</Prose>
        </Fold>
      )}
      <div className="border-line flex justify-end border-t pt-3">
        <ExtLink href={sheetUrl} className="min-h-11 py-2 text-sm">
          Zeile {talk.row} im Sheet
        </ExtLink>
      </div>
    </div>
  );
}

export type { Ctx as TalkCtx };
