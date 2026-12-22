# PSNG-App

Dieses Repo baut die Orga-App des Psychedelic Student Network Germany (PSNG). Sie ersetzt das bisherige Claude-Dashboard durch eine eigenständige Web-App, die das ganze Kernteam ohne Claude-Konto nutzen kann. Die fachliche Spezifikation steht in `docs/spec.md`. Die alte Referenz (`docs/reference/dashboard.html`) liegt nur lokal, sie ist nicht im Repo.

Lies diese Datei vor jeder Aufgabe. `CLAUDE.md` und `GEMINI.md` verweisen nur hierher, Regeln stehen allein in `AGENTS.md`. Wenn etwas unklar ist oder einer Anforderung widerspricht: fragen, nicht raten.

## Ziel und Prinzipien
1. **Nachhaltig vor clever.** Die App muss weiterlaufen, wenn Lennert die Koordination im März 2027 abgibt. Jemand mit wenig Erfahrung soll sie mit Claude Code pflegen können. Weniger Abhängigkeiten, weniger Magie, mehr Lesbarkeit.
2. **Sparsam.** Kein eigener Server, keine Datenbank, keine laufenden Kosten in v1 (ab v2 nur eine Serverless Function für KI). Jede neue Abhängigkeit braucht einen Grund, der im PR steht.
3. **Google Sheets bleibt die einzige Datenquelle.** Das Team arbeitet weiter in den Sheets, Formulare und Apps Scripts laufen weiter. Die App ist ein besseres Fenster darauf, kein Ersatz.
4. **Datenschutz zuerst.** Das HR-Sheet enthält personenbezogene Daten. Keine Daten in Logs, Analytics, Fehlermeldungen oder Drittdienste. Echte Daten nie ins Repo (Fixtures sind anonymisiert).

## Datenquellen (Spaltennamen nie umbenennen, Apps Scripts hängen daran)
| Sheet | ID | Tabs |
|---|---|---|
| Koordination To-dos | `1RconQa9454jAwtibcp2kcoZAnAh2dK1ZhHHMBG1oCJM` | To-dos (IDs T01 ff.) |
| HR-Sheet | `10PYamzuwl_9-cnoJOkbl0SO1sWvPrRWuhy8u0SaVS7Y` | Kandidaten, Abbrüche, Notizen, Members, Formularantworten 1 |
| PSNG Lectures & Speaker | `12bBZKGjUA_ilIqYgz5racmCWZL_M7uBIjLLYsDlwfeI` | Lectures, Speaker, Talk-Schritte, Talk-Berichte, Speaker-Formular, Info |
| PSNG Orga-App Zugang (nur Admins schreiben) | `1pinRvu613TWJ-8xaB-s5KUSWXOUCpE_MaVl5tsXOLpk` | Zugang |
| PSNG Orga-App Feedback (Ordner IT) | `1r3I326ipi1mMJ_KtdXJQt7vsb1qUiaJmtTiPv2iDE4s` | Feedback (nur anhängen, nie lesen) |
| BPSA To-dos (nur lesen, nur Rolle `bpsa`) | `1avCLBCcHPuVjUGJbWeNXFikxHw9cHQzM6aQhsij8ueE` | To-dos (IDs B01 ff., zusätzlich Owner, Kontext, Verknüpft) |
| PSNG Timeline (nur lesen, nur Rolle `koordination`, ADR 0011) | `1BmuxrFZItPQ5MasRNDnp8SJDu2_eK48DywoBXCOMv6w` | Timeline (IDs TL01 ff.) |

Regeln:
- Lesen per `spreadsheets.values.batchGet`, alle Bereiche einer Ansicht in einem Aufruf (Google erlaubt ca. 60 Lesezugriffe pro Minute und Nutzer).
- Schreiben nur einzelne Zellen (`values.update`) oder neue Zeilen (`values.append`). Vor jedem Schreiben die Zielzeile frisch lesen und über einen Schlüssel finden, nie über eine zwischengespeicherte Zeilennummer.
- Spalten über den Kopfzeilen-Namen finden, nie über Buchstaben.
- Neue Felder nur als neue Spalte am Ende, nach Rücksprache.
- Talk-Schlüssel ist die Spalte `ID` im Tab Lectures (L001 ff., seit 06.12.2026). Neue Talks bekommen die nächste freie ID (`nextTalkId`), ohne ID fällt die App auf `TT.MM.JJJJ · Speaker` zurück. Alte Log- und Berichtzeilen mit `Datum · Speaker` passen weiter (siehe `docs/talk-id-migration.md`).

## Architektur
- **Stack:** Vite, React, TypeScript (strict), Tailwind v4, shadcn/ui, TanStack Query. React, TS, Tailwind, shadcn und Vercel teilt die App mit psng.info; psng.info baut mit Astro, diese App mit Vite, weil sie eine reine Client-App mit Login ist (ADR 0001).
- **Einstieg:** geführte Tour „Kurz erklärt“ (`src/features/help/Tour.tsx`), ohne Bibliothek; Ziele per `data-tour` oder aria-Selektor.
- **PWA** (vite-plugin-pwa): installierbar auf Handy und Desktop, Lesecache offline. Keine native App (ADR 0004).
- **Login:** Google Identity Services im Browser (Token Client). Scopes `spreadsheets` und `openid email` (E-Mail für die Zugangsliste, ADR 0002). Kein Drive-Scope. Rechte = Freigaben der Sheets in Google Drive. Fehler 403 zeigt einen klaren Hinweis. Token, Ablaufzeit und E-Mail liegen im `sessionStorage` (nicht localStorage), damit Neuladen die Anmeldung behält; Abmelden und 401 löschen sie, die Lebensdauer ist höchstens eine Stunde (ADR 0008).
- **Anmeldeseite zuerst:** Logo (Original `public/psng-logo.png` auf runder weißer Fläche) und „Mit Google anmelden“. Vor dem Login wird kein Sheet gelesen.
- **Datenmodus** `VITE_DATA=sheets|demo`. Demo nutzt anonymisierte Fixtures ohne Login (Previews, Tests, CI). ADR 0003.
- **Keine Geheimnisse im Code.** Die OAuth Client ID ist öffentlich und darf ins Repo. Alles andere nicht. `.env.example` pflegen.
- **Schichten:**
  - `src/domain/`: reine Funktionen ohne React und ohne Netzwerk (Ablauf-Schritte, Fälligkeiten, Flags, Mood). Hier steckt die Logik, hier stehen die Tests.
  - `src/data/`: `SheetsAdapter` (Google oder Demo) und ein Repository pro Tabelle. Später austauschbar gegen eine Datenbank, ohne dass UI oder Domain sich ändern.
  - `src/auth/`: Google-Login.
  - `src/features/`: start, todos, talks, hr, bpsa, timeline, ai, access, feedback, settings, help. Jedes Feature eigener Ordner.
  - `src/ui/`: gemeinsame Komponenten und Design-Tokens.
  - `src/app/`: App-Rahmen, Router, Provider.
- **Server-State:** TanStack Query (Cache, Refetch, optimistische Updates mit Rollback). Kein Redux.
- **Konfiguration statt Code:** Ablauf-Schritte und Standardrollen der Talks stehen als Standardwerte in `src/domain/talks/steps.ts` und sollen später über einen Tab `Konfiguration` im Lecture-Sheet überschreibbar sein. Teamnamen kommen aus dem Tab `Zugang` (das HR-Sheet ist nur für die Rolle `hr` freigegeben).
- **Routing:** Hash-Routen `#/todos` (Meine, Startseite und Fallback für unbekannte Routen), `#/todos/alle`, `#/todos/<ID>` und `#/todos/alle/<ID>` (Detail offen), `#/kandidaten`, `#/talks`, `#/talks/<key>`, `#/bpsa` (nur Rolle `bpsa`, sonst wie eine unbekannte Route), `#/timeline` (nur Rolle `koordination`, ebenso), `#/einstellungen`, `#/hilfe`, `#/start` für die Willkommensseite hinter dem Logo (eigener kleiner Hook, keine Router-Bibliothek). Der alte Link `#/meine` leitet auf `#/todos` um.

## Zugang und Rollen
- Nur das Kernteam. Erlaubte Google-Konten stehen im Tab `Zugang` im Sheet „PSNG Orga-App Zugang“ (E-Mail, Name, Rollen). Wer nicht drauf steht, sieht nach dem Login nur einen Hinweis.
- Rollen: `kern` (To-dos, Talks), `hr` (zusätzlich Kandidat:innen), `admin` (Zugang verwalten, KI-Limits), `koordination` (Owner der To-dos ohne Person, statt Platzhalter „Koordination“, und Tab Timeline, ADR 0011), `bpsa` (Tab BPSA, nur lesen, ADR 0006). Mehrere Zeilen mit gleichem Namen im Tab `Zugang` sind eine Person, die Spalte `Kürzel` ist optional.
- Die Liste regelt nur, was die App zeigt. Echter Schutz bleibt die Freigabe der Sheets in Google Drive: das HR-Sheet nur für Leute mit Rolle `hr` freigeben.

## Funktionsumfang v1
1. **To-dos: Meine/Alle (Startseite):** ein Tab mit Umschalter. „Meine“ zeigt die To-dos der angemeldeten Person (`belongsTo`, Owner-Prinzip), Standard offen, läuft und wartet (eigene To-dos, die auf andere warten, gehören zu mir), Schalter „auch geparkt“, BPSA-Zeilen nur mit Rolle `bpsa` als Kind unter der verknüpften PSNG-Zeile. „Alle“ zeigt alle PSNG-To-dos mit Filtern (Person, Bereich, Bearbeitet, Erledigte) und kompakten, einklappbaren Zielen. „Ansicht als“ gibt es nicht mehr (Alle plus Person ersetzt es). Beide Ansichten: Suche nach Wörtern, Knopf „Filter“ mit Status (überfällig, diese Woche, wartet, ohne Owner, Prio A, mit Zahlen), Schlüsselziele zugeklappt, Zeilenliste nach Fälligkeit gruppiert (Zeile: Titel, Person, Fälligkeit, der Rest steht im Detail), Detail rechts (ab 1024 px) oder als Bottom-Sheet. Das Detail hat Abhaken (mit Hinweis „Rückgängig“), Owner ändern (Spalte `Owner`) und Notiz. Neue To-dos bekommen ID, Quelle, Erfasst-Datum und als Owner das Kürzel der angemeldeten Person (wenn die Spalte `Owner` existiert). Tastenkürzel am Desktop (j/k, Enter, x, z, n, /, Esc, ?). Owner stehen als Vornamen (aufgelöst über das Team aus `Zugang`, Kürzel als Tooltip), „Ohne Owner“ ist hervorgehoben. Der Modus kommt in der Oberfläche nicht mehr vor.
2. **Kandidat:innen:** Pipeline als Zahlenzeile (Text und Zahl, Schalter), Handlungsbedarf als Zeilen, Personen als Zeilenliste mit Detail (ab 1024 px rechte Spalte, sonst Bottom-Sheet) und Checkliste. Kontaktdaten nur auf Klick, nie in Listen.
3. **Talks:** nächster Talk, Handlungsbedarf, Talks als Zeilenliste, Klick öffnet das Detail (ab 1024 px rechte Spalte, sonst Bottom-Sheet, Route `#/talks/<key>`) mit „Als Nächstes“ (3 Schritte) und Ablauf in 19 Schritten (Owner, Fälligkeit, Log; Weitere und Erledigte zugeklappt), Eckdaten, Speaker, Nachbereitung (Talk-Bericht direkt ausfüllen), verknüpfte To-dos, Zahlen, Speaker-Pool.
4. **KI (v2, ADR 0010, `VITE_AI=on`, pro Gerät in den Einstellungen einschaltbar):** „KI-Chat“ für freien Text und „Mit Claude verarbeiten“ für Vorgemerktes: Notizen rein, Vorschlag für Sheet-Änderungen raus, Vorschau, erst nach Klick schreiben. Als Vercel Function (`api/claude.ts`), API-Schlüssel nur als Umgebungsvariable bei Vercel. Die Function prüft das Google-Token (nur Leute aus `Zugang`), begrenzt Anfragen pro Person und Tag und schickt aus den Sheets keine Kontaktdaten. Selbst eingegebener Text geht unverändert mit, das steht als Hinweis am Feld. Modell ist Sonnet (`claude-sonnet-5-6`, Modus `thorough`), Haiku (`claude-haiku-5-5`) ist als sparsamer Modus vorbereitet. Ausgabenlimit in der Claude Console.

## Design
- **Richtung:** ruhig, wissenschaftlich, seriös. Kein Counterculture- oder Esoterik-Look. Marke PSNG: Rosé/Pink (`#c94a6e`, `#dc776b`). Schriften selbst gehostet (fontsource): Space Grotesk (Überschriften), Atkinson Hyperlegible (Text, nur die 0 aus Space Grotesk, damit sie keinen Strich hat), IBM Plex Mono (Zahlen, IDs).
- **Frosted Glass, dosiert:** halbtransparente Flächen mit `backdrop-filter: blur(16px) saturate(140%)` über einem weichen Farbverlauf. Nur für Rahmen-Elemente (Kopfzeile, Tab-Leiste, Bottom-Sheet, Aktionsleiste). Listen und Text auf fast deckenden Flächen.
  - Fallback `@supports not (backdrop-filter: blur(1px))`: deckend.
  - `prefers-reduced-transparency: reduce` und `prefers-contrast: more`: deckend.
  - Kontrast mindestens WCAG AA (4,5:1) auf der ungünstigsten Hintergrundstelle.
  - Keine verschachtelten Glasflächen, nicht auf langen Listen-Elementen.
- **Hell und dunkel**, jeweils eigene Tokens (`light-dark()` in `src/ui/tokens.css`).
- **Themes:** Der Standard (`psng`) bleibt ruhig und seriös. Zusätzlich gibt es optionale persönliche Themes (pro Gerät, `data-palette` auf `<html>`): Psychedelic, Medieval, Arcane, Love, Kosmos und Net of PSNG. Sie leben nur in `src/ui/themes.css`: als Tokens (Farben in Hell und Dunkel, `--font-display`, `--radius`, `--glass`, `--bg-gradient`, Effekt-Farben `--fx-1` ff., `--glow`, `--edge`) und im Abschnitt „Effekte“, der die drei leeren Ebenen aus `src/app/FxLayer.tsx` füllt (Muster, Verzerrung, Bewegung nur über transform/opacity, aus bei reduzierter Bewegung, Transparenz und hohem Kontrast). Komponenten kennen kein Theme. Neue UI darf keine rohen Farben enthalten (`#…`, `rgb(`, `hsl(`, `oklch(`), das prüft `src/ui/tokens.test.ts`. Jedes Theme muss den Kontrasttest bestehen (WCAG AA). Ein neues Theme ist ein neuer Block in `themes.css` (optional mit Effekten), dazu ein Eintrag in `PALETTES` (`src/app/theme.ts`), in `public/theme-init.js` und in `NAMES` (`tokens.test.ts`). ADR 0009.
- **Mobile first:** Tippflächen mindestens 44 px, Eingaben 16 px, Safe Areas, Aktionen als Bottom-Sheet.
- **Bewegung:** eine dezente Übergangsanimation, aus bei `prefers-reduced-motion`.
- **Barrierefreiheit:** semantisches HTML, Tastaturbedienung, sichtbarer Fokus, Status nie nur über Farbe.
- **Texte:** Deutsch, knapp, keine Gedankenstriche als Satzzeichen.

## Sicherheit und Datenschutz
- CSP und Security-Header über `vercel.json` (nur Google-Login und Google-APIs).
- Keine Analytics, kein Fehler-Tracking mit Personendaten. Fehler lokal anzeigen, ohne Zellinhalte.
- Lesecache (IndexedDB) nur für To-dos und Talks. HR-Daten nicht offline speichern, beim Abmelden alle Caches löschen.
- Abhängigkeiten minimal und exakt gepinnt, Lockfile im Repo, Dependabot an, `npm audit` in der CI.
- Kein `dangerouslySetInnerHTML`. Alle Sheet-Inhalte sind Text.

## Qualität und Arbeitsweise
- **Erst planen, dann bauen.** Für jede größere Aufgabe zuerst einen Plan vorlegen und auf OK warten.
- **Kleine Schritte:** ein Feature pro Branch, ein PR pro Schritt, mit kurzer Beschreibung und Screenshot.
- **Tests:** Vitest für alles in `src/domain/`, mit anonymisierten Beispielzeilen als Fixtures. Playwright für einen Klickpfad pro Feature (Demo-Modus).
- **CI (GitHub Actions):** typecheck, lint, test, build, audit. Kein Merge bei Rot.
- **Hosting:** Vercel, Deploy aus `main`, Preview pro PR (Demo-Modus).
- **Doku für die Übergabe:** `README.md` (Einrichtung in 10 Minuten, inkl. Google-OAuth-Client), `docs/decisions/` (ADRs), `docs/runbook.md`.
- **Eigentum:** Repo in der GitHub-Organisation `psng-info`, Google-Cloud-Projekt, Vercel und Claude Console auf dem PSNG-Konto, nicht auf Privatkonten. Mindestens zwei Personen mit Admin-Zugang.
- **Diese Datei aktuell halten:** Ändert ein PR Routen, Rollen, Sheets oder Tabs, Themes, Befehle, Ordner in `src/features/` oder das KI-Modell, gehört die Änderung hier in denselben PR. `src/test/agents.test.ts` vergleicht die Datei mit dem Code und wird sonst rot. Kurz halten: nur Regeln und Fakten, die für jede Aufgabe gelten, Details nach `docs/spec.md`.

## Befehle
- `npm run dev` (Port 5173), `npm run dev:demo` (Demo-Daten)
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run preview` (Build ansehen), `npm run e2e`, `npm run format` (Prettier)
