# Migration: Talk-ID in der Spalte `ID`

Stand: Der Code der App unterstützt die Spalte `ID` im Tab Lectures. Das Sheet ist noch nicht geändert. Ohne die Spalte läuft alles wie bisher mit dem Schlüssel `TT.MM.JJJJ · Speaker`.

## Verhalten der App
- Hat Lectures eine Spalte `ID` und die Zeile einen Wert wie `L007`, ist das der Talk-Schlüssel. Links lauten dann `#/talks/L007`.
- Zeilen ohne ID behalten den alten Schlüssel. Man kann also schrittweise füllen.
- Alte Links mit `Datum · Speaker` öffnen weiter den richtigen Talk.
- Talk-Schritte (Spalte `Talk`) und Talk-Berichte (Spalte `Lecture`) gehören zu einem Talk, wenn die Zelle die ID oder den alten Schlüssel enthält. Alte Zeilen bleiben gültig, nichts muss umgeschrieben werden.
- Neue Zeilen in Talk-Schritte und Talk-Berichte schreibt die App mit der ID, sobald der Talk eine hat.
- Hilfsfunktion `nextTalkId` (`src/domain/talks/model.ts`) liefert die nächste freie ID für spätere neue Talks.

## Schritte für Lennert
1. Team um OK bitten (neue Spalte im gemeinsamen Sheet).
2. Im Tab Lectures ganz rechts, hinter der letzten Spalte, eine Spalte mit der Kopfzeile `ID` anlegen. Keine bestehende Spalte umbenennen oder verschieben.
3. Die Zeilen in Datumsreihenfolge (älteste zuerst) mit `L001`, `L002`, ... füllen. Dreistellig, ohne Leerzeichen. Eine ID nie neu vergeben.
4. Fertig. Die App liest die Spalte beim nächsten Laden.
5. Optional später: alte Zeilen in Talk-Schritte und Talk-Berichte auf die ID umschreiben. Nötig ist das nicht.

## Prüfen bei Apps Scripts und Formularen
- Das Talk-Bericht-Formular schreibt in `Lecture` weiter `Datum · Speaker`. Das passt zum alten Schlüssel und wird weiter zugeordnet.
- Apps Scripts, die nach Spaltenposition lesen, vorher prüfen: die neue Spalte steht am Ende und verschiebt nichts. Skripte, die ganze Zeilen kopieren oder eine feste Spaltenzahl annehmen, kurz testen.
- Ändert sich Datum oder Speaker eines Talks, bleibt die ID gleich. Das ist der Zweck der Migration: Log und Berichte verlieren den Talk nicht.
- Ein Formular-Dropdown, das Talks aus Lectures baut, kann bei `Datum · Speaker` bleiben.

## Stand

Am 06.12.2026 angelegt: Spalte `ID` (U) im Tab Lectures, L001 bis L008 nach Datum. Neue Talks im Sheet bitte mit der nächsten freien ID eintragen (L009 ff.).
