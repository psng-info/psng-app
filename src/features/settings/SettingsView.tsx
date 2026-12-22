import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { useAiEnabled, useBpsaEnabled, useMoodEnabled, usePsngVideo, type PsngVideo } from '@/app/settings';
import { PALETTES, useTheme, type Theme } from '@/app/theme';
import { AI_ENABLED } from '@/data/config';
import { useHasRole } from '@/features/access/CurrentUser';
import { useFeedback } from '@/features/feedback';
import { useIntro } from '@/features/help/useIntro';
import { Section } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';

const THEMES: { value: Theme; label: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Hell', icon: Sun },
  { value: 'dark', label: 'Dunkel', icon: Moon },
];

/** Eine Zeile: Text links, Bedienelement rechts, dünne Trennlinie darüber. */
function Row({
  title,
  hint,
  children,
  labelId,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
  labelId?: string;
}) {
  return (
    <div className="border-line flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t py-4 first:border-t-0">
      <div className="min-w-0 flex-1 basis-64">
        <p id={labelId} className="font-medium">
          {title}
        </p>
        <p className="text-muted text-[13px] leading-[18px]">{hint}</p>
      </div>
      {children}
    </div>
  );
}

function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const name = useId();
  return (
    <fieldset className="m-0 flex min-w-0 border-0 p-0">
      <legend className="sr-only">Design</legend>
      <div className="bg-surface-2 flex gap-1 rounded-lg p-1">
        {THEMES.map(({ value, label, icon: Icon }) => (
          <label
            key={value}
            className={cn(
              'relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent-brand)]',
              theme === value ? 'bg-surface font-bold shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Kleine Vorschau einer Palette. `data-palette` am Element gibt ihm die Tokens dieser Palette. */
function PaletteSwatch({ value }: { value: (typeof PALETTES)[number]['value'] }) {
  return (
    <span
      data-palette={value}
      aria-hidden="true"
      className="bg-bg border-line-strong flex h-14 w-full items-stretch gap-1 overflow-hidden rounded-lg border p-1.5"
    >
      <span className="bg-surface border-line text-fg flex flex-1 items-center justify-center rounded-md border">
        <span className="font-display text-lg leading-none font-semibold">Aa</span>
      </span>
      <span className="flex w-4 flex-col gap-1">
        <span className="bg-accent flex-1 rounded-sm" />
        <span className="bg-accent2 flex-1 rounded-sm" />
        <span className="bg-accent-soft flex-1 rounded-sm" />
      </span>
    </span>
  );
}

function PaletteChoice() {
  const { palette, setPalette } = useTheme();
  const [video, setVideo] = usePsngVideo();
  const name = useId();
  return (
    <fieldset className="m-0 w-full min-w-0 border-0 p-0">
      <legend className="sr-only">Theme</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PALETTES.map(({ value, label }) => {
          const selected = palette === value;
          const cardClass = cn(
            'relative flex min-h-11 cursor-pointer flex-col gap-2 rounded-lg border p-2 text-sm',
            'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent-brand)]',
            selected ? 'border-accent bg-surface font-bold' : 'border-line text-muted hover:text-fg',
          );
          const radio = (
            <input
              type="radio"
              name={name}
              value={value}
              checked={selected}
              aria-label={value === 'netz' ? label : undefined}
              onChange={() => setPalette(value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          );
          if (value !== 'netz') {
            return (
              <label key={value} className={cardClass}>
                {radio}
                <PaletteSwatch value={value} />
                <span className="flex items-center gap-1.5">
                  {selected && <Check className="size-4 shrink-0" aria-hidden="true" />}
                  {label}
                </span>
              </label>
            );
          }
          return (
            <div key={value} className={cardClass}>
              {radio}
              <PaletteSwatch value={value} />
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="pointer-events-none flex items-center gap-1.5" aria-hidden="true">
                  {selected && <Check className="size-4 shrink-0" aria-hidden="true" />}
                  {label}
                </span>
                <div
                  role="group"
                  aria-label="Net of PSNG Animation"
                  className="bg-surface-2 relative z-10 inline-flex gap-0.5 rounded-md p-0.5 font-normal"
                >
                  {(
                    [
                      ['forward', 'A', 'Animation A: Vorwärts'],
                      ['downward', 'B', 'Animation B: Abwärts'],
                    ] as [PsngVideo, string, string][]
                  ).map(([opt, shortLabel, fullLabel]) => {
                    const active = selected && video === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        aria-label={fullLabel}
                        aria-pressed={active}
                        onClick={() => {
                          setPalette('netz');
                          setVideo(opt);
                        }}
                        className={cn(
                          'inline-flex min-h-7 cursor-pointer items-center gap-1 rounded px-2 text-xs',
                          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-brand)]',
                          active ? 'bg-surface text-fg font-bold shadow-xs' : 'text-muted hover:text-fg',
                        )}
                      >
                        {active && <Check className="size-3 shrink-0" aria-hidden="true" />}
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

function ToggleSwitch({
  on,
  onToggle,
  labelId,
}: {
  on: boolean;
  onToggle: () => void;
  labelId: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelId}
      onClick={onToggle}
      className="inline-flex min-h-11 items-center gap-3 rounded-lg px-1"
    >
      <span className="text-muted w-6 text-right text-sm" aria-hidden="true">
        {on ? 'An' : 'Aus'}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'relative h-6 w-11 rounded-full border transition-colors',
          on ? 'bg-accent border-accent' : 'bg-surface-2 border-line-strong',
        )}
      >
        <span
          className={cn(
            'bg-surface absolute top-0.5 size-4.5 rounded-full shadow-sm transition-[left]',
            on ? 'left-[22px]' : 'left-0.5',
          )}
        />
      </span>
    </button>
  );
}

/** `#/einstellungen`: Design, Mood-Meter, BPSA anzeigen (nur Rolle bpsa), optionale KI-Funktionen und „Kurz erklärt“. Gilt pro Gerät. */
export function SettingsView() {
  const { openIntro } = useIntro();
  const { openFeedback } = useFeedback();
  const moodLabel = useId();
  const aiLabel = useId();
  const bpsaLabel = useId();
  const hasBpsa = useHasRole('bpsa');
  const [bpsaOn, setBpsaOn] = useBpsaEnabled();
  const [moodOn, setMoodOn] = useMoodEnabled();
  const [aiOn, setAiOn] = useAiEnabled();
  return (
    <section aria-labelledby="einstellungen-title" className="flex max-w-3xl flex-col gap-8">
      <div>
        <h1 id="einstellungen-title" className="font-display text-2xl leading-[30px] font-semibold">
          Einstellungen
        </h1>
        <p className="text-muted mt-1">Gilt nur für dieses Gerät.</p>
      </div>

      <Section title="Darstellung">
        <Row title="Design" hint="System folgt der Einstellung deines Geräts.">
          <ThemeChoice />
        </Row>
        <Row
          title="Theme"
          hint="Persönliche Farbwelt, nur auf diesem Gerät. Der Standard bleibt ruhig und seriös."
        >
          <PaletteChoice />
        </Row>
        <Row
          title="Mood-Meter"
          hint="Zeigt auf den Seiten To-dos, Talks und Kandidat:innen die Stimmung als Bogen von 0 bis 100."
          labelId={moodLabel}
        >
          <ToggleSwitch on={moodOn} onToggle={() => setMoodOn(!moodOn)} labelId={moodLabel} />
        </Row>
        {hasBpsa && (
          <Row
            title="BPSA anzeigen"
            hint="Aus blendet den Tab BPSA und alle BPSA-To-dos aus. Gemeinsame Talks bleiben sichtbar."
            labelId={bpsaLabel}
          >
            <ToggleSwitch on={bpsaOn} onToggle={() => setBpsaOn(!bpsaOn)} labelId={bpsaLabel} />
          </Row>
        )}
      </Section>

      {AI_ENABLED && (
        <Section title="KI">
          <Row
            title="KI-Funktionen"
            hint="Schaltet „Mit Claude verarbeiten“ auf diesem Gerät ein. Daten gehen erst dann an Claude, wenn du eine Verarbeitung ausdrücklich auslöst."
            labelId={aiLabel}
          >
            <ToggleSwitch on={aiOn} onToggle={() => setAiOn(!aiOn)} labelId={aiLabel} />
          </Row>
        </Section>
      )}

      <Section title="Kurz erklärt">
        <Row title="Geführte Tour" hint="Zeigt in zwei Minuten, wo was in der App liegt.">
          <Button type="button" variant="outline" onClick={openIntro}>
            Tour starten
          </Button>
        </Row>
      </Section>

      <Section title="Rückmeldung">
        <Row
          title="Feedback geben"
          hint="Was hilft, was stört oder fehlt. Landet im eigenen Feedback-Sheet (Ordner IT)."
        >
          <Button type="button" variant="outline" onClick={openFeedback}>
            Feedback geben
          </Button>
        </Row>
      </Section>
    </section>
  );
}
