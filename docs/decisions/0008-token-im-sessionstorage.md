# ADR 0008: Token im sessionStorage

Datum: 05.12.2026
Status: angenommen

## Kontext

Das Google-Zugriffstoken lag bisher nur im Speicher. Jedes Neuladen (Strg+R, Deploy, Absturz des Tabs) führte deshalb zurück auf die Anmeldeseite. Für ein Team, das die App täglich nebenbei nutzt, ist das lästig.

## Entscheidung

Die App legt Token, Ablaufzeit und E-Mail im `sessionStorage` ab (Schlüssel `psng.session`).

- Beim Start wird ein Token mit mehr als 2 Minuten Restlaufzeit übernommen, ohne Anmeldeseite.
- Ist es abgelaufen und die E-Mail bekannt, versucht die App eine stille Erneuerung (`prompt: ''` mit `hint`). Scheitert sie, folgt die Anmeldeseite.
- Abmelden, ein 401 und `clearAllLocalData` löschen den Eintrag.
- Jeder Storage-Zugriff steht in try/catch, gelesene Werte werden geprüft. Kaputte Einträge werden gelöscht.

## Abwägung

- **XSS-Risiko:** Ein Skript auf der Seite könnte das Token lesen. Das Risiko ist gering: strenge CSP (nur Google-Login und Google-APIs), kein `dangerouslySetInnerHTML`, alle Sheet-Inhalte sind Text, wenige exakt gepinnte Abhängigkeiten. Im Speicher wäre das Token bei einer XSS-Lücke ebenfalls erreichbar, der Unterschied ist klein.
- **sessionStorage statt localStorage:** gilt nur für den Tab und verschwindet beim Schließen. Kein Token bleibt auf geteilten Rechnern liegen.
- **Lebensdauer:** höchstens bis zum Ablauf des Tokens, also etwa eine Stunde. Kein Refresh-Token, kein Cookie.
- **Nicht gewählt:** localStorage oder IndexedDB (halten über Tabs und Neustarts hinweg) und ein Backend mit Refresh-Token (widerspricht „kein eigener Server“).

## Folgen

- Abmelden entwertet das Token zusätzlich bei Google (`revoke`).
- Ein 403 löscht den Eintrag nicht: Er bedeutet fehlende Freigabe für ein Sheet (zum Beispiel BPSA), nicht ein ungültiges Token.
