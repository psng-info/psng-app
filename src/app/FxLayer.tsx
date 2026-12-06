/**
 * Effekt-Ebenen der Themes: drei leere Flächen hinter dem Inhalt (fest, ohne Klicks, für Screenreader
 * unsichtbar) und ein SVG-Filter für Verzerrungen. Was darauf zu sehen ist, bestimmt allein die Palette
 * in src/ui/themes.css (Abschnitt „Effekte“). Der Standard „psng“ blendet die Ebenen aus.
 */
export function FxLayer() {
  return (
    <div className="fx" aria-hidden="true">
      <svg className="absolute size-0" focusable="false">
        {/* Weiche Wellen-Verzerrung, statisch (bewegt wird nur die Ebene selbst). */}
        <filter id="fx-warp" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.004 0.009" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="70" />
        </filter>
      </svg>
      <i className="fx-a" />
      <i className="fx-b" />
      <i className="fx-c" />
    </div>
  );
}
