import { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useMoodEnabled } from '@/app/settings';
import { useAddCandidateNote, useHrData, useUpdateCandidate } from '@/data/repos/hr';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { useCurrentUser } from '@/features/access/CurrentUser';
import {
  buildPeople,
  byProgress,
  CLOSED,
  flagGroups,
  formAnswers,
  hrMood,
  NO_STATUS,
  ONLY_FORM,
  STAGES,
  type HrSet,
  type Person,
} from '@/domain/hr';
import { norm } from '@/domain/text';
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  SearchBox,
  Section,
  Skeleton,
  StatFilters,
  ToolbarSelect,
} from '@/ui/blocks';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { Button } from '@/ui/shadcn/button';
import { Sheet, SheetContent } from '@/ui/shadcn/sheet';
import { AbortedList } from './AbortedList';
import { MoodGauge } from './MoodGauge';
import { useHrUndo } from './useHrUndo';
import { ActionList } from './ActionList';
import { PersonDetail } from './PersonDetail';
import { PersonRow } from './PersonRow';
import { StatusSheet, type SheetMode } from './StatusSheet';

const stageOf = (p: Person) => p.stage || NO_STATUS;

/** Suchtext einer Person. Bewusst ohne Mail, Telefon und Zeitstempel. */
function haystack(p: Person): string {
  return norm(
    [
      p.name,
      p.k['Stadt / Uni'],
      p.k['Interesse / Bereich'],
      p.k['Buddy'],
      p.k['Status & Fach'],
      ...formAnswers(p).map((a) => a.value),
    ].join(' '),
  );
}

/**
 * Kandidat:innen: Pipeline als Zahlenzeile (Text und Zahl), Handlungsbedarf als Zeilen, Personen als Zeilenliste.
 * Klick auf eine Person öffnet das Detail (ab 1024 px rechte Spalte, sonst Bottom-Sheet).
 */
export function HrView() {
  const query = useHrData();
  const hrUndo = useHrUndo();
  const update = useUpdateCandidate();
  const addNote = useAddCandidateNote();
  const user = useCurrentUser();
  const isDesktop = useIsDesktop();
  const [moodEnabled] = useMoodEnabled();
  const [today] = useState(() => new Date());
  const [stage, setStage] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [buddy, setBuddy] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ key: string; mode: SheetMode } | null>(null);

  const people = useMemo(
    () => (query.data ? buildPeople(query.data, today) : []),
    [query.data, today],
  );
  const groups = useMemo(() => flagGroups(people), [people]);
  const mood = useMemo(() => hrMood(people, today), [people, today]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of people) m.set(stageOf(p), (m.get(stageOf(p)) ?? 0) + 1);
    return m;
  }, [people]);

  const buddies = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of people) if (p.buddy) m.set(p.buddy, (m.get(p.buddy) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de'));
  }, [people]);

  const needle = norm(q);
  const shown = useMemo(
    () =>
      people
        .filter(
          (p) =>
            (!stage || stageOf(p) === stage) &&
            (!buddy || p.buddy === buddy) &&
            (!needle || haystack(p).includes(needle)),
        )
        .sort(byProgress),
    [people, stage, buddy, needle],
  );

  const active = shown.filter((p) => !p.closed);
  const results = shown.filter((p) => p.closed && p.stage !== 'Abbruch');
  const aborted = shown.filter((p) => p.stage === 'Abbruch');
  const filtered = !!(stage || buddy || needle);

  const openStages = [...STAGES.filter((s) => !CLOSED.has(s)), ONLY_FORM, NO_STATUS].filter(
    (s) => !(s === ONLY_FORM || s === NO_STATUS) || (counts.get(s) ?? 0) > 0,
  );
  const closedStages = STAGES.filter((s) => CLOSED.has(s));
  const extra = [...counts.keys()].filter(
    (s) => !(STAGES as readonly string[]).includes(s) && s !== ONLY_FORM && s !== NO_STATUS,
  );
  const entry = (s: string) => ({ key: s, label: s, count: counts.get(s) ?? 0 });
  const toggleStage = (s: string): void => setStage((cur) => (cur === s ? null : s));

  // mutateAsync statt mutate mit Rückruf: schnelle Folgeklicks dürfen den Rückgängig-Eintrag nicht verlieren.
  const edit = (p: Person, set: HrSet) => {
    update.mutateAsync({ key: p.key, name: p.name, set }).then(
      (change) => {
        if (change) hrUndo.candidateChanged(p.name, change);
      },
      () => undefined, // Fehler zeigt `update.error`
    );
  };
  const sheetPerson = sheet ? (people.find((p) => p.key === sheet.key) ?? null) : null;
  const selected = openKey ? (people.find((p) => p.key === openKey) ?? null) : null;
  const open = (p: Person): void => setOpenKey(p.key);
  const close = (): void => setOpenKey(null);
  const von = user.name.trim().split(/\s+/)[0] ?? '';
  const onAddNote = async (p: Person, text: string) => {
    const written = await addNote.mutateAsync({ person: p.name, text, von, today: new Date() });
    if (written) hrUndo.noteAdded(p.name, written);
  };

  // Esc schließt die Detailspalte, solange kein Sheet offen ist und nicht getippt wird.
  useEffect(() => {
    if (!selected || !isDesktop) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const t = e.target;
      if (t instanceof HTMLElement && /^(input|textarea|select)$/i.test(t.tagName)) return;
      if (document.querySelector('[role="dialog"]')) return;
      setOpenKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, isDesktop]);

  const clearAll = (): void => {
    setQ('');
    setStage(null);
    setBuddy('');
  };

  const errorMsg =
    query.error instanceof SheetsError
      ? query.error.message
      : 'Daten konnten nicht geladen werden.';

  const list = (title: string, people: Person[]) => (
    <Section title={title} count={String(people.length)}>
      <ul className="border-line bg-surface overflow-hidden rounded-[10px] border">
        {people.map((p) => (
          <PersonRow key={p.key} person={p} selected={openKey === p.key} onOpen={open} />
        ))}
      </ul>
    </Section>
  );

  const detail = selected && (
    <PersonDetail
      key={selected.key}
      person={selected}
      today={today}
      onEdit={edit}
      onStatus={(x) => setSheet({ key: x.key, mode: 'status' })}
      onReview={(x) => setSheet({ key: x.key, mode: 'review' })}
      onAddNote={onAddNote}
      inSheet={!isDesktop}
      onClose={close}
    />
  );

  return (
    <section aria-labelledby="hr-title" className="flex flex-col gap-6">
      <div>
        <PageHeader
          id="hr-title"
          title="Kandidat:innen"
          updatedAt={query.dataUpdatedAt}
          fetching={query.isFetching}
          failed={query.isError}
          onReload={() => void query.refetch()}
        />
        {query.data && moodEnabled && (
          <div data-tour="hr-mood" className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <MoodGauge mood={mood} className="w-48 shrink-0" />
            <div>
              <p className="flex items-baseline gap-2">
                <span className="font-medium">Stimmung: {mood.level.label}</span>
                <span className="text-muted font-mono text-sm">{mood.score}/100</span>
              </p>
              <details>
                <summary className="text-muted inline-flex min-h-11 cursor-pointer items-center text-sm md:min-h-9">
                  Woran das liegt
                </summary>
                <ul className="text-muted text-sm">
                  {mood.factors.map((f) => (
                    <li key={f.text}>
                      <span className="font-mono">{f.value > 0 ? `+${f.value}` : f.value}</span>{' '}
                      {f.text}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </div>
        )}
      </div>

      {query.isPending && (
        <div role="status" aria-busy="true" className="flex flex-col gap-3">
          <span className="sr-only">Daten werden geladen</span>
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-24" />
          <Skeleton className="h-40" />
        </div>
      )}
      {query.isError && (
        <ErrorBanner
          action={
            <Button type="button" variant="outline" onClick={() => void query.refetch()}>
              Erneut versuchen
            </Button>
          }
        >
          {errorMsg}
        </ErrorBanner>
      )}

      {update.isError && (
        <ErrorBanner
          action={
            <Button type="button" variant="ghost" size="sm" onClick={() => update.reset()}>
              Schließen
            </Button>
          }
        >
          Speichern fehlgeschlagen.{' '}
          {update.error instanceof SheetsError ? update.error.message : 'Bitte nochmal versuchen.'}
        </ErrorBanner>
      )}

      {query.data && (
        <>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
            <div className="flex min-w-0 flex-col gap-6">
              <Section title="Handlungsbedarf" count={String(groups.length)} tour="hr-actions">
                <ActionList groups={groups} onOpen={open} />
              </Section>

              <section aria-label="Personen" className="space-y-4">
                <Section title="Pipeline" tour="hr-pipeline">
                  <div className="flex flex-col gap-1">
                    <StatFilters
                      label="Pipeline nach Status"
                      entries={[...openStages, ...extra].map(entry)}
                      active={stage}
                      onToggle={toggleStage}
                    />
                    <StatFilters
                      label="Ergebnisse nach Status"
                      entries={closedStages.map(entry)}
                      active={stage}
                      onToggle={toggleStage}
                    />
                  </div>
                </Section>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex min-w-0 basis-full items-center gap-2 sm:max-w-xs sm:flex-1 sm:basis-auto">
                    <SearchBox
                      value={q}
                      onChange={setQ}
                      placeholder="Name, Stadt, Interesse"
                      label="Kandidat:innen durchsuchen"
                    />
                    {!isDesktop && (
                      <Button
                        type="button"
                        variant="outline"
                        aria-expanded={filtersOpen}
                        aria-controls="hr-filter"
                        onClick={() => setFiltersOpen((v) => !v)}
                      >
                        <SlidersHorizontal aria-hidden="true" />
                        Filter
                        {(stage || buddy) && (
                          <span className="bg-accent size-2 rounded-full" aria-label="aktiv" />
                        )}
                      </Button>
                    )}
                  </div>
                  <p className="text-muted font-mono text-[13px]" aria-live="polite">
                    {filtered ? `${shown.length} von ${people.length}` : people.length} Personen
                  </p>
                </div>
                {(isDesktop || filtersOpen) && (
                  <div
                    id="hr-filter"
                    role="group"
                    aria-label="Filter"
                    className="flex flex-wrap items-center gap-x-3 gap-y-2"
                  >
                    <ToolbarSelect
                      label="Status"
                      value={stage ?? ''}
                      onChange={(v) => setStage(v || null)}
                      options={[
                        { value: '', label: 'Alle Status' },
                        ...[...openStages, ...closedStages, ...extra]
                          .filter((s) => counts.get(s))
                          .map((s) => ({ value: s, label: `${s} (${counts.get(s) ?? 0})` })),
                      ]}
                    />
                    <ToolbarSelect
                      label="Buddy"
                      value={buddy}
                      onChange={setBuddy}
                      options={[
                        { value: '', label: 'Alle Buddys' },
                        ...buddies.map(([b, n]) => ({ value: b, label: `${b} (${n})` })),
                      ]}
                    />
                    {filtered && (
                      <button
                        type="button"
                        onClick={clearAll}
                        className="text-accent min-h-11 px-2 text-[15px] underline underline-offset-2 md:min-h-10"
                      >
                        Alle zurücksetzen
                      </button>
                    )}
                  </div>
                )}

                {shown.length === 0 && (
                  <EmptyState
                    action={
                      filtered ? (
                        <Button type="button" variant="outline" onClick={clearAll}>
                          Filter zurücksetzen
                        </Button>
                      ) : undefined
                    }
                  >
                    {people.length
                      ? 'Keine Treffer für diesen Filter.'
                      : 'Im Tab Kandidaten steht noch niemand.'}
                  </EmptyState>
                )}

                {active.length > 0 && list('Aktiv', active)}
                {results.length > 0 && list('Ergebnisse', results)}
                {aborted.length > 0 && (
                  <Section title="Abgebrochen" count={String(aborted.length)}>
                    <AbortedList people={aborted} today={today} />
                  </Section>
                )}
              </section>
            </div>

            {isDesktop && (
              <aside
                aria-label="Detail"
                className="border-line bg-surface sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-[10px] border p-5"
              >
                {detail ?? (
                  <div className="text-muted flex flex-col gap-2 py-6 text-[15px]">
                    <p className="font-display text-fg text-[17px] leading-6 font-semibold">
                      Person auswählen
                    </p>
                    <p>
                      Ein Klick auf eine Zeile zeigt hier Stand, Checkliste und Formularantworten.
                      Kontaktdaten erscheinen erst nach einem Klick auf „Kontakt anzeigen“.
                    </p>
                  </div>
                )}
              </aside>
            )}
          </div>
        </>
      )}

      {!isDesktop && (
        <Sheet open={!!selected} onOpenChange={(o) => !o && close()}>
          <SheetContent
            side="bottom"
            aria-describedby={undefined}
            className="glass mx-auto w-full max-w-xl"
          >
            {detail}
          </SheetContent>
        </Sheet>
      )}

      <StatusSheet
        person={sheetPerson}
        mode={sheet?.mode ?? 'status'}
        onClose={() => setSheet(null)}
        onStatus={(s) => {
          if (sheetPerson) edit(sheetPerson, { 'Pipeline-Status': s });
          setSheet(null);
        }}
        onReview={(text) => {
          if (sheetPerson) edit(sheetPerson, { 'Review / Ergebnis': text });
          setSheet(null);
        }}
      />
    </section>
  );
}
