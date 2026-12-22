# Spezifikation v1

Quelle: das alte Claude-Dashboard (lokal: `docs/reference/dashboard.html`, nicht im Repo). Diese Seite hält Datenmodell, Regeln und offene Fragen fest. Bei Widerspruch gilt diese Seite; Änderungen hier eintragen.

## Allgemeine Helfer (`src/domain/`)
- `rowsOf(values)`: Zeile 1 = Kopfzeile (getrimmt). Jede weitere Zeile wird ein Objekt `{Kopf: Wert}` (Werte getrimmte Strings) plus `_row` (Sheet-Zeilennummer, Kopf = 1). Zeilen, die nur leer oder TRUE/FALSE enthalten, fallen weg.
- `parseDate`: `T.M.JJ(JJ)` (zweistellig +2000) oder ISO `JJJJ-MM-TT`, sonst `null`. Lokale Mitternacht.
- `daysFrom(d)`: ganze Tage von heute (Mitternacht) bis `d`, gerundet. Heute wird injizierbar gehalten (Tests).
- `norm(s)`: klein, Akzente und unsichtbare Zeichen weg, Bindestriche/Gedankenstriche → Leerzeichen, Leerraum zusammengefasst.
- `yes(v)`: `true|wahr|ja|x|✓` (Groß/klein egal).
- Datumsformat beim Schreiben: `TT.MM.JJJJ`. Anzeige: `TT.MM.` (Jahr zweistellig, wenn nicht aktuelles Jahr).

## Talks (Lecture-Sheet)
**Bereiche:** `Lectures!A1:AF400`, `Speaker!A1:Z600`, `'Talk-Schritte'!A1:G5000`, `'Talk-Berichte'!A1:T400`, `'Speaker-Formular'!A1:AD400`. Ein `batchGet`. Bereit, sobald Lectures geladen ist. Refetch 15 Minuten.

**Spalten**
- Lectures: Datum, Speaker, Titel, Status, Uhrzeit, Ort, Format, Sprache, Reihe, Kooperation, Owner, Moderation, Event-Link, Luma, Veröffentlichung, Abstract, Notizen, TN vor Ort, TN online, TN gesamt, Views nach 4 Wo., YouTube-Link, Was gut lief, Was schlecht lief. Zeile zählt, wenn Speaker oder Titel gesetzt.
- Speaker: Name, Akad. Titel, Affiliation, Status, Thema, Kontakt via (PSNG), Empfohlen von, Endorsement, Endorsement-Text, Hat empfohlen, Letzter Kontakt, Nächster Schritt, Website / Social, Bio, E-Mail, Telefon (führendes `'` weg), Notizen.
- Talk-Schritte: Zeitpunkt, Talk, Schritt, Status, Owner, Von, Notiz. Neuester Eintrag je Schritt gewinnt (je Feld: letzter nicht leerer Status, Owner, Notiz).
- Talk-Berichte: Lecture (`TT.MM.JJJJ · Speaker` oder `ohne Datum · …`), Ausgefüllt von, Zeitstempel; Präfix-Spalten „Falls nicht in der Liste: Datum“, „Falls nicht in der Liste: Speaker“, „Neue Interessierte“.
- Bericht direkt ausfüllen: im Schritt „Talk-Bericht“ gibt es den Bereich „Bericht ausfüllen“. Speichern hängt eine Zeile an Talk-Berichte an (Zeitstempel `TT.MM.JJJJ HH:MM:SS`, Lecture = Talk-Schlüssel, Ausgefüllt von = angemeldete Person, „Falls nicht in der Liste“ leer, Spalten über den Anfang der Kopfzeile). Teilnehmende ganze Zahlen, Ja/Nein als Auswahl, Formel-Anfänge mit `'` gesichert; vorhandene Berichte erscheinen als Hinweis ohne Inhalt.
- Speaker-Formular: über `col(row, präfix)` (exakt, sonst erste Kopfzeile, die mit dem Präfix beginnt): E-Mail, Vollständiger Name, Affiliation, Livestream, Fotos vom Abend, Freigabe der Präsentationsfolien, Technik, Interessenkonflikte, Sonstiges, Social Media, Porträtfoto, Kurzbio, Handynummer. Anzeige kürzt Antworten auf den Teil vor dem ersten `/`.

**Modell**
- `splitNames(Speaker)`: trennen an `,` `&` `/` ` und ` ` and `.
- `nn(name)`: `norm` ohne Titel (prof, dr, med, phil, rer, nat, pd, habil, msc, bsc, ma, ba, dipl, psych, phd), nur Buchstaben und Leerzeichen.
- `nameMatch(a,b)`: gleich nach `nn`; oder beide mehrteilig, gleicher Nachname und gleicher erster Buchstabe des Vornamens.
- Talk-Schlüssel: `TT.MM.JJJJ · <Speaker-Zelle getrimmt>`, ohne Datum `ohne Datum · …`.
- Speaker je Name: Zeile im Tab Speaker per `nameMatch`; Formular: letzte Antwort mit gleicher E-Mail (norm) oder `nameMatch(Vollständiger Name)`.
- Berichte: Lecture-Feld mit ` · ` → Speaker per `nameMatch` und gleiches Datum (wenn beide da). Sonst „Falls nicht in der Liste“-Felder: gleiches Datum und Nachname eines Speakers im Text.
- Log-Zuordnung: exakter Schlüssel; sonst Speaker-Teil per `nameMatch`, nur wenn genau ein Talk passt.
- `isOff`: Status enthält abgesagt oder pausiert. `isHeld`: nicht off und (Status durchgeführt/veröffentlicht oder Datum vergangen).
- `onsite`: Format enthält „vor ort“ oder „hybrid“. `online`: „online“ oder „hybrid“. `hasYT`: YouTube-Link enthält „youtu“. `pubOk`: Veröffentlichung beginnt nicht mit „nein“.
- `tnOf`: TN gesamt, sonst TN vor Ort + TN online.
- `coord(t)`: Owner, sonst „Polina“ (Anzeige „Standard, nicht eingetragen“).
- `TRACK_FROM = 29.10.2026` (Start der SOP).

**Rollen (Standard-Owner):** Koordination → coord; Marketing → Stela; Raum → online: coord, Reihe enthält BPSA: Eric, sonst „Lokale Orga“; Lokale Orga → BPSA: „BPSA-Orga“, sonst „Lokale Orga“; HR → Lennert; Schnitt/Upload → leer (= Owner fehlt); Website → Lennert. Im Log je Talk/Schritt überschreibbar.

**Schritte** (Schlüssel im Log, Text, Phase 0 Planung / 1 Vorbereitung / 2 Am Tag / 3 Nachbereitung, Rolle, Tage relativ zum Talk; `sop` = erst seit SOP Pflicht; `when` = nur wenn zutreffend; `auto` = aus Sheet erkannt):
| Schlüssel | Text | Ph | Rolle | Tage | sop | when | auto |
|---|---|---|---|---|---|---|---|
| Anfrage | Speaker angefragt | 0 | Koordination | -42 | | | Status nicht leer/„Idee“ |
| Zusage | Zusage und Termin fix | 0 | Koordination | -42 | | | Datum und Status fix/durchgeführt/veröffentlicht |
| Raum/Zoom | Raum bzw. Zoom organisiert | 0 | Raum | -28 | ✓ | | |
| Formular | Speaker-Formular eingegangen | 0 | Koordination | -21 | ✓ | | ein Speaker mit Formular oder Speaker-Spalte „Formular eingegangen“ |
| Freigaben | Freigaben geklärt (Stream, Aufnahme, Fotos) | 0 | Koordination | -21 | | | Veröffentlichung gesetzt |
| Briefing Marketing | Briefing an Team Marketing | 0 | Koordination | -21 | ✓ | | |
| Ankündigung | Grafik und Ankündigung online | 1 | Marketing | -14 | ✓ | | |
| Moderation | Moderation steht | 1 | Koordination | -7 | ✓ | | Moderation gesetzt |
| Apero | Apero danach organisiert | 1 | Lokale Orga | -3 | ✓ | onsite | |
| Reminder | Speaker erinnert, Technik geklärt | 1 | Koordination | -2 | ✓ | | |
| Geschenk | Speaker-Geschenk besorgt | 1 | Lokale Orga | -1 | ✓ | onsite | |
| Durchgeführt | Talk gehalten, Teilnehmende gezählt | 2 | Koordination | 1 | | | Status durchgeführt/veröffentlicht oder tnOf>0 |
| Talk-Bericht | Talk-Bericht ausgefüllt | 3 | Koordination | 2 | ✓ | | Bericht vorhanden oder „Was gut/schlecht lief“ |
| Interessierte | Interessierte ins HR-Sheet | 3 | HR | 2 | ✓ | Bericht mit „Neue Interessierte“ | |
| Dank | Dank und Endorsement-Anfrage | 3 | Koordination | 3 | ✓ | | alle Speaker mit Endorsement angefragt/ja |
| Recap | Recap-Post veröffentlicht | 3 | Marketing | 3 | ✓ | | |
| YouTube | Aufnahme geschnitten, auf YouTube | 3 | Schnitt/Upload | 7 | | pubOk | hasYT |
| Website | Video auf psng.info | 3 | Website | 10 | ✓ | pubOk | |
| Views | Views nach 4 Wochen eingetragen | 3 | Koordination | 28 | | hasYT oder pubOk | Views gesetzt |

**Schritt-Status** (in dieser Reihenfolge): `na` wenn Talk off, `when` falsch oder Log-Status „nicht nötig“; `done` wenn auto oder Log „erledigt“; `implied` wenn Talk gehalten und Phase < 2; `unk` wenn Datum < TRACK_FROM und sop; sonst `open`. Fällig = Datum + Tage. `late` = open und fällig < heute; `soon` = open und fällig in 0–7 Tagen, bei Schritten nach dem Talk (Tage > 0) erst, wenn der Talk gehalten ist.

**Warnungen (gilt für die ganze App):** Rot (`crit`) ist nur Überfälliges, Gelb gibt es für Hinweise nicht. Alles andere (`info`) ist ruhiger Text ohne Symbol. Listen zeigen pro Talk oder Person nur den dringendsten Hinweis und „n weitere Hinweise“, das Detail zeigt alle. Fortschrittsbalken zeigen nur den Fortschritt.

**Flags je Talk** (keine, wenn off; crit zuerst): crit „Überfällig“ (späte Schritte, mit Owner); info „Bald fällig“ (Schritt bis Datum); info „Owner fehlt“ (späte oder bald fällige Schritte ohne Owner); in ≤21 Tagen und onsite ohne Ort: info „Ort fehlt“; in ≤21 Tagen ohne Abstract: info „Abstract fehlt“; YouTube-Link bei Veröffentlichung = nein: crit „Freigabe“ (einzige rote Ausnahme ohne Frist); YouTube-Link aber Status nicht veröffentlicht: info „Status“ mit Fix `Status=veröffentlicht`; sonst vergangen und Status fix/angefragt/Idee/leer: info „Status“ mit Fix `Status=durchgeführt`; vergangen ohne Teilnehmende: info „Zahlen“; Speaker fehlt im Tab Speaker: info „Speaker“; ein Namensabgleich Speaker gegen Tab Speaker findet keinen Hinweis „Schreibweise“ mehr. Prozess-Flags = Überfällig, Bald fällig, Owner fehlt; alle anderen = „Daten prüfen“.

**Lücken:** für die nächsten 4 Monate jeder Monat ohne Talk (nicht off): info „Semesterplan“ („Ziel laut SOP: ein Talk pro Monat“).

**Handlungsbedarf:** Talks mit Flags plus Lücken; Rang crit vor info, dann anstehend vor vergangen, dann Nähe zum heute.

**Ansicht Talks**
1. Nächster Talk (frühester ab heute, nicht off): „heute/morgen/in N Tagen“, Titel, Speaker, Datum + Uhrzeit, Reihe, Format, Ort, Fortschritt, „x von y Schritten“, „N überfällig“.
2. Zahlenzeile (Filter-Schalter, gleicher Block wie bei To-dos): Anstehend; Mit überfälligen Schritten (crit); Schritte fällig in 7 Tagen; Schritt ohne Owner; Daten prüfen; Aufnahme ausstehend (gehalten, YouTube-Schritt offen); Gehalten. Teilnehmende gesamt und YouTube-Views nach 4 Wo. stehen als Text im Abschnitt Zahlen.
3. Handlungsbedarf-Liste mit Link zum Talk.
4. Filter: Suche (alle Spalten), Zeitraum (alle, anstehend, vergangen, ohne Termin), Reihe, Status, Owner (Lectures-Owner und Owner offener Schritte), mit Zählern; aktive Filter als Chips.
5. Liste gruppiert: Anstehend (aufsteigend), Vergangen (absteigend), Ohne Termin. Zeile: Datum (Mono, relativ), Titel, Speaker, Reihe, Status, Anzahl Hinweise, Fortschritt (n/m) und nächster offener Schritt mit Fälligkeit (überfällig in Rot). Klick öffnet das Detail (Route `#/talks/<key>`, Esc schließt; ab 1024 px rechte Spalte, sonst Bottom-Sheet). Inhalt: Flags, Ablauf nach Phasen (Owner, Fälligkeit, Notiz aus Log; „Entfällt: …“), Eckdaten, Speaker-Block (Kontakt nur nach Klick „Kontakt anzeigen (nur intern)“), Abstract, „Nach dem Talk“ (gehaltene: TN vor Ort/online/gesamt, Views, YouTube-Link oder Hinweis, Lief gut/Verbessern, Berichte), verknüpfte To-dos (ab PR 3), Notizen, Link „Zeile N im Sheet“.
6. Zahlen: gehaltene Talks mit Datum als echte Tabelle (`<table>`), Spaltenüberschriften „Teilnehmende“ und „YouTube-Views nach 4 Wochen“ über den Balken, Fußnote „fehlt = Wert sollte da sein, – = noch nicht fällig“, „Ø N Teilnehmende pro Talk“.
7. Speaker-Pool: Zahlenzeile je Status als Schalter (Idee, angefragt, zugesagt, gesprochen, abgesagt, pausiert, dann unbekannte) plus „Endorsements erhalten“ (Endorsement = ja unter gesprochen). Ohne Filter ohne gesprochen/abgesagt. Zeile klappt auf: Thema, Kontakt via, Empfohlen von, Nächster Schritt, Endorsement (nur gesprochen), Letzter Kontakt, Notizen, „Talk am … öffnen“.

**Schreiben (PR 2):** Schritt-Änderung = neue Zeile in Talk-Schritte `[heute, Schlüssel, Schritt, Status, Owner, Von=Name aus Zugang, Notiz]`. Eckdaten = Zelle in Lectures; Zeile frisch lesen, Suche: gleiches Datum und exakte Speaker-Zelle, sonst `nameMatch`; nicht gefunden → „Zeile für X nicht gefunden. Neu laden und nochmal versuchen.“ Nicht änderbar: Speaker, TN gesamt.

## To-dos (Koordination) — PR 3
Bereich `'To-dos'!A1:U1000`, Refetch 5 Minuten. Spalten: ID, To-do, Status, Ebene, Modus, Ziel, Bereich, Prio, Deadline, Wartet auf, Delegiert an, Nächster Schritt, Quelle, Link, Erfasst, Erledigt, Notiz, Geändert, dazu (Owner-Prinzip, wie im BPSA-Sheet, am Ende) optional `Owner` (Kürzel, mehrere mit Komma oder Leerzeichen), `Kontext` (PSNG, BPSA, Beide), `Verknüpft` (IDs). Die App läuft mit und ohne diese Spalten (Erkennung über die Kopfzeile, `hasOwnerColumn`). Werte: Status offen|läuft|wartet|geparkt|erledigt|verworfen; Ebene Schritt|Projekt|Ziel; Modus selbst|koordinieren|entscheiden|delegieren; Prio A|B|C. Regeln isDone, late, week, waiting, touched, Ziele, Sortierung, Mood wie Referenz-Modul `T` (Zeilen 627–794). **Owner-Prinzip:** Anzeige `owners` = Owner-Kürzel (über das Team aus Zugang zu Namen aufgelöst), sonst „Delegiert an“, sonst bei Modus selbst, koordinieren, entscheiden die Koordination-Inhaber, sonst leer = „Ohne Owner“. „Wartet auf“ ist kein Owner. **Status-Filter (ADR 0007):** Auswahl „Status“ in der Filterzeile mit Zahlen: Überfällig, Diese Woche, Wartet, Ohne Owner (offen, `owners` leer), Prio A, mit HR-Feature zusätzlich Widerspruch HR. Erledigte haben keinen Status-Eintrag, sie kommen über „Erledigte zeigen“. **Liste:** Gruppen nach Fälligkeit (Überfällig, Diese Woche, Später, Ohne Deadline, dann Geparkt und Erledigt (inkl. verworfen; nie Überfällig), `src/domain/todos/due.ts`), eine Zeile pro To-do. Der Modus ist weder Filter noch Gruppe (bleibt im Sheet und für die Übergangsregel). Filter in „Alle“: Status, Person (über `belongsTo`), Bereich, Bearbeitet, Erledigte zeigen. **Suche:** jedes Wort muss irgendwo in der Zeile stehen (Reihenfolge egal, ohne Akzente), Treffer erscheinen auch erledigt oder geparkt; in „Meine“ nur eigene. **Abhaken:** optimistisch, Hinweis „T104 erledigt · Rückgängig“ (6 s), Rückgängig schreibt Status und Erledigt-Datum von vorher zurück (`restoreTodo`), die Zeile bleibt in dieser Sitzung unter „Erledigt“ sichtbar. **Owner setzen:** `setOwner(id, kürzel)` schreibt eine Zelle in `Owner` (Zeile frisch lesen, per ID finden); fehlt die Spalte: „Spalte Owner fehlt im Sheet.“ Neues To-do: Owner = Kürzel der angemeldeten Person, wenn die Spalte existiert. Abhaken: Status=erledigt, Erledigt=heute, Geändert=heute. Neues To-do: ID = höchste `T<n>` + 1 (zweistellig gepolstert), Erfasst und Geändert = heute, Quelle „App TT.MM.JJJJ“, Zeile per `append` in Kopfzeilen-Reihenfolge. Verknüpfte To-dos je Talk: Nachname (≥4 Zeichen) im Text aus To-do + Nächster Schritt + Notiz; oder Vorname, wenn Bereich Lectures / Ziel Lecture-Pipeline, mehrteiliger Name und Erfasst ≤60 Tage vom Talk.

## Kandidat:innen (HR, nur Rolle hr) — PR 4
Bereiche: `Kandidaten!A1:AA1000`, `Abbrüche!A1:AC1000`, `'Formularantworten 1'!A1:U500`, `Notizen!A1:E2000`, `Members!A1:B200` (nur Namen). Wer mit Status Core oder Helper in Members steht, gilt als fertig integriert und hat keinen Handlungsbedarf; steht der Status noch in der Pipeline, kommt nur der Hinweis, ihn nachzuziehen. Wiedervorlagen zählen nicht mehr bei Core und Helper. **Flags je Person** (crit zuerst, dann Rückmeldung): crit nur Deadline oder Wiedervorlage in der Vergangenheit; info Deadline oder Wiedervorlage in 0–7 Tagen, Follow-up ab 4 Tagen bei „Warte auf Termin“, Kontakt ab 14 Tagen oder ohne Datum, Check-in ab 11 Tagen bei laufender Probeaufgabe, Weekly, Rückmeldung (Team hat entschieden, Person noch nicht benachrichtigt), Integration. Stufen, Checkliste (10 Schritte), Fortschritt, Widerspruch zu To-dos, Mood wie Referenz-Modul `H` (Zeilen 799–1053). Schreiben nur in Kandidaten (Zeile per `norm(Vorname Nachname)`), nie für Abbrüche oder „Nur Formular“. Erlaubte Pipeline-Status beim Schreiben: Neu eingegangen, Warte auf Termin, 1:1 geführt, Probeaufgabe läuft, Review, Core, Helper, Pause, Abgesagt. Kontaktdaten nur nach Klick, nie in Listen, nie in Suche-Treffern angezeigt, nie offline gespeichert. **Notizen:** Das Detail zeigt alle Notizen der Person aus dem Tab Notizen (neueste zuerst, Datum, bei Gleichstand spätere Zeile; Person = voller Name wie im Modell), die ersten 3, dann „Alle n Notizen zeigen“. Ohne Notizen erscheint der Kommentar. „Notiz hinzufügen“ hängt eine Zeile `[heute TT.MM.JJJJ, Person, Quelle = Orga-App, Notiz, Von = Vorname der angemeldeten Person]` per `append` an (Kopfzeile frisch lesen, Spalten Datum, Person, Notiz Pflicht, Quelle und Von optional, Formel-Schutz, höchstens 50.000 Zeichen). Optimistisch, bei Fehler Rücksetzen, offline gesperrt, nicht gecacht.

## Zugang
Tab `Zugang` im Lecture-Sheet: E-Mail, Name, Rollen (kommagetrennt: kern, hr, admin, koordination, bpsa), optional Kürzel (Spalte über die Kopfzeile; Fallback: Name in Großbuchstaben). Mehrere Zeilen mit gleichem Namen sind eine Person (E-Mails gesammelt, Rollen vereinigt). Vergleich der Login-E-Mail klein geschrieben und getrimmt. Alias einer Person ist der Vorname. Namen dieser Liste sind die Teamnamen (Owner-Auswahl, Avatare/Initialen).

## BPSA-Tab (nur lesen, ADR 0006)
Nur für die Rolle `bpsa`. Sheet `1avCLBCcHPuVjUGJbWeNXFikxHw9cHQzM6aQhsij8ueE`, Bereich `'To-dos'!A1:U1000`, Refetch 5 Minuten, IDs `B01` ff. Spalten wie PSNG-To-dos plus `Owner` (Kürzel, kommagetrennt), `Kontext` (BPSA, PSNG, Beide), `Verknüpft` (kommagetrennte IDs, auch T-IDs). Fehlende Spalten oder gekürzte Zeilen sind leer. Ansicht `#/bpsa`: gleiche Zeilenliste und Detailspalte wie bei den To-dos, aber ohne Abhaken, Notiz und Anlegen. Filter: Status (Standard offen und läuft), Prio, Kontext, Bereich, Suche. Link „Im Sheet bearbeiten“. Fehler (403, 404, Netz) zeigen „BPSA-Sheet nicht erreichbar“, PSNG läuft weiter. „Neu laden“ lädt BPSA und PSNG neu.

**Verknüpfungen:** In der Zeile Logo und Name der Organisation („BPSA“, „PSNG“), im Detail Logo und ID je Verknüpfung, in beiden Tabs (im PSNG-Tab nur, wenn BPSA-Daten geladen sind). Klick zeigt Titel und Status, unbekannte IDs sind grau („ID nicht gefunden“). Gepflegt wird nur `Verknüpft` im BPSA-Sheet, die Rückrichtung erzeugt die App.

**Koordination als Rolle:** Nur als Übergangsregel: wo weder Owner noch „Delegiert an“ stehen und der Modus selbst, koordinieren oder entscheiden ist, zählen die Vornamen aller Personen mit Rolle `koordination` (nur PSNG). Ohne Rolleninhaber bleibt die Anzeige leer („Ohne Owner“).

**Zuordnung `belongsTo(todo, person, koordinationHolders)`** (für „Meine To-dos“ und den Personenfilter), strikte Reihenfolge: (a) `Owner` nicht leer: nur ein Treffer mit dem Kürzel der Person zählt, sonst gehört das To-do ihr nicht (keine weiteren Regeln); (b) `Owner` leer und `Delegiert an` enthält den Vornamen als ganzes Wort; (c) Übergangsregel: `Owner` und `Delegiert an` leer, Quelle PSNG, Modus selbst, koordinieren oder entscheiden und Person bei der Koordination. Sonst nein.

1. Mood-Meter im UI zeigen? (im Dashboard war es eine „Spielerei“; die Berechnung existiert in der Domain)
2. Tab `Konfiguration` (Schritte, Rollen): Spalten mit Lennert abstimmen, bevor er angelegt wird.
3. Talk-ID-Migration (Spalte `ID`, L001 ff.): eigene Aufgabe, Apps Script betroffen.
4. Avatare: Fotos aus psng.info (öffentlich), sonst Initialen. `scripts/sync-photos.mjs`, Zuordnung über den Namen (Team aus Zugang, Speaker tolerant gegen Schreibweisen).
5. Produktions-Domain `app.psng.info`.
6. „Owner fehlt“ beim YouTube-Schritt (Schnitt/Upload) erscheint erst nach dem Talk als ruhiger Hinweis, weil dieser Schritt keinen Standard-Owner hat. Soll es einen geben (z. B. Medien-Team)?


## To-dos: Meine und Alle (Startseite, ADR 0007)
Ein Tab „To-dos“ mit Umschalter „Meine (n) | Alle (n)“ (n = offene). Routen: `#/todos` (Meine, Startseite und Fallback für unbekannte Routen), `#/todos/alle`, `#/todos/<ID>` und `#/todos/alle/<ID>` (Detail offen). `#/meine` (alter Link) leitet auf `#/todos` um. Logik: `src/domain/todos/list.ts` (`buildList`), `mine.ts`, `view.ts`.

**Kopf:** Titel, Umschalter, Suche, „Neues To-do“. Die Filter (Status, Bereich, Bearbeitet) liegen auf allen Größen hinter dem Knopf „Filter“, eine Zahl am Knopf zeigt, wie viele aktiv sind. Darunter die Schlüsselziele, zugeklappt eine Zeile, damit die Liste oben beginnt.

**Meine:** Auswahl `belongsTo(todo, person, koordinationHolders)` über PSNG und (mit Rolle `bpsa`) BPSA. Status: Standard offen, leer, läuft und wartet, Schalter „auch geparkt“. Ist eine BPSA-Zeile mit einer ausgewählten PSNG-Zeile verknüpft (beide Richtungen), steht sie eingerückt darunter und nicht noch einmal separat. BPSA-Zeilen haben keine Checkbox (nur lesen). Filter: Bereich, Bearbeitet. „Ansicht als“ gibt es nicht mehr.

**Alle:** alle PSNG-To-dos. Oben die Ziele als schmale Zeilen mit Fortschritt, einklappbar (Zustand im Browser, `localStorage`, Standard zugeklappt, in „Meine“ und „Alle“ gleich, Kinder immer vollständig, Fortschritt bezieht sich aufs ganze Ziel). Filter: Person (über `belongsTo`), Bereich, Bearbeitet, Erledigte zeigen.

**Liste:** Gruppen nach Fälligkeit (Überfällig, Diese Woche, Später, Ohne Deadline, Geparkt, Erledigt), leere fehlen. Eine Zeile pro To-do: Checkbox, Titel, Person (oder „Ohne Owner“) und Fälligkeit (überfällig mit Symbol und Text „14 T. drüber“). ID, Bereich, Prio, „wartet auf“ und Verknüpfungen stehen nur im Detail. Ausnahmen: „BPSA“ an BPSA-Zeilen (sie haben keine Checkbox) und der Widerspruch zum HR-Sheet (Rolle `hr`). Ganze Zeile öffnet das Detail, die Checkbox hakt ab.

**Detail:** ab 1024 px rechte Spalte (sticky, eigener Scroll), darunter Bottom-Sheet. Inhalt: Abhaken (oder „Wieder öffnen“), Owner (Auswahl aus dem Team mit Kürzel, schreibt in die Spalte `Owner`; fehlt die Spalte: Text und Hinweis „Spalte Owner fehlt noch im Sheet“), Deadline, Prio, Bereich, Ziel, Nächster Schritt, Wartet auf, Delegiert an, Kontext, Link, Verknüpft, Notiz (anhängen, wie bisher mit Datum), erfasst und bearbeitet, „Im Sheet öffnen“. BPSA-Zeilen sind nur lesbar.

**Neues To-do:** Bottom-Sheet (ab 1024 px wie alle Fenster in der Mitte) mit To-do, Owner (vorausgefüllt mit dem eigenen Kürzel, nur wenn die Spalte `Owner` existiert, sonst „Delegiert an“), Status, Deadline, Prio, Bereich, Ziel. Ebene ist immer „Schritt“, Modus „selbst“ (zählt nur in der Übergangsregel). Nach dem Anlegen öffnet sich das Detail.

**Tastatur (Desktop, nicht in Eingaben):** j/k oder Pfeile = Auswahl, Enter = öffnen, x = abhaken, z = letzte Änderung rückgängig (global auch Strg/Cmd+Z), n = neues To-do, / = Suche, Esc = Detail schließen, ? = Übersicht.

## Rückgängig (global, `src/app/undo/`)
- **Stapel:** `UndoProvider` im App-Rahmen hält höchstens 20 Einträge `{ label, undoneLabel, run }` im Speicher, nur für diese Sitzung. Beim Abmelden verschwindet er mit der App. API: `useUndo()` mit `push(entry)`, `undoLast()`, `canUndo`, `last`, `notify(message, action?)`. Der Provider rendert auch den einen Hinweisbereich (`ToastRegion`).
- **Bedienung:** `push` zeigt „<label>“ mit dem Knopf „Rückgängig“ (nimmt genau diesen Eintrag zurück). Dazu der Knopf „Rückgängig: <label>“ in der Seitenleiste und, am Handy, in der Kopfzeile; Strg/Cmd+Z (nicht in Eingabefeldern) und `z` in den To-dos. Danach „Rückgängig: <undoneLabel>“. Läuft schon ein Rückgängig, startet kein zweites. Rückgängig wird nicht wiederholt (kein Wiederherstellen).
- **Fehler:** `conflict` oder `row_missing` entfernen den Eintrag, Netzwerkfehler lassen ihn stehen. Die Meldung ist der Text des `SheetsError`, ohne Zellinhalte.
- **Schreiben:** kompensierend und mit Konfliktprüfung. Frisch lesen, Zeile über die ID finden, prüfen, dass die Hauptzelle noch genau den Wert hat, den die Aktion geschrieben hat; sonst `conflict` („Inzwischen im Sheet geändert. Nicht rückgängig gemacht.“), nichts geschrieben. Den Stand davor liefern die Schreibfunktionen aus den frisch gelesenen Werten zurück (nicht aus dem Cache). To-dos: `revertStatus` (Abhaken, Wieder öffnen; Prüfung Status), `revertOwner` (Prüfung Owner), `revertNote` (Prüfung Notiz, Geändert zurück), `clearCreatedTodo` (neues To-do: alle gefüllten Zellen der Zeile auf leer, ID zuletzt, Prüfung ID und `To-do`). Zeilen werden nie gelöscht; die leere Zeile bleibt im Sheet stehen, `parseTodos` und `nextTodoId` überspringen sie, die ID wird neu vergeben. Danach wird die To-do-Abfrage neu geladen.
- **Talks** (`src/features/talks/useTalkUndo.ts`, Funktionen in `repos/talks.ts`): Schritt-Änderung (`clearStepLog`) und Talk-Bericht (`clearReport`) leeren die angehängte Zeile, Eckdaten (`revertLecture`) schreiben die alten Werte zurück. Hinweise: „<Talk>: <Schritt> erledigt“ bzw. „Owner …“, „Bericht zu <Talk> gespeichert“, „Eckdaten von <Talk> geändert“. Bei Eckdaten ohne Talk-ID ändert ein neues Datum den Schlüssel: Rückgängig sucht zuerst den neuen, dann den alten und öffnet das Detail wieder unter dem alten Schlüssel. Die Schritt-Anzeige leitet sich aus der jüngsten Log-Zeile je Schritt ab und überspringt geleerte Zeilen (ohne Talk und Schritt), dadurch gilt der vorige Stand wieder.
- **HR** (`src/features/hr/useHrUndo.ts`, `repos/hr.ts`): Änderungen an Kandidat:innen (Status, Haken, Buddy, Daten, Kommentar; `revertCandidate`) und Notizen (`clearCandidateNote`). Geprüft wird je Zelle, ob noch der geschriebene Wert steht (Haken als TRUE/FALSE, Datum nach Tag verglichen); ein vorher leerer Haken wird wieder leer. Hinweise nennen nur den Vornamen („Marlene: Status Review“, „Notiz zu Marlene gespeichert“), nie Kontaktdaten. Die HR-Abfrage wird danach neu geladen, HR-Daten bleiben nie offline gespeichert.
- **Angehängte Zeilen** (`clearAppendedRow` in `src/data/sheets/appended.ts`, gemeinsam für Schritte, Berichte, Notizen): `append` liefert die geschriebene Zeile zurück. Rückgängig liest den Tab frisch, sucht die Zeile, deren Zellen genau diesen Werten entsprechen (Text getrimmt, Datum nach Tag, Haken ohne Groß/Klein, nichts dahinter), nimmt bei mehreren Treffern die letzte, und setzt alle gefüllten Zellen auf leer. Kein Treffer: `conflict`. Die leere Zeile bleibt stehen.

## Timeline (nur lesen, ADR 0011)
Nur für die Rolle `koordination`. Ansicht `#/timeline`, Sheet „PSNG Timeline“ `1BmuxrFZItPQ5MasRNDnp8SJDu2_eK48DywoBXCOMv6w`, Bereich `Timeline!A1:Z1000`, Refetch 15 Minuten, nicht offline gespeichert. Spalten (über die Kopfzeile): ID (`TL01` ff.), Start, Ende, Genauigkeit (Tag, Monat), Titel, Zeile (Bereich), Status (umgesetzt, geplant, offen), Größe (1 bis 3), Quelle, Link, Notiz, optional Weg (am Ende). Zeilen mit einem Wert in Weg sind Schritte eines möglichen Wegs: Sie stehen nur im Abschnitt „Wege ab <Monat Jahr>“ unter dem Zeitstrahl (ab 1024 px als Abzweigungen, darunter als Listen je Weg), zählen weder in Punktzahl, Filtern noch Engpässen und sind im Rückblick ausgeblendet. Ohne Spalte oder Werte ändert sich nichts. Lectures kommen aus dem Lecture-Sheet. Engpass: Ein Monat ist eng, wenn die Größen der offenen und geplanten Punkte zusammen mindestens 3 ergeben, ohne Lectures. Bearbeitet wird im Sheet.
- **Ab 1024 px:** Zeitstrahl, eine Zeile je Bereich, Heute-Linie, Engpass-Monate als Band mit Summe. Status hat je eine Form (umgesetzt gefüllt, geplant hohl, offen Raute), Größe 1 bis 3 bestimmt die Formgröße, Lectures nach Teilnehmenden (ab 20 mittel, ab 50 groß), BPSA-Talks mit Ring. Das Detail liegt unten über dem Zeitstrahl, damit er seine Breite behält.
- **Darunter:** Liste nach Monaten, frühere Monate eingeklappt, Detail als Bottom-Sheet.
- **Filter:** Zeitraum (Alles, Rückblick, Ausblick), Status, Bereiche. Team Dynamics ist zuerst aus. Engpässe zählen immer alle Bereiche, unabhängig von den Filtern.
- **Detail:** Bereich und Status grenzen die Ansicht ein. Quellen sind Links: „#034“ erscheint als „Meeting-Protokoll #034“. Der Link steht in der Spalte `Link`, bei mehreren Quellen durch Leerzeichen getrennt in derselben Reihenfolge. Fehlt er, führen Protokolle zum Meetings-Doc, „Wiki …“ zum Wiki. In Notizen sind To-dos (T52), Talks (L012) und Webadressen klickbar.
- **Unlesbare Zeilen** (Datum, Bereich oder Status ungültig) stehen in einem Hinweis mit Zeilennummer, sie fallen nie still weg.

## Einstellungen, Quellen und Hilfe, Kurz erklärt
- **Einstellungen** (`#/einstellungen`, `src/features/settings/`): Design Hell, Dunkel oder System (Standard), Theme (PSNG-Standard, Psychedelic, Medieval, Arcane, Love; nur Tokens, siehe ADR 0009), Mood-Meter an oder aus (Standard aus, wirkt auf die Stimmungsanzeige unter To-dos, Talks und Kandidat:innen), BPSA anzeigen (nur mit Rolle `bpsa`, Standard an; aus blendet Tab, To-dos, Verknüpfungen und Quellen der BPSA aus und lädt das Sheet nicht, `useShowBpsa`, Talks der BPSA bleiben) und der Knopf „Erklärung öffnen“. Gespeichert pro Gerät in localStorage über `useSetting` (`src/app/settings.ts`, jeder Zugriff in try/catch, Werte werden validiert). Es sind keine Personendaten, deshalb löscht das Abmelden sie nicht.
- **Quellen und Hilfe** (`#/hilfe`, `src/features/help/`, Daten in `src/app/sources.ts`): ausklappbare Gruppen Sheets (je Sheet Link und Tabs per `#gid=`), Formulare (Ausfüllen `/viewform`, Bearbeiten `/edit`, Ziel der Antworten) und Doku. HR-Sheet und HR-SOP nur mit Rolle `hr`, BPSA-Sheet nur mit Rolle `bpsa`, PSNG Timeline nur mit Rolle `koordination`. Neue Links oder Tabs: nur `sources.ts` ändern.
- **Kurz erklärt (geführte Tour):** Hinweisstreifen oben im Inhalt jeder Seite mit „Tour starten“, „Später“ (nur diese Sitzung, sessionStorage) und „Ausblenden“ (dauerhaft, localStorage `psng-intro`); Knöpfe stehen direkt hinter dem Text. Die Tour (`src/features/help/Tour.tsx`, Schritte in `tourSteps.ts`, in Blöcken: Einstieg, To-dos, Talks, Kandidat:innen nur mit Rolle hr, Abschluss; die Karte zeigt „Block · n von m“, zu Beginn von To-dos, Talks und Kandidat:innen auch „Block überspringen“; Schritte mit `open` öffnen am Desktop das erste Element der Liste und schließen es danach wieder, am Handy entfallen sie; der Schritt Stimmung nur bei eingeschaltetem Mood-Meter) wechselt bei „Weiter“ im Hintergrund die Ansicht und hebt das Ziel hervor (Aussparung mit Ring in `--accent-brand`). Ziele per `data-tour` oder stabilem aria-Selektor, fehlt ein Ziel (Rolle, mobil), läuft der Schritt ohne Spotlight. Karte neben dem Ziel (Desktop) oder als Sheet (mobil), Esc beendet und kehrt zur Startansicht zurück, Pfeiltasten und Enter führen weiter, „Fertig“ blendet den Streifen dauerhaft aus. `#/hilfe` hat zwei Hauptbereiche (eingeklappt): „Erklärung“ (Tour starten, Die App im Überblick) und „Quellen“ (Sheets, Formulare, Doku).
- **Logo:** Original `public/psng-logo.png` auf runder weißer Fläche (`LogoMark`), in hell und dunkel gleich. **Mood-Meter** unter To-dos (alle PSNG-To-dos), Talks und Kandidat:innen als schmaler Bogen mit der Zahl in der Mitte (`MoodPanel`/`MoodGauge` in `src/ui/blocks`, Inline-SVG, Wert und Label zusätzlich als Text), nur wenn es in den Einstellungen eingeschaltet ist.
- **Handy in Desktop-Ansicht:** Ist in Chrome (Android) „Desktopwebsite“ an, ignoriert der Browser die Breitenangabe und alles wird winzig, auch in der installierten App. `src/app/desktopSite.ts` erkennt das vor dem ersten Rendern und vergrößert alle Maße aus den Stylesheets. Feste Größen in Komponenten deshalb in rem statt px angeben.
- **Navigation:** Seitenleiste unten Quellen und Hilfe sowie Einstellungen. Mobil zeigt die Tab-Leiste bis zu vier Ansichten plus „Mehr“; das Sheet „Mehr“ enthält weitere Ansichten, Quellen und Hilfe, Einstellungen und das Konto (Abmelden). Der Theme-Umschalter ist nur noch in den Einstellungen.

## Feedback in der App, PSNG intern
- **Feedback:** Eigenes Sheet „PSNG Orga-App Feedback“ im Drive-Ordner IT, Tab `Feedback`, Spalten Zeitstempel, Name, E-Mail, Bewertung, Was hilft, Was stört oder fehlt, Idee, Ansicht (über die Kopfzeile gefunden, nur anhängen, nie lesen außer der Kopfzeile). Formular als Sheet (rechts am Desktop, unten mobil): Name (aus Zugang vorausgefüllt, Pflicht), Bewertung 1 bis 5 (freiwillig), drei Textfelder (mindestens eines gefüllt). E-Mail kommt automatisch aus der Anmeldung, Ansicht ist nur der Bereich (`todos`, `todos/alle`, `talks` …), nie eine ID. Formel-Schutz über `safeRow`. Einstiege: `#/hilfe` (oben), `#/einstellungen`, Seitenleiste unten, „Mehr“-Sheet.
- **Einladung:** Streifen wie der Intro-Streifen, nie gleichzeitig mit ihm, ab der 3. Sitzung (Zähler in localStorage `psng-feedback`), nicht für Rolle `admin`. „Später“ fragt nach 3 weiteren Sitzungen wieder, „Nicht mehr fragen“ ist dauerhaft, nach abgeschicktem Feedback 30 Tage Ruhe. Logik in `src/domain/feedback.ts`.
- **PSNG intern (`#/hilfe`, dritter Hauptbereich):** Wissen und Beschlüsse, Ablagen im Drive, Prozesse (SOPs). Daten in `src/app/sources.ts` (`INTERN`). HR-Ordner und HR-SOP nur Rolle `hr`.
- **Logo:** Logo und „PSNG Orga“ in Seitenleiste und Kopfzeile führen zur Willkommensseite `#/start`: Gruß mit Foto, Datum, die sichtbaren Bereiche als Zeilen (eigene überfällige und diese Woche fällige To-dos, nächster Talk) und die Tour. Startseite beim Öffnen bleibt `#/todos`.

## Kleine Extras

- **Willkommen:** nach einem echten Login (nicht beim Neuladen) Foto und „Willkommen, Vorname“, dann Zoom durch das Foto in die App (`src/features/access/Welcome.tsx`). Überspringen mit Klick oder Esc, bei reduzierter Bewegung nur Überblendung. Demo nur mit `?welcome`.
- **Leere Liste feiern:** fällt die Zahl eigener offener To-dos durch Abhaken auf 0, kurzes Konfetti und ein wechselnder Satz (`src/domain/todos/celebrate.ts`).
- **Logo:** 7 Klicks in 3 Sekunden drehen das Logo („Gut gefunden“).
- **Über die App:** Credits auf `#/hilfe`. Ist die KI eingebaut (`VITE_AI=on`), steht dort, dass sie standardmäßig aus ist und pro Gerät eingeschaltet wird.

## KI v2: KI-Chat und „Mit Claude verarbeiten“ (live, pro Gerät standardmäßig aus)
Entscheidung und Datenschutz: `docs/decisions/0010-ki-function.md`. Stand: Kern, Function und Oberfläche fertig, geprüft nur im Demo-Modus. Mit echtem Schlüssel noch nicht getestet. Schalter `VITE_AI`, ausgeliefert `off`: dann ist nichts davon sichtbar.

**Neue To-dos:** Claude bekommt die Bereiche aus dem Sheet und die Vornamen des Teams und setzt immer Bereich, Status, Ebene und Prio. Mehrere Owner sind möglich („Anna, Ben“), wer nicht im Team ist, fällt einzeln weg. Fehlt der Bereich doch, steht das als Hinweis in der Vorschau.

**Vormerken:** Knopf „Für Claude vormerken“ im Detail von To-do, Person (nur Rolle `hr`) und Talk. Mehrmals Vormerken hängt neue Zeilen an, „Bearbeiten“ ersetzt den Text, „Entfernen“ nimmt den Eintrag heraus. Am Feld steht der Hinweis, dass der Text so an Claude geht, auch Namen, Links und Kontaktdaten. Freie Texte gibt man über „KI-Chat“ ein (Seitenleiste, am Handy das Symbol oben). Notizen zu To-dos und Talks überleben ein Neuladen (localStorage), Notizen zu Personen bleiben nur im Speicher. Abmelden leert alles.

**Leiste und Vorschau:** Sobald etwas vorgemerkt ist, zeigt eine Leiste die Anzahl und „Mit Claude verarbeiten“. Ein Klick auf den linken Teil öffnet die Liste aller vorgemerkten Texte (`QueueSheet`), je mit „Bearbeiten“ und „Entfernen“. Die Vorschau („Vorschlag von Claude“) hat je Änderung einen Haken, „Bisher“ und „Neu“, den angehängten Text, den Grund und Hinweise, was nicht übernommen oder nicht schreibbar ist. Geschrieben wird erst mit „Übernehmen“. Schließen bricht nichts ab: Die Leiste zeigt „Claude arbeitet noch“, danach „Vorschlag fertig“ mit „Ansehen“. Der Vorschlag bleibt im Speicher, bis er übernommen oder verworfen wird, höchstens bis zum Neuladen. Kommt über „KI-Chat“ neuer Text dazu, startet eine neue Anfrage mit allem Vorgemerkten und ersetzt den alten Vorschlag. Notizen, die während der Verarbeitung dazukommen, bleiben vorgemerkt (`removeSent`). Ändern sich Notizen nach der Anfrage, sagt die Vorschau das und bietet „Neu verarbeiten“ an (`sameQueue`).

**Schreiben:** mit den vorhandenen Schreibfunktionen, jede Zielzeile frisch gelesen und über den Schlüssel gefunden. Hat jemand das Feld inzwischen geändert, wird der Eintrag nicht gespeichert und gemeldet. Ein „Rückgängig“ nimmt alles aus einem Übernehmen zurück, die Notizen sind dann wieder vorgemerkt. Entfernt werden nur Vormerkungen, die im Vorschlag vorkamen und gespeichert wurden.

**Plan:** `{ todo: [{id, set, note, why}], hr: [{key, set, note, why}], new: [{set, why}], talk: [{key, set, note, why}], steps: [{key, step, status, owner, note, why}] }`. `set` = Spalte → neuer Wert, `note` = nur der neue Text, den die App anhängt (To-do: Spalte `Notiz`, Person: neue Zeile im Tab `Notizen`, Talk: Spalte `Notizen`). Erlaubte Spalten stehen in `src/domain/ai/plan.ts`.

**Grenzen:** höchstens 30 Einträge je Art, 20 freie (je 10.000 Zeichen, darüber eine Meldung), 2000 Zeichen je Notiz, 80 offene To-dos zum Zuordnen.

**Demo:** Mock-Planer ohne Netzwerk (`mockPlan`).
