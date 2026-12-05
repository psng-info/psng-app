# ADR 0007: Owner-Prinzip und Navigation der To-dos

Datum: 05.12.2026
Status: angenommen

## Kontext

Die To-dos waren in zwei Ansichten aufgeteilt, „Meine“ und „To-dos“, die fast dasselbe in zwei Layouts zeigten. Die Liste war nach Modus gruppiert („Selbst tun“, „Koordinieren“), jede Zeile eine Karte mit vielen Pillen. Wem ein To-do gehört, ergab sich aus dem Modus, aus „Delegiert an“ und aus dem Platzhalter „Koordination“. Das ist für Menschen schwer zu lesen und für die App schwer zu erklären.

Das BPSA-Sheet kennt bereits eine Spalte `Owner` (Kürzel). Das Kernteam will schnell sehen, was bei wem liegt, und ein To-do mit einem Klick abhaken, ohne die Ansicht zu wechseln. „Ansicht als“ für Admins sollte keine eigene Funktion sein.

## Entscheidung

- **Owner-Prinzip mit Übergangsregel.** Ein To-do gehört der Person, deren Kürzel in `Owner` steht, und nur ihr. Ist `Owner` leer, gilt „Delegiert an“. Ist auch das leer, gilt für PSNG-To-dos mit Modus selbst, koordinieren oder entscheiden die Koordination (Rolle `koordination`). Diese letzte Regel ist eine Übergangsregel und entfällt, sobald alle To-dos einen Owner haben. Wartet-auf ist kein Owner. Die Logik steht in `belongsTo` (`src/domain/todos/belongs.ts`).
- **Ein Tab „To-dos“ mit Umschalter Meine/Alle.** „Meine“ ist die Startseite (`#/todos`), „Alle“ ist `#/todos/alle`. Das Detail öffnet über die URL (`#/todos/<ID>`, `#/todos/alle/<ID>`), damit Links aus Talks und Lesezeichen funktionieren. Der alte Link `#/meine` leitet um. Beide Ansichten teilen Zahlenzeile (Schnellfilter), Liste und Detail.
- **„Ansicht als“ entfällt.** „Alle“ plus Filter Person (über `belongsTo`) deckt denselben Bedarf für alle ab, ohne eine Sonderfunktion für Admins. Rechte und BPSA-Abfrage folgen weiter nur der echten Anmeldung.
- **Der Modus verschwindet aus der Oberfläche** (Filter, Gruppen, Pillen). Er bleibt als Spalte im Sheet und zählt nur noch in der Übergangsregel. Neue To-dos bekommen den Modus „selbst“ und die Ebene „Schritt“, ohne dass die Person danach gefragt wird.
- **Zeilenliste statt Karten.** Gruppiert nach Fälligkeit, eine Zeile pro To-do, ein farbiges Merkmal höchstens (überfällig). Das Detail steht rechts (ab 1024 px) oder als Bottom-Sheet. Details und Tastenkürzel stehen in `docs/spec.md`.
- **Owner schreiben** über das Detail (`setOwner`, eine Zelle, Zeile frisch lesen und über die ID finden), nur wenn die Spalte `Owner` im Sheet existiert. Ohne Spalte zeigt das Detail Text und den Hinweis „Spalte Owner fehlt noch im Sheet“.
- **Abhaken ist rückgängig zu machen.** Der Hinweis „T104 erledigt · Rückgängig“ bleibt 6 Sekunden. Rückgängig schreibt Status und Erledigt-Datum von vorher zurück (`restoreTodo`).

## Folgen

- Im Sheet **Koordination To-dos** müssen die Spalten `Owner`, `Kontext` und `Verknüpft` am Ende angelegt werden (Namen genau so, die App findet sie über die Kopfzeile). Solange `Owner` fehlt, läuft alles mit der Übergangsregel, das Owner-Feld im Detail ist ausgeblendet und neue To-dos bekommen keinen Owner. Danach sollte `Owner` Zeile für Zeile gefüllt werden, bis die Übergangsregel entfallen kann (dann auch `KOORDINATION_MODES` in `parse.ts` und die Regel (c) in `belongsTo` entfernen).
- Apps Scripts und Formulare, die Spalten über Buchstaben ansprechen, sind von neuen Spalten am Ende nicht betroffen.
- Der Status „wartet“ erscheint in „Meine“ nicht standardmäßig (Regel der Ansicht: offen und läuft). Die Zahlenzeile zählt über dieselbe Basis, daher passen Zahl und Liste immer zusammen.
- ADR 0006 beschreibt „Meine To-dos“ noch unter `#/meine` und mit „Ansicht als“. Das gilt ab hier nicht mehr, der Rest von 0006 (BPSA nur lesen, Verknüpfungen, Koordination als Rolle) bleibt.
