# ADR 0009: Optionale Themes über Tokens

Datum: 06.12.2026
Status: angenommen

## Kontext

Der Koordinator wünscht sich optionale, persönliche Farbwelten (Psychedelic, Medieval, Arcane, Love). Der Standard bleibt das ruhige, seriöse PSNG-Design. Spätere Änderungen an der App sollen in jedem Theme ohne Zusatzarbeit funktionieren, auch nach der Übergabe.

## Entscheidung

- **Nur Tokens.** Ein Theme ist ein Block `[data-palette='name']` in `src/ui/themes.css`. Er setzt Farb-Tokens (Hell und Dunkel mit `light-dark()`), `--font-display`, `--radius`, `--glass`, `--bg-gradient` und einige Hilfswerte (`--scrim`, `--shadow`). Komponenten kennen kein Theme.
- **Hell und Dunkel über `color-scheme`.** System folgt dem Gerät, `data-theme` erzwingt eine Seite. Dadurch steht jede Farbe nur einmal pro Palette in der Datei, auch der Standard in `tokens.css`.
- **Auswahl pro Gerät** in localStorage (`psng-palette`), gesetzt vor dem ersten Frame durch `public/theme-init.js` (eigene Datei wegen CSP) und nochmals in `main.tsx`. `<meta name="theme-color">` folgt zur Laufzeit dem Hintergrund.
- **Vorschau** in den Einstellungen: `data-palette` an einem einzelnen Element, ohne eigenen Farbcode.
- **Schutz vor Rückfall:** `src/ui/tokens.test.ts` schlägt bei rohen Farben außerhalb der Token-Dateien fehl und prüft WCAG AA für alle Paletten in Hell und Dunkel (Text, Links, Statusflächen, Verlaufsränder).
- **Schriften** selbst gehostet über fontsource, nur Latin und die genutzten Schnitte: Righteous, Cinzel, Orbitron, Playfair Display nur für Überschriften. Fließtext bleibt Atkinson Hyperlegible.
- **Bewegung:** Psychedelic und Arcane haben einen sehr langsamen Hintergrundverlauf. Er ist aus bei `prefers-reduced-motion`, `prefers-reduced-transparency` und `prefers-contrast: more` (dort ohne Verlauf).

## Folgen

- Vier zusätzliche Schriftpakete (sieben woff2-Dateien, je 6 bis 23 kB, zusammen etwa 100 kB). Sie werden nur geladen, wenn ein Theme sie braucht, liegen aber im Offline-Cache der App-Hülle.
- Ein neues Theme: Block in `themes.css`, Eintrag in `PALETTES`, Test läuft automatisch.
- Neue UI nutzt nur Tokens (`bg-surface`, `text-accent`, `var(--…)`). Wer einen rohen Farbwert schreibt, bricht den Test.

## Nachtrag 06.12.2026: Effekte und Kosmos

- **Effekt-Ebenen.** `src/app/FxLayer.tsx` legt drei leere Flächen (`.fx-a`, `.fx-b`, `.fx-c`) und einen SVG-Filter (`#fx-warp`, Wellen-Verzerrung) fest hinter den Inhalt. Was darauf liegt, steht nur in `themes.css` (Abschnitt „Effekte“): kreisender Regenbogen und verzerrte Ringe (Psychedelic), Pergament-Körnung und Kerzenlicht (Medieval), Gitter, Scanlines und Abtaststrahl (Arcane), Herzen und Funkeln (Love), Nebel, Sterne und Sternschnuppe (Kosmos). Muster sind Masken, ihre Farbe kommt aus Tokens.
- **Leuchten und Kanten** über Tokens: `--glow` (Hauptknöpfe), `--icon-glow` (aktives Symbol), `--heading-glow` (h1, h2), `--edge`/`--edge-v` (Kante an Kopfzeile, Tab-Leiste, Seitenleiste). Beim Standard alle aus.
- **Lesbarkeit.** Effekt-Farben heißen `--fx-1` ff. Der Test prüft Text und `muted` auf `--bg` plus 30 % jeder Effekt-Farbe. Dafür wurde `muted` in vier Themes leicht kräftiger. Listen und Karten liegen weiter auf deckenden Flächen.
- **Leistung.** Bewegt wird nur `transform` und `opacity`. Der kreisende Regenbogen ändert einen Winkel (`@property --fx-angle`) in Stufen, fünfmal pro Sekunde.
- **Aus** bei `prefers-reduced-motion` (stehen still), `prefers-reduced-transparency` und `prefers-contrast: more` (ganz weg), ebenso in Browsern ohne `light-dark()`.
- **Kosmos** nutzt Space Grotesk (schon im Paket), keine neue Abhängigkeit.
