import { ChevronDown } from 'lucide-react';
import type { Mood, MoodTone } from '@/domain/mood';

/** Halbkreis von links (0) nach rechts (100). Die Länge zählt über `pathLength` in Punkten. */
const ARC = 'M 8 62 A 54 54 0 0 1 116 62';

const TONE: Record<MoodTone, string> = {
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  crit: 'var(--crit)',
};

/**
 * Mood-Meter: ein schmaler Bogen, gefüllt bis zum Wert, die Zahl in der Mitte.
 * Das Label steht daneben als Text (Status nie nur über Farbe).
 */
export function MoodGauge({ mood, className }: { mood: Mood; className?: string }) {
  const score = Math.max(0, Math.min(100, mood.score));
  return (
    <svg
      viewBox="0 0 124 70"
      role="img"
      aria-label={`Stimmung: ${mood.level.label}, ${score} von 100`}
      className={className}
    >
      <g fill="none" strokeWidth="7" strokeLinecap="round">
        <path d={ARC} stroke="var(--line)" />
        {score > 0 && (
          <path
            d={ARC}
            pathLength={100}
            stroke={TONE[mood.level.tone]}
            strokeDasharray={`${score} 200`}
            className="motion-safe:transition-[stroke-dasharray] motion-safe:duration-500"
          />
        )}
      </g>
      <text
        x="62"
        y="61"
        textAnchor="middle"
        fontSize="32"
        fontWeight="600"
        fill="var(--fg)"
        className="font-display"
        aria-hidden="true"
      >
        {score}
      </text>
    </svg>
  );
}

/**
 * Meter mit Label und aufklappbaren Gründen. Wird auf To-dos, Talks und
 * Kandidat:innen gezeigt, wenn das Mood-Meter in den Einstellungen an ist.
 */
export function MoodPanel({ mood, tour }: { mood: Mood; tour?: string }) {
  return (
    <div data-tour={tour} className="mt-4 flex items-start gap-5">
      <MoodGauge mood={mood} className="w-28 shrink-0" />
      <div className="min-w-0 pt-1">
        <p className="font-display text-lg leading-6 font-semibold">
          <span className="text-muted font-medium">Stimmung:</span> {mood.level.label}
        </p>
        {mood.factors.length > 0 && (
          <details className="group">
            <summary className="text-muted hover:text-fg inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm md:min-h-8 [&::-webkit-details-marker]:hidden">
              Woran das liegt
              <ChevronDown
                aria-hidden="true"
                className="size-4 group-open:rotate-180 motion-safe:transition-transform"
              />
            </summary>
            <ul className="text-muted flex flex-col gap-1 pb-1 text-sm">
              {mood.factors.map((f) => (
                <li key={f.text} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2">
                  <span className="text-right font-mono">
                    {f.value > 0 ? `+${f.value}` : f.value}
                  </span>
                  {f.text}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
