import { useSyncExternalStore } from 'react';
import { usePsngVideo } from './settings';
import { useTheme } from './theme';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function getReducedMotion(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.(REDUCED_MOTION_QUERY)?.matches ?? false);
}

function subscribeReducedMotion(onChange: () => void): () => void {
  const mql = typeof window !== 'undefined' ? window.matchMedia?.(REDUCED_MOTION_QUERY) : undefined;
  if (!mql) return () => {};
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

/**
 * Effekt-Ebenen der Themes: drei leere Flächen hinter dem Inhalt (fest, ohne Klicks, für Screenreader
 * unsichtbar) und ein SVG-Filter für Verzerrungen. Was darauf zu sehen ist, bestimmt allein die Palette
 * in src/ui/themes.css (Abschnitt „Effekte“). Der Standard „psng“ blendet die Ebenen aus.
 */
export function FxLayer() {
  const { palette } = useTheme();
  const [video] = usePsngVideo();
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false,
  );
  const rate = video === 'downward' ? 0.25 : 1;
  const applyRate = (el: HTMLVideoElement | null) => {
    if (!el) return;
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
  };

  return (
    <div className="fx" aria-hidden="true">
      <svg className="absolute size-0" focusable="false">
        {/* Weiche Wellen-Verzerrung, statisch (bewegt wird nur die Ebene selbst). */}
        <filter id="fx-warp" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.009" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="70" />
        </filter>
      </svg>
      {palette === 'netz' && !reducedMotion && (
        <video
          key={video}
          ref={applyRate}
          className="fx-video"
          src={video === 'downward' ? '/videos/psng-net-downward.mp4' : '/videos/psng-net-forward.mp4'}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          onLoadedMetadata={(e) => applyRate(e.currentTarget)}
          onPlay={(e) => applyRate(e.currentTarget)}
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      <i className="fx-a" />
      <i className="fx-b" />
      <i className="fx-c" />
    </div>
  );
}
