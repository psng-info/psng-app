# ADR 0010: „Mit Claude verarbeiten“ (v2) als Function hinter einem Schalter

Datum: 16.12.2026
Status: angenommen, Schritt 2 von 3 (Kern, Function und Oberfläche, ausgeschaltet)

## Kontext

Im alten Dashboard konnte das Team Notizen vormerken und Claude daraus Sheet-Änderungen vorschlagen lassen. Die App soll das ohne Claude-Konto können (CLAUDE.md, Funktionsumfang Punkt 4). Das ist die einzige Stelle mit Server und laufenden Kosten. Der API-Schlüssel darf nie in den Browser. Ein Prototyp lag seit November in PR 13. Beim Übernehmen fielen Fehler auf: gekürzte Notizen überschrieben das Original, Links wurden durch Platzhalter ersetzt, der Personenschlüssel enthielt den vollen Namen. Dieser ADR beschreibt den überarbeiteten Stand.

## Entscheidung

**Ablauf:** Notizen vormerken, an `POST /api/claude` schicken, Vorschau als Diff mit Haken, erst nach Klick schreiben. Die Function schreibt nie. Geschrieben wird mit den vorhandenen Schreibfunktionen und mit dem Google-Konto der Person.

**Notizen werden nur angehängt.** Claude liefert für To-dos, Personen und Talks ein Feld `note` mit dem neuen Text, nie den ganzen Zellinhalt. Die App hängt ihn an. So kann keine bestehende Notiz verloren gehen.

**HR-Notizen** werden neue Zeilen im Tab `Notizen`, nahe am Eingabetext und ohne Deutung. Bestehende HR-Notizen und die Spalte `Kommentar` gehen nicht an Claude.

**Kein Überschreiben von Unvollständigem.** Hat Claude eine Zelle nur gekürzt oder ohne Links und Kontaktdaten gesehen, ändert die Vorschau sie nicht und sagt das (`isCut`). `Abstract` und `YouTube-Link` sind ganz ausgenommen. Werte mit Platzhaltern fallen weg.

**Nichts verschwindet still.** Jede Spalte wird einzeln geprüft. Nicht erlaubte Werte stehen als Hinweis am Eintrag (`skipped`), der Rest bleibt nutzbar. Owner werden über das Team aus `Zugang` zum Kürzel aufgelöst.

**Datenschutz**

- Von Personen gehen nur Deckname (P1, P2 …), Vorname und Pipeline-Felder mit. Der echte Schlüssel bleibt im Browser (`buildRequest`, `restore`).
- Nur Zeilen und Spalten, die für die vorgemerkten Einträge nötig sind. Browser und Function filtern beide, E-Mail, Telefon und Links werden aus den Zellwerten entfernt.
- **Selbst eingegebener Text geht unverändert mit** (geändert am 22.12.2026), auch Namen, Links und Kontaktdaten. Vorher filterte die App ihn, damit waren eingefügte Mails kaum nutzbar. Statt des Filters steht ein Hinweis am Eingabefeld. In Notizen zu Personen soll Claude keine Kontaktdaten übernehmen (Prompt).
- Damit Bereich und Owner stimmen, gehen die Bereiche aus dem To-do-Sheet und die Vornamen des Kernteams mit (bei gleichen Vornamen das Kürzel). Keine Nachnamen, keine E-Mail-Adressen.
- Bei freier Eingabe gehen mit Rolle `hr` Vorname und Pipeline-Status der aktiven Kandidat:innen zum Zuordnen mit.
- Personen nur mit Rolle `hr`. Konten, die nur die Rolle `bpsa` haben, sind ausgeschlossen.
- Kein Log von Inhalten, SDK-Log aus. Das Google-Token geht nie an Anthropic.

**Zugriffsschutz:** Token-Prüfung bei Google (E-Mail verifiziert, eigene Client ID, Scope Sheets), dann Tab `Zugang` mit dem Token der Person. Rollen wie in der App.

**Offizielles SDK** `@anthropic-ai/sdk` als einzige neue Abhängigkeit, nur in der Function, nicht im Browser-Paket. Grund: typisierte Anfragen und Fehler, von Anthropic gepflegt. Ohne Wiederholungen, 50 s Timeout.

**Strukturierte Ausgabe** mit JSON-Schema, danach nochmal geprüft (`parsePlan`).

**Modelle und Kosten:** Standard `claude-haiku-5-5`, nur bei „Gründlich“ `claude-sonnet-5-6` (je Token etwa zwanzigmal so teuer). Tageslimit pro Person (`AI_DAILY_LIMIT`, Standard 20, „Gründlich“ zählt 3). Der Zähler lebt im Speicher der Instanz und ist keine harte Grenze. **Die harte Grenze ist das Ausgabenlimit in der Claude Console.**

**Schalter:** `VITE_AI=on`, Standard aus. Ohne `ANTHROPIC_API_KEY` antwortet die Function mit 503.

## Folgen

- Variablen nur bei Vercel: `ANTHROPIC_API_KEY` (Sensitive), `GOOGLE_CLIENT_ID`, optional `AI_DAILY_LIMIT`.
- `src/domain/ai/plan.ts` wird von Browser und Function geteilt und hat keine Importe. Tests schlagen an, wenn die Spaltenlisten von denen der App abweichen.
- Die Oberfläche (`src/features/ai/`, Schreiben in `src/data/repos/aiApply.ts`) nutzt nur den Standardmodus. Einen Schalter für „Gründlich“ gibt es noch nicht.
- Wird die KI nicht gebraucht, lassen sich `api/`, `src/domain/ai/`, `src/features/ai/`, `src/data/ai.ts`, `src/data/repos/aiApply.ts` und das SDK löschen, dazu die Stellen, die sie einbinden (`npm run typecheck` zeigt sie).

## Offen, vor dem Einschalten

- Test mit echtem Schlüssel in einer Vorschau. Bisher laufen nur Tests mit nachgebauten Antworten, auch der Bau der Function auf Vercel ist ungeprüft.
- Datenschutzhinweis: ein Satz zur KI im Anmeldeformular. Er erreicht nur neue Kandidat:innen.
- Auftragsverarbeitung: Der DPA ist laut Commercial Terms von Anthropic automatisch Teil des Vertrags, Kundendaten werden nicht zum Training genutzt (gelesen am 22.12.2026). Offen ist, ob das für das vorläufige private Konto genauso gilt. Mit dem Umzug auf das PSNG-Konto prüfen.
- Zwei Admins für die Claude Console auf dem PSNG-Konto.
