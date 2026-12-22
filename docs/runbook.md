# Runbook

Was tun, wenn etwas nicht läuft. Die Texte in Anführungszeichen sind die Meldungen, die die App wirklich zeigt.

## „Anmeldung abgelaufen. Bitte neu anmelden.“

Das Google-Token läuft nach einer Stunde ab. Die App fordert still ein neues an, und nur wenn das scheitert, kommt diese Meldung mit der Anmeldeseite. Still klappt es meist nur nach einem Klick (Google öffnet dafür kurz ein Fenster, das Browser sonst blockieren). Wer die App länger offen lässt, sieht nach etwa einer Stunde beim nächsten automatischen Neuladen die Anmeldeseite. Nach dem Anmelden lädt die App alles frisch.

- Neu anmelden.
- Wenn es sich ständig wiederholt: prüfen, ob die Person als Testnutzer im Google-Cloud-Projekt „PSNG Orga“ steht, und Cookies von Google für den Browser nicht blockieren (Anmeldung läuft über ein Popup).

## Meldungen bei der Anmeldung

| Meldung | Ursache und Lösung |
|---|---|
| „Anmeldung abgebrochen.“ | Popup wurde geschlossen. Nochmal klicken. |
| „Das Anmeldefenster wurde blockiert. Popups für diese Seite erlauben und erneut versuchen.“ | Popup-Blocker. Für die App-Domain erlauben. |
| „Das Google-Anmeldeskript konnte nicht geladen werden.“ | Kein Netz oder ein Blocker verhindert `accounts.google.com`. |
| „Anmeldung bei Google fehlgeschlagen.“ | Meist falsche Client-ID oder die Domain fehlt bei den autorisierten JavaScript-Quellen. In der Google Cloud Console prüfen. |
| „Die E-Mail-Adresse konnte nicht gelesen werden.“ | Der Scope `email` fehlt am Zustimmungsbildschirm. |
| „Ohne Zugriff auf Google Sheets funktioniert die App nicht. …“ | Beim Google-Fenster wurde das Häkchen für Tabellen (Sheets) abgewählt. Neu anmelden und alle Häkchen setzen. |
| „Anmeldung gerade nicht möglich.“ (Anmeldeseite, Produktion) | `VITE_GOOGLE_CLIENT_ID` fehlt im Vercel-Projekt für Production. Setzen und neu deployen. |
| Google zeigt „Zugriff blockiert“ | Die Person ist nicht als Testnutzer eingetragen (siehe „Neue Person ins Team“). |

## „Keine Freigabe“ und „Kein Zugang“

- „Kein Zugang“ (mit „Angemeldet als …“): die E-Mail steht nicht im Tab „Zugang“. Zeile anlegen, dann in der App „Abmelden“ und neu anmelden.
- „Keine Freigabe“ („Keine Freigabe für die Zugangsliste …“) und im Betrieb „Keine Berechtigung für dieses Sheet. Bitte im Google Drive Zugriff anfragen.“ (403): die Person hat in Google Drive keinen Zugriff auf das Sheet.
  - Im Drive prüfen, ob die Adresse als Editor eingetragen ist.
  - Das HR-Sheet ist nur für Personen mit Rolle `hr` freigegeben, nur sie sehen „Kandidat:innen“.

## „Google-Limit für Abrufe pro Minute erreicht. Eine Minute warten, dann neu laden.“ (429)

Google erlaubt etwa 60 Lesezugriffe pro Minute und Nutzer. Eine Minute warten, dann „Neu laden“.

## „Spalte „X“ fehlt im Tab Y.“

Jemand hat eine Spalte im Sheet umbenannt oder gelöscht. Die Apps Scripts hängen an den Spaltennamen, und die App findet die Spalte dann nicht mehr.

- Die Spalte wieder auf den alten Namen zurückbenennen (genau gleich geschrieben).
- Den Namen nicht „verbessern“, auch wenn er unschön wirkt.

## „Tab oder Bereich nicht gefunden. Wurde ein Tab umbenannt?“ und „Sheet oder Tab nicht gefunden.“

Ein Tab wurde umbenannt oder das Sheet ersetzt. Tab-Namen stehen in `src/data/config.ts` (`TABS`, `RANGES`). Name im Sheet zurückändern oder dort anpassen und neu deployen. Wurde das ganze Sheet neu erstellt: neue ID aus der URL in `SHEET_IDS` eintragen.

## „Zeile für … nicht gefunden. Neu laden und nochmal versuchen.“

Beim Speichern wurde die Zeile im Sheet nicht mehr gefunden (jemand hat sie gelöscht oder bei einem Talk Datum oder Speaker geändert). „Neu laden“ und die Änderung wiederholen. Gespeichert wurde nichts.

Kommt die Meldung bei einem Talk ohne Speaker oder bei zwei Zeilen mit gleichem Datum und Speaker: Der Talk ist im Sheet nicht eindeutig, die App schreibt dann lieber nicht. Im Sheet Speaker oder Datum ergänzen.

## „Die ID T… steht mehrfach im Tab To-dos. …“

Zwei Zeilen haben dieselbe ID. Die App schreibt in keine davon. Im Sheet einer Zeile die nächste freie ID geben. (Legen zwei Personen gleichzeitig ein To-do an, weicht die App selbst aus.)

## „„Spalte“ wurde inzwischen im Sheet geändert. Neu laden und nochmal versuchen.“

Beim Speichern der Eckdaten stand in der Zelle schon etwas anderes als beim Öffnen des Formulars: jemand hat parallel dieselbe Zelle geändert. Gespeichert wurde nichts. „Neu laden“, den neuen Stand ansehen, dann die eigene Änderung wiederholen.

## „Inzwischen im Sheet geändert. Nicht rückgängig gemacht.“

„Rückgängig“ schreibt nur zurück, wenn die Zelle noch genau so aussieht, wie die App sie hinterlassen hat. Hat jemand sie inzwischen im Sheet geändert, bleibt alles wie es ist. Rückgängig gilt nur innerhalb der Sitzung (Stapel im Speicher, höchstens 20 Schritte). Rückgängig gemachte neue To-dos löschen keine Zeile: die Zeile bleibt leer im Sheet stehen und kann dort von Hand gelöscht werden.

## „Nur teilweise gespeichert (x von y Feldern). …“

Die App schreibt jede Zelle einzeln. Ist mittendrin die Verbindung weg, steht im Sheet ein halber Stand (z. B. Status „erledigt“ ohne Datum). „Neu laden“, prüfen und die Aktion wiederholen oder im Sheet ergänzen.

## „Text zu lang …“ und „Google hat den Wert abgelehnt. …“

Eine Zelle in Google Sheets fasst höchstens 50.000 Zeichen. Text kürzen, lange Notizen lieber in ein Doc und den Link eintragen.

## „Keine Verbindung zu Google. Netzwerk prüfen und neu laden.“

Netzwerkfehler. Siehe nächster Abschnitt.

## Offline

Die App ist installierbar (PWA) und speichert die zuletzt geladenen Daten lokal:

- Gespeichert werden **To-dos, Talks und die Zugangsliste**, in IndexedDB (Datenbank `psng-orga-cache`), höchstens 7 Tage. Wird eine neue App-Version ausgeliefert, wird der alte Cache verworfen.
- Telefonnummern von Speaker:innen (Spalten „Telefon“ und „Handynummer…“) werden vor dem Speichern geleert. Nach einem Neustart fehlen sie, bis die Talks frisch geladen sind.
- Schreibaktionen werden nie gespeichert.
- **Kandidat:innen (HR) werden nie gespeichert**, auch nicht kurz. Offline ist diese Ansicht leer oder zeigt nur, was im geöffneten Tab noch im Speicher liegt.
- Im Demo-Modus gibt es keinen Cache.
- Ohne Netz (oder wenn ein Abruf scheitert, aber Daten da sind) steht im Kopf der Ansicht „Offline, Stand TT.MM.JJJJ HH:MM“ mit dem Zeitpunkt der angezeigten Daten. Alle Schreib-Aktionen (abhaken, Notiz, neues To-do, Schritt, Eckdaten, Status) sind dann deaktiviert, mit dem Hinweis „Offline: Änderungen sind erst mit Verbindung möglich.“ Es wird nie offline geschrieben und nichts nachgeholt.
- Der Google-Token liegt im sessionStorage des Tabs (ADR 0008): Neuladen behält die Anmeldung, bis der Token abläuft (etwa eine Stunde, danach erneuert die App ihn still). Schließen von Tab oder App löscht ihn. Wer die App offline **neu startet**, sieht die Anmeldeseite und kann sich ohne Netz nicht anmelden. Der Lesecache hilft also, wenn die App schon offen ist und das Netz wegbricht.

### Cache löschen

- Normalerweise: in der App „Abmelden“. Das löscht den Lesecache und alle IndexedDB-Daten dieser Domain.
- Von Hand: Browser, Einstellungen, Websitedaten der App-Domain löschen (oder in den Entwicklertools unter „Application“, „Storage“, „Clear site data“). Danach neu laden.
- Bei seltsamen Daten nach einem Update: einmal abmelden und neu anmelden.
- Wechselt jemand am selben Gerät das Google-Konto, ohne vorher abzumelden, löscht die App die Daten des alten Kontos beim Anmelden (auch nach Neuladen im selben Tab, die E-Mail liegt mit dem Token im sessionStorage). Auf geteilten Geräten trotzdem immer abmelden.

## Neue Person ins Team

Vier Dinge gehören zusammen, am besten in dieser Reihenfolge:

1. Zeile im Tab „Zugang“ (PSNG Orga-App Zugang) anlegen: E-Mail (Google-Adresse der Person), Name (Vorname, so erscheint er als Owner), Rollen (kommagetrennt: `kern`, dazu je nach Aufgabe `hr`, `admin`, `koordination`, `bpsa`), Kürzel (z. B. `PB`, so steht die Person in der Spalte Owner der To-dos). Mehrere Adressen einer Person: je eine Zeile mit gleichem Namen und Kürzel.
2. Im Google Drive freigeben: als Viewer (Lesen genügt) für „PSNG Orga-App Zugang“ (nur Admins als Editor); als Editor für Koordination To-dos, Lectures & Speaker und das Feedback-Sheet „PSNG Orga-App Feedback“ (Ordner IT). Das HR-Sheet nur bei Rolle `hr`, das BPSA-Sheet (lesen genügt) nur bei Rolle `bpsa`, die PSNG Timeline nur bei Rolle `koordination`.
3. Die E-Mail als Testnutzer im Google-Cloud-Projekt eintragen (Zielgruppe).
4. Optional: Foto auf psng.info, dann „Fotos aktualisieren“ (unten).

Stolpersteine: Die Adresse muss in allen Schritten genau dieselbe sein (Google-Konto, nicht die Arbeitsadresse). Fehlt Schritt 3, zeigt Google „Zugriff blockiert“, fehlt Schritt 1, die App „Kein Zugang“, fehlt Schritt 2, „Keine Berechtigung für dieses Sheet“. Fehlt nur das Feedback-Sheet, scheitert nur das Absenden von Feedback.

## Fotos aktualisieren

Team- und Speaker-Fotos kommen aus dem Repo psng.info: `node scripts/sync-photos.mjs [Pfad zu psng.info]` kopiert sie nach `public/people/` und schreibt `src/app/photos.ts` neu. Fotos, die nicht auf psng.info liegen, als `public/people/speaker/vorname-nachname.jpg` (400 px, quadratisch) ablegen, das Skript nimmt sie mit.
Danach Änderungen committen. Fehlt ein Foto, zeigt die App Initialen (Zuordnung über den Namen im Tab „Zugang“).

## Person verlässt das Team

Alle drei Schritte rückgängig machen:

1. Zeile(n) im Tab „Zugang“ entfernen.
2. Freigaben im Google Drive entziehen, auch beim Feedback-Sheet (das ist der eigentliche Schutz).
3. Testnutzer im Google-Cloud-Projekt entfernen.

## Deploy kaputt

1. In Vercel unter „Deployments“ den letzten funktionierenden Stand suchen.
2. Die drei Punkte öffnen und „Promote to Production“ (oder „Rollback“) wählen.
3. Danach den fehlerhaften Commit in Ruhe prüfen und reparieren.

Wenn nach dem Deploy die Anmeldeseite „Anmeldung gerade nicht möglich.“ zeigt: In Vercel unter „Settings“, „Environment Variables“ prüfen, ob für Production `VITE_DATA=sheets` und `VITE_GOOGLE_CLIENT_ID` gesetzt sind. Die Werte werden beim Build eingebettet, also nach jeder Änderung neu deployen. Zeigt die Production Demo-Daten („Demo-Modus“ in der Kopfzeile), steht `VITE_DATA` auf `demo` oder fehlt.

## Alte Version bleibt hängen

Nach einem Deploy prüft die App beim Start und jedes Mal, wenn sie wieder in den Vordergrund kommt, ob es eine neue Version gibt, und lädt dann einmal neu (`src/main.tsx`). Im Vordergrund wird nie neu geladen. Bleibt eine alte Version hängen: Tab schließen und neu öffnen, notfalls Websitedaten der Domain löschen (siehe „Cache löschen“).

## KI: „Claude ist noch nicht eingerichtet.“, „Tageslimit erreicht.“, „Claude ist gerade nicht erreichbar.“
Nur relevant, wenn `VITE_AI=on` ist (ADR 0010) und die Person „KI-Funktionen“ unter **Einstellungen** eingeschaltet hat (Standard: aus).
- **Nicht eingerichtet (503):** In Vercel fehlt `ANTHROPIC_API_KEY` oder `GOOGLE_CLIENT_ID`. Eintragen, neu deployen.
- **Tageslimit (429):** Gilt pro Person. `AI_DAILY_LIMIT` in Vercel erhöhen oder am nächsten Tag nochmal.
- **Nicht erreichbar (502):** Ausgabenlimit erreicht, Schlüssel ungültig oder Claude gestört. Claude Console prüfen.
- **Kein Zugang (403):** Person steht nicht im Tab `Zugang`, für Personen aus dem HR-Sheet fehlt die Rolle `hr`, oder `AI_ALLOWED_EMAILS` beschränkt den Zugriff auf einzelne E-Mail-Adressen.
- **Ausschalten:** `VITE_AI` auf `off`, neu deployen (oder pro Gerät unter Einstellungen ausschalten).

## Übergabe (Koordination wechselt)

Damit die App ohne die bisherige Koordination weiterläuft:

- **Konten:** GitHub-Organisation `psng-info`, Vercel-Team, Google-Cloud-Projekt „PSNG Orga“ und später die Claude Console gehören dem PSNG-Konto, nicht Privatkonten. Überall mindestens zwei Personen mit Admin-Zugang.
- **Rollen im Tab „Zugang“:** `admin` und `koordination` an die neue Koordination geben. To-dos ohne Owner landen bei `koordination`.
- **Pflege mit Claude Code:** Repo klonen, Claude Code darin starten (liest `AGENTS.md` über `CLAUDE.md` von selbst), Aufgabe beschreiben. Schlägt `src/test/agents.test.ts` an, passt `AGENTS.md` nicht mehr zum Code: Datei anpassen, nicht den Test. Für jede größere Änderung zuerst einen Plan verlangen. CI (typecheck, lint, test, build, e2e, audit) muss grün sein, bevor gemergt wird.
- **Wo was steht:** fachlich `docs/spec.md`, Entscheidungen `docs/decisions/`, Fehlerbilder oben in diesem Runbook, Daten nur in den Google Sheets (Spaltennamen nie umbenennen, Apps Scripts hängen daran).
