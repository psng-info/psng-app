# ADR 0006: BPSA-Tab (nur lesen)

Datum: 04.12.2026
Status: angenommen

## Kontext

Das BPSA-Team führt seine To-dos in einem eigenen Sheet. Einige Personen im Kernteam arbeiten in beiden Welten und wollen die BPSA-To-dos neben den PSNG-To-dos sehen, samt Verknüpfungen zwischen beiden. Die App soll das BPSA-Sheet zunächst nur anzeigen.

## Entscheidung

- **Kein Server.** Wie alles andere liest die App das BPSA-Sheet im Browser mit dem Google-Token der angemeldeten Person (`batchGet`, Tab `To-dos`, `A1:U1000`, IDs `B01` ff.). Spalten werden über die Kopfzeile gefunden. Neu gegenüber dem PSNG-Sheet sind `Owner` (Kürzel), `Kontext` (BPSA, PSNG, Beide) und `Verknüpft` (kommagetrennte IDs).
- **Schutz ist die Drive-Freigabe** des BPSA-Sheets, nicht die App. Wer keinen Zugriff hat, bekommt von Google ein 403. Die Rolle `bpsa` im Tab `Zugang` regelt nur, ob Tab und Abfrage in der App erscheinen (Sichtbarkeit). Ohne Rolle wird nichts geladen, und `#/bpsa` verhält sich wie eine unbekannte Route.
- **Die Sheet-ID im Bundle ist bewusst in Ordnung.** Das Repo ist öffentlich und die ID allein öffnet nichts (siehe ADR 0005). Voraussetzung bleibt: das BPSA-Sheet ist nicht per Link freigegeben.
- **Nur lesen.** Die BPSA-Ansicht nutzt dieselbe Karte wie die To-dos (`readOnly`), ohne Abhaken, Notiz und Anlegen. Kein Repository für das BPSA-Sheet hat Schreibfunktionen. Bearbeitet wird im Sheet („Im Sheet bearbeiten“).
- **Fehler bleiben isoliert.** Eigene Abfrage `bpsa-todos`. Ist das Sheet nicht erreichbar (403, 404, Netz), läuft PSNG weiter, die App zeigt „BPSA-Sheet nicht erreichbar“ ohne Zellinhalte.
- **Koordination ist eine Rolle, keine Person.** Wo früher der Platzhalter „Koordination“ als Owner stand, stehen jetzt die Namen aller Personen mit Rolle `koordination` (Fallback „Koordination“, wenn niemand sie hat). Mehrere Zeilen im Tab `Zugang` mit gleichem Namen sind eine Person. Der neue Tab-Wert `Kürzel` ist optional, Fallback ist der Name in Großbuchstaben.
- **Verknüpfungen** pflegt nur das BPSA-Sheet (`Verknüpft`). Die App ergänzt die Rückrichtung (z. B. T52 zeigt B01). Unbekannte IDs erscheinen grau mit „ID nicht gefunden“.
- **Meine To-dos** (Startseite `#/meine`) führen PSNG und BPSA nach `belongsTo` zusammen, ohne Zeilen zu verschmelzen: eine mit einer PSNG-Zeile verknüpfte BPSA-Zeile steht als Kind darunter, beide bleiben eigene Karten. BPSA erscheint nur, wenn die echte Anmeldung Rolle `bpsa` hat. Die Admin-Funktion „Ansicht als“ ändert nur die Auswahl der Ansicht (lokaler Zustand), nie Rechte oder Abfragen; eine Person ohne Rolle `bpsa` sieht dort keine BPSA-Zeilen.
- **Lesecache:** `bpsa-todos` wird wie To-dos offline gespeichert und beim Abmelden mit allem anderen gelöscht.

## Folgen

- Jede Freigabe des BPSA-Sheets ist eine Zugriffsentscheidung und gehört in die Personalwechsel-Checkliste (Runbook).
- `belongsTo` (Zuordnung eines To-dos zu einer Person) liegt in der Domain und wird von „Meine To-dos“ genutzt.
- Schreiben ins BPSA-Sheet wäre eine eigene Entscheidung mit eigener ADR.
