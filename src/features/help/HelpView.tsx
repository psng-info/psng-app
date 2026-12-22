import { ChevronRight, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  DOCS,
  FORMS,
  INTERN,
  INTERN_INTRO,
  SHEETS,
  formEditUrl,
  formFillUrl,
  sheetUrl,
  type DocSource,
  type FormSource,
  type InternLink,
  type SheetSource,
  type SourceRole,
} from '@/app/sources';
import { useHasRole } from '@/features/access/CurrentUser';
import { useShowBpsa } from '@/features/bpsa/useShowBpsa';
import { AI_ENABLED } from '@/data/config';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { useFeedback } from '@/features/feedback';
import { useIntro } from './useIntro';

/** Link in einen neuen Tab. Der Hinweis „(neuer Tab)“ ist für Screenreader. */
function Ext({
  href,
  children,
  icon = false,
  className,
}: {
  href: string;
  children: ReactNode;
  icon?: boolean;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'text-accent inline-flex min-h-11 items-center pointer-fine:min-h-9 gap-1.5 rounded-lg px-2 underline-offset-4 hover:underline focus-visible:underline',
        className,
      )}
    >
      <span>
        {children} <span className="sr-only">(neuer Tab)</span>
      </span>
      {icon && <ExternalLink className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />}
    </a>
  );
}

/** Hauptbereich der Seite (h2), standardmäßig eingeklappt. `<details>` bringt Tastatur und Zustand mit. */
function Main({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-line border-t last:border-b">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-lg px-1 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="text-muted size-5 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        <h2 className="font-display text-[19px] leading-7 font-semibold">{title}</h2>
      </summary>
      <div className="flex flex-col gap-1 pb-4 pl-4 sm:pl-7">{children}</div>
    </details>
  );
}

/** Unterpunkt eines Hauptbereichs (h3), eingerückt. */
function Group({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <details open className="group border-line border-t first:border-t-0">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-lg px-1 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="text-muted size-4 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        <h3 className="font-display text-[17px] leading-6 font-semibold">{title}</h3>
        {count !== undefined && <span className="text-muted font-mono text-[13px]">{count}</span>}
      </summary>
      <div className="pb-2 pl-6">{children}</div>
    </details>
  );
}

function List({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col pb-2">{children}</ul>;
}

function SheetItem({ sheet }: { sheet: SheetSource }) {
  return (
    <li className="border-line border-t py-2 first:border-t-0">
      <Ext href={sheetUrl(sheet.id)} icon className="font-medium">
        {sheet.title}
      </Ext>
      <p className="text-muted px-2 text-[13px] leading-[18px]">{sheet.note}</p>
      <ul aria-label={`Tabs in ${sheet.title}`} className="mt-1 flex flex-wrap gap-x-1">
        {sheet.tabs.map((tab) => (
          <li key={tab.gid}>
            <Ext href={sheetUrl(sheet.id, tab.gid)} icon>
              {tab.name}
            </Ext>
          </li>
        ))}
      </ul>
    </li>
  );
}

function FormItem({ form }: { form: FormSource }) {
  return (
    <li className="border-line flex flex-wrap items-center justify-between gap-x-4 border-t py-2 first:border-t-0">
      <div className="min-w-0 px-2">
        <p className="font-medium">{form.title}</p>
        {form.answers && <p className="text-muted text-[13px] leading-[18px]">{form.answers}</p>}
      </div>
      <div className="flex flex-wrap">
        <Ext href={formFillUrl(form.id)} icon>
          Ausfüllen
        </Ext>
        <Ext href={formEditUrl(form.id)} icon>
          Bearbeiten
        </Ext>
      </div>
    </li>
  );
}

function DocItem({ doc }: { doc: DocSource }) {
  return (
    <li className="border-line border-t py-2 first:border-t-0">
      <Ext href={doc.href} icon className="font-medium">
        {doc.title}
      </Ext>
      <p className="text-muted px-2 text-[13px] leading-[18px]">{doc.note}</p>
    </li>
  );
}

function InternItem({ link }: { link: InternLink }) {
  return (
    <li className="border-line border-t py-2 first:border-t-0">
      <Ext href={link.href} icon className="font-medium">
        {link.title}
      </Ext>
      <p className="text-muted px-2 text-[13px] leading-[18px]">{link.note}</p>
    </li>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1 py-2">
      <h4 className="font-semibold">{title}</h4>
      {children}
    </section>
  );
}

/** Ausführliche Erklärung. Mehr Platz als die Tour, deshalb mit Hintergrund. */
function Overview({ isHr }: { isHr: boolean }) {
  return (
    <div className="flex max-w-[65ch] flex-col gap-1 pb-2">
      <Part title="Wofür die App da ist">
        <p>
          Die Orga-App ist ein Ort für To-dos, Talks und Kandidat:innen des PSNG-Kernteams. Sie ist
          ein besseres Fenster auf die Google Sheets, kein Ersatz. Alles, was du hier siehst, liest
          die App direkt aus den Sheets, und alles, was du hier änderst, schreibt sie dorthin
          zurück. Wer weiter lieber im Sheet arbeitet, kann das tun. Formulare und Apps Scripts
          laufen unverändert.
        </p>
      </Part>
      <Part title="To-dos und das Owner-Prinzip">
        <p>
          Jedes To-do hat genau eine verantwortliche Person, den Owner (Spalte Owner im Sheet). Wer
          Owner ist, kümmert sich darum, dass es voran geht, muss aber nicht alles allein erledigen.
          „Wartet auf“ ist kein Owner, sondern nur ein Hinweis, worauf es hängt. To-dos ohne Owner
          liegen bei der Koordination und tauchen unter Status „Ohne Owner“ auf.
        </p>
      </Part>
      <Part title="Meine und Alle">
        <p>
          Die Startseite zeigt unter „Meine“ nur deine To-dos, nach Fälligkeit gruppiert:
          überfällig, diese Woche, später, ohne Deadline. „Alle“ zeigt das ganze Team, auch nach
          Person gefiltert. Oben liegen zugeklappt die Schlüsselziele mit Fortschritt. Der Knopf
          „Filter“ zeigt unter Status mit Zahl, was überfällig ist, diese Woche fällig ist oder
          wartet. Abhaken geht mit dem Kreis vor der Zeile. Die Zeile zeigt Titel, Person und
          Fälligkeit, alles andere steht im Detail. Mit „Rückgängig“ (Knopf links unten oder am
          Handy oben, Strg/Cmd+Z) nimmst du die letzten Änderungen zurück: bei To-dos auch ein neu
          angelegtes To-do, bei Talks Schritte, Eckdaten und Berichte, bei Kandidat:innen Status,
          Haken und Notizen. Das gilt nur in dieser Sitzung. Hat inzwischen jemand dieselbe Zelle im
          Sheet geändert, bleibt alles wie es ist. Geleerte Zeilen bleiben im Sheet stehen.
        </p>
      </Part>
      <Part title="Talks">
        <p>
          Jeder Talk hat einen Ablauf in Schritten, jeweils mit Owner und Fälligkeit. Im Talk stehen
          oben die drei nächsten Schritte zum Abhaken, darunter zugeklappt alle weiteren und die
          erledigten. Auf der Seite siehst du oben den nächsten Talk und den Handlungsbedarf: pro
          Talk der wichtigste Hinweis, rot nur bei Überfälligem. Nach dem Talk füllst du den
          Talk-Bericht direkt in der App aus. Er landet im Sheet, genau wie die Antworten aus dem
          Formular.
        </p>
      </Part>
      {isHr && (
        <Part title="Kandidat:innen">
          <p>
            Die Pipeline zeigt, wer in welcher Stufe steht, und der Handlungsbedarf, wo etwas
            wartet. Jede Person hat eine Checkliste und ihre Notizen, neue Notizen schreibst du
            direkt im Detail. Kontaktdaten erscheinen nur auf Klick und stehen nie in Listen. Dieser
            Bereich ist nur für die Rolle HR sichtbar.
          </p>
        </Part>
      )}
      <Part title="Sheets als Quelle">
        <p>
          Die Google Sheets sind die einzige Datenquelle. Die App speichert keine eigene Datenbank.
          Spalten dürfen im Sheet nicht umbenannt werden, weil Apps Scripts und die App sie über den
          Namen finden. Neue Felder kommen nur als neue Spalte am Ende. Unter „Quellen“ findest du
          alle Sheets mit Direktlinks.
        </p>
      </Part>
      <Part title="Datenschutz und Rechte">
        <p>
          Wer die App nutzen darf, steht im Tab Zugang. Was du wirklich lesen und ändern darfst,
          bestimmt aber die Freigabe der Sheets in Google Drive: Das HR-Sheet ist nur für Leute mit
          Rolle HR freigegeben. Die App nutzt kein Tracking und keine Drittdienste. HR-Daten werden
          nicht offline gespeichert, beim Abmelden löscht die App ihre Zwischenspeicher.
        </p>
      </Part>
      <Part title="Über die App">
        <p>
          Gebaut von Lennert van de Kreeke für das PSNG-Kernteam, entwickelt mit Claude Code
          (Anthropic).{' '}
          {AI_ENABLED
            ? 'KI-Funktionen („Mit Claude verarbeiten“) sind standardmäßig aus und lassen sich pro Gerät in den Einstellungen einschalten. Daten gehen erst dann an Claude (Anthropic), wenn du eine Verarbeitung ausdrücklich auslöst; was du selbst eingibst, geht vollständig mit. Aus den Sheets gehen keine Kontaktdaten mit, von Kandidat:innen nur Vorname und Pipeline-Angaben.'
            : 'Die App selbst nutzt keine KI und schickt keine Daten an Claude oder andere KI-Dienste.'}{' '}
          Team- und Speaker-Fotos stammen von psng.info. Schriften: Space Grotesk, Atkinson
          Hyperlegible und IBM Plex Mono (SIL Open Font License). Symbole: Lucide (ISC).
        </p>
      </Part>
    </div>
  );
}

/** `#/hilfe`: zwei Hauptbereiche, Erklärung (Tour, Überblick) und Quellen (Sheets, Formulare, Doku). */
export function HelpView() {
  const isHr = useHasRole('hr');
  const isBpsa = useShowBpsa();
  const { openIntro } = useIntro();
  const { openFeedback } = useFeedback();
  const isKoordination = useHasRole('koordination');
  const has: Record<SourceRole, boolean> = {
    hr: isHr,
    bpsa: isBpsa,
    koordination: isKoordination,
  };
  const allowed = (role: SourceRole | undefined) => role === undefined || has[role];

  const sheets = SHEETS.filter((s) => allowed(s.role));
  const docs = DOCS.filter((d) => allowed(d.role));
  const intern = INTERN.map((g) => ({
    ...g,
    links: g.links.filter((l) => allowed(l.role)),
  }));

  return (
    <section aria-labelledby="hilfe-title" className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 id="hilfe-title" className="font-display text-2xl leading-[30px] font-semibold">
          Quellen und Hilfe
        </h1>
        <p className="text-muted mt-1">
          Erklärung der App, wie das PSNG intern aufgebaut ist, sowie alle Sheets, Formulare und
          Doku.
        </p>
        <Button type="button" variant="outline" className="mt-3" onClick={openFeedback}>
          Feedback geben
        </Button>
      </div>

      <div>
        <Main title="Erklärung">
          <Group title="Tour starten">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-2">
              <p className="max-w-[48ch]">
                Die geführte Tour wechselt durch die App und zeigt, wo was liegt. Dauert etwa zwei
                Minuten.
              </p>
              <Button type="button" variant="outline" onClick={openIntro}>
                Tour starten
              </Button>
            </div>
          </Group>
          <Group title="Theme">
            <p className="max-w-[65ch] pb-2">
              In den Einstellungen gibt es neben Hell und Dunkel optionale Themes: Psychedelic,
              Medieval, Arcane und Love. Sie ändern nur Farben, Schriften und Rundungen, nichts an
              den Inhalten, und gelten nur auf diesem Gerät. Standard bleibt das ruhige PSNG-Design.
            </p>
          </Group>
          <Group title="Die App im Überblick">
            <Overview isHr={isHr} />
          </Group>
        </Main>
        <Main title="PSNG intern">
          <p className="text-muted max-w-[65ch] pb-1">{INTERN_INTRO}</p>
          {intern.map((g) => (
            <Group key={g.title} title={g.title} count={g.links.length || undefined}>
              {g.links.length > 0 && (
                <List>
                  {g.links.map((l) => (
                    <InternItem key={l.href} link={l} />
                  ))}
                </List>
              )}
              {g.hint && (
                <p className="text-muted px-2 pb-2 text-[13px] leading-[18px]">{g.hint}</p>
              )}
            </Group>
          ))}
        </Main>
        <Main title="Quellen">
          <Group title="Sheets" count={sheets.length}>
            <List>
              {sheets.map((s) => (
                <SheetItem key={s.id} sheet={s} />
              ))}
            </List>
          </Group>
          <Group title="Formulare" count={FORMS.length}>
            <List>
              {FORMS.map((f) => (
                <FormItem key={f.id} form={f} />
              ))}
            </List>
          </Group>
          <Group title="Doku" count={docs.length}>
            <List>
              {docs.map((d) => (
                <DocItem key={d.href} doc={d} />
              ))}
            </List>
          </Group>
        </Main>
        <Main title="Net of PSNG">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-2">
            <p className="text-muted max-w-[55ch] text-[13px] leading-[18px]">
              Interaktive 3D-Welt aus PSNG- und Partner-Logos. Die öffentliche Version liegt extern,
              die interne enthält zusätzlich die Team-Ansicht.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Ext href="https://netofpsng.psychedelicscience.eu" icon className="font-medium">
                Net of PSNG öffnen
              </Ext>
              <Ext href="/netof/" icon className="text-muted">
                Interne Team-Ansicht öffnen
              </Ext>
            </div>
          </div>
        </Main>
      </div>
    </section>
  );
}
