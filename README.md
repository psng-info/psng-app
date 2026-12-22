# PSNG Orga

Die Orga-App des PSNG: To-dos, Kandidat:innen und Talks, direkt aus den Google Sheets im Team.

## Schnellstart lokal

Voraussetzung: Node 24.

```bash
npm ci
cp .env.example .env.local
npm run dev:demo
```

`npm run dev:demo` startet mit anonymisierten Demo-Daten, ohne Login. Für die echten Daten mit Google-Login:

```bash
npm run dev
```

Dafür braucht `.env.local` die Client-ID (siehe nächster Abschnitt) und `VITE_DATA=sheets`. Ohne beides läuft die App im Demo-Modus. Wer den Login-Bildschirm ohne Client-ID sehen will: `VITE_DATA=sheets npm run dev`.

## Google-Login einrichten (10 Minuten)

Einmalig, im PSNG-Konto (nicht privat).

1. In [console.cloud.google.com](https://console.cloud.google.com) oben ein neues Projekt „PSNG Orga“ anlegen.
2. Menü „APIs und Dienste“, „Bibliothek“: „Google Sheets API“ suchen und aktivieren.
3. „APIs und Dienste“, „OAuth-Zustimmungsbildschirm“ (je nach Oberfläche „Google Auth Platform“, „Branding“):
   - Nutzertyp: Extern
   - App-Name: PSNG Orga
   - Support-E-Mail und Kontakt-E-Mail: die Adresse des PSNG-Kontos
   - Autorisierte Domain: `psng.info` (Produktion läuft auf `app.psng.info`)
4. Unter „Datenzugriff“ („Scopes“) hinzufügen: `.../auth/spreadsheets`, `openid`, `.../auth/userinfo.email`. Kein Drive-Scope.
5. Unter „Zielgruppe“ („Testnutzer“) alle Teammitglieder mit ihrer Google-E-Mail eintragen. Solange die App im Status „Testing“ ist, kommen nur diese Personen durch (max. 100). Der Hinweis „App nicht bestätigt“ beim ersten Login ist dann normal („Erweitert“, „Weiter zu PSNG Orga“).
6. „Anmeldedaten“, „Anmeldedaten erstellen“, „OAuth-Client-ID“:
   - Anwendungstyp: Webanwendung
   - Name: PSNG Orga Web
   - Autorisierte JavaScript-Quellen: `http://localhost:5173` und die Produktions-Domain (mit `https://`, ohne Pfad und ohne Schrägstrich am Ende)
   - Weiterleitungs-URIs bleiben leer (der Login läuft über ein Popup).
7. Die Client-ID (endet auf `.apps.googleusercontent.com`) kopieren:
   - lokal: in `.env.local` als `VITE_GOOGLE_CLIENT_ID=...`, danach `npm run dev` neu starten
   - Vercel: als Umgebungsvariable (siehe unten)

Die Client-ID ist öffentlich und darf ins Repo. Andere Geheimnisse gehören nicht ins Repo. Ohne Client-ID zeigt die Anmeldeseite im Dev-Modus einen Einrichtungshinweis, im Produktionsbuild „Anmeldung gerade nicht möglich“.

## Deploy auf Vercel

1. Im PSNG-Account bei Vercel „Add New“, „Project“ wählen und das GitHub-Repo `psng-info/psng-app` importieren. Framework „Vite“ wird erkannt, Build-Befehl `npm run build`, Ausgabe `dist`.
2. Unter „Settings“, „Environment Variables“ je Umgebung setzen:

| Umgebung   | Variable                | Wert                        |
| ---------- | ----------------------- | --------------------------- |
| Production | `VITE_DATA`             | `sheets`                    |
| Production | `VITE_GOOGLE_CLIENT_ID` | die Client-ID aus Schritt 7 |
| Preview    | `VITE_DATA`             | `demo`                      |

3. Deploy aus `main` ist Production, jeder Pull Request bekommt eine Preview. Previews laufen im Demo-Modus ohne Login und ohne echte Daten (ADR 0003), deshalb braucht die Preview keine Client-ID.
4. Nach Änderungen an Umgebungsvariablen neu deployen (Variablen werden beim Build eingebettet).
5. Die Domain der Production in der Google Cloud Console bei den autorisierten JavaScript-Quellen ergänzen.

## Neue Person ins Team

Kurz: Zeile im Tab „Zugang“ (E-Mail, Name, Rollen, Kürzel), Drive-Freigaben (To-dos, Lectures & Speaker, Feedback-Sheet, bei `hr` das HR-Sheet, bei `bpsa` das BPSA-Sheet, bei `koordination` die PSNG Timeline) und Testnutzer in der Google Cloud Console. Die genauen Schritte und Stolpersteine stehen in `docs/runbook.md` unter „Neue Person ins Team“.

## Als App installieren

Die App läuft unter `https://app.psng.info` und lässt sich installieren (PWA): am iPhone in Safari „Teilen“, „Zum Home-Bildschirm“; unter Android in Chrome Menü, „App installieren“; am Computer in Chrome oder Edge über das Symbol in der Adressleiste. Danach öffnet sie ohne Browserleiste.

## Befehle

| Befehl              | Zweck                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| `npm run dev`       | Entwicklungsserver mit echtem Login (Port 5173)                                                       |
| `npm run dev:demo`  | Entwicklungsserver mit Demo-Daten                                                                     |
| `npm run build`     | Typprüfung und Produktionsbuild nach `dist/`                                                          |
| `npm run preview`   | Gebauten Stand lokal ansehen                                                                          |
| `npm run typecheck` | TypeScript prüfen                                                                                     |
| `npm run lint`      | Lint (ESLint)                                                                                         |
| `npm run format`    | Dateien mit Prettier formatieren                                                                      |
| `npm test`          | Unit-Tests (Vitest)                                                                                   |
| `npm run e2e`       | Klickpfade und Barrierefreiheit im Demo-Modus (Playwright, eigener Server, Port 4173 oder `E2E_PORT`) |

Beim ersten Mal für `npm run e2e`: `npx playwright install chromium`.

## Offline

Im Sheets-Modus speichert die App To-dos, Talks und die Zugangsliste bis zu 7 Tage in IndexedDB (nur Lesen). Kandidat:innen (HR) werden nie gespeichert. Beim Abmelden wird alles gelöscht. Details in `docs/runbook.md`.

## Aufbau

- `src/domain/`: reine Logik ohne React und ohne Netzwerk, mit Tests
- `src/data/`: Zugriff auf die Sheets (Google oder Demo)
- `src/auth/`: Google-Login
- `src/features/`: todos, talks, hr, bpsa, access (Login, Zugang, Willkommen), help (Tour, Quellen), settings, feedback
- `src/ui/`: gemeinsame Komponenten und Design-Tokens
- `src/app/`: App-Rahmen, Router, Provider
- `tests/fixtures/`: anonymisierte Beispieldaten
- `public/people/`: Team- und Speaker-Fotos (öffentlich auf psng.info), `scripts/sync-photos.mjs` holt sie

## Weiterlesen

- `AGENTS.md`: Regeln und Arbeitsweise für Claude Code und andere KI-Werkzeuge (`CLAUDE.md` und `GEMINI.md` verweisen darauf)
- `docs/spec.md`: fachliche Spezifikation
- `docs/runbook.md`: Was tun, wenn etwas nicht läuft
- `docs/decisions/`: Entscheidungen mit Begründung (ADRs)
