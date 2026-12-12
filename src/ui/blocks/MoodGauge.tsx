import type { Mood } from '@/domain/mood';

const CX = 100;
const CY = 100;
const R = 78;

/** Punkt auf dem Halbkreis: 0 liegt links, 100 rechts, 50 oben. */
function point(score: number, radius: number): [number, number] {
  const a = Math.PI * (1 - score / 100);
  return [CX + radius * Math.cos(a), CY - radius * Math.sin(a)];
}

function arc(from: number, to: number): string {
  const [x1, y1] = point(from, R);
  const [x2, y2] = point(to, R);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** Skalenbänder passend zu `moodLevel`: unter 20 kritisch, 20 bis 60 Warnung, ab 60 gut. */
const BANDS = [
  { from: 0, to: 19, color: 'var(--crit)' },
  { from: 21, to: 59, color: 'var(--warn)' },
  { from: 61, to: 100, color: 'var(--ok)' },
] as const;

/**
 * Mood-Meter als Tacho: Halbkreis-Skala von 0 bis 100 mit Nadel auf dem Wert.
 * Wert und Label stehen zusätzlich als Text daneben (Status nie nur über Farbe).
 */
export function MoodGauge({ mood, className }: { mood: Mood; className?: string }) {
  const score = Math.max(0, Math.min(100, mood.score));
  const [tx, ty] = point(score, R - 16);
  const [l0x, l0y] = point(0, R + 14);
  const [l1x, l1y] = point(100, R + 14);
  return (
    <svg
      viewBox="-16 0 232 124"
      role="img"
      aria-label={`Stimmung: ${mood.level.label}, ${score} von 100`}
      className={className}
    >
      <path
        d={arc(0, 100)}
        fill="none"
        stroke="var(--line)"
        strokeWidth="14"
        strokeLinecap="butt"
      />
      {BANDS.map((b) => (
        <path
          key={b.from}
          d={arc(b.from, b.to)}
          fill="none"
          stroke={b.color}
          strokeWidth="10"
          opacity="0.85"
        />
      ))}
      <text
        x={l0x}
        y={l0y}
        textAnchor="middle"
        fontSize="13"
        fill="var(--muted)"
        aria-hidden="true"
      >
        0
      </text>
      <text
        x={l1x}
        y={l1y}
        textAnchor="middle"
        fontSize="13"
        fill="var(--muted)"
        aria-hidden="true"
      >
        100
      </text>
      <line
        x1={CX}
        y1={CY}
        x2={tx}
        y2={ty}
        stroke="var(--fg)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx={CX} cy={CY} r="7" fill="var(--fg)" />
      <circle cx={CX} cy={CY} r="2.5" fill="var(--surface)" />
    </svg>
  );
}

/**
 * Tacho mit Label, Wert und aufklappbaren Gründen. Wird auf To-dos, Talks und
 * Kandidat:innen gezeigt, wenn das Mood-Meter in den Einstellungen an ist.
 */
export function MoodPanel({ mood, tour }: { mood: Mood; tour?: string }) {
  return (
    <div data-tour={tour} className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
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
                <span className="font-mono">{f.value > 0 ? `+${f.value}` : f.value}</span> {f.text}
              </li>
            ))}
          </ul>
        </details>
      </div>
    </div>
  );
}
