import type { CSSProperties } from 'react';

/** Laborjournal-Moment: ein paar kleine Punkte steigen auf und blenden aus. Nur CSS, ohne Klicks. */
const COLORS = ['var(--accent-brand)', 'var(--accent2)', 'var(--ok)'] as const;
const DOTS = Array.from({ length: 36 }, (_, i) => ({
  left: 6 + ((i * 53) % 88),
  size: 4 + ((i * 7) % 9),
  delay: ((i * 37) % 60) / 100,
  dur: 1.8 + ((i * 11) % 8) / 10,
  drift: ((i * 29) % 41) - 20,
  color: COLORS[i % 3],
  ring: i % 4 === 0,
}));

export function Confetti() {
  return (
    <div aria-hidden="true" className="confetti">
      {DOTS.map((d, i) => {
        const style: CSSProperties & Record<'--drift', string> = {
          left: `${d.left}%`,
          width: d.size,
          height: d.size,
          animationDelay: `${d.delay}s`,
          animationDuration: `${d.dur}s`,
          '--drift': `${d.drift}px`,
          ...(d.ring
            ? { border: `1.5px solid ${d.color}`, background: 'transparent' }
            : { background: d.color }),
        };
        return <span key={i} className="confetti-dot" style={style} />;
      })}
    </div>
  );
}
