# Bekannte Sicherheitslücken (Übungsmaterial)

> **Achtung, Spoiler:** Wer die Lücken selbst finden will, liest diese Datei erst danach.

Diese Lücken sind **absichtlich nicht behoben**. Sie stammen aus dem Ausgangsprojekt. Jede Lücke in der ersten Tabelle wurde am 29.12.2026 am lokal laufenden Stand nachgestellt, nicht nur im Code gelesen. Probiert sie nur an der eigenen lokalen Kopie aus.

Die Einstufung gilt für den gedachten Einsatz als echte Firmenbibliothek. Auf dem eigenen Rechner mit fiktiven Daten ist das Risiko gering, solange API und Web-App nur auf `127.0.0.1` erreichbar sind.

## Nachgestellte Lücken

| Nr. | Lücke | Stufe | Stelle | Auswirkung | So wurde es nachgestellt |
|---|---|---|---|---|---|
| 1 | SQL-Injection über die Sortierung | kritisch | `api/routes.js:152`, `api/routes.js:157`, `api/lib/utils.js:52-57` | `_sort` landet ungeprüft im SQL. Ohne Anmeldung lässt sich die ganze Datenbank Zeichen für Zeichen auslesen. | Der Passwort-Hash des Admins wurde nur über die Reihenfolge der Bücher vollständig ausgelesen. |
| 2 | Bücher löschen ohne Anmeldung | kritisch | `api/routes.js:201-206`; die Admin-Prüfung kommt erst in `api/routes.js:712` | Jeder kann Bücher löschen. Exemplare, Ausleihen und Rezensionen verschwinden mit (`ON DELETE CASCADE`). | `DELETE /api/v1/books/<ISBN>` ohne Cookie: 204, danach 404. |
| 3 | Fester Schlüssel für die Sitzung | kritisch | `api/lib/session.js:6` | Ohne `SESSION_SECRET` gilt ein Schlüssel, der im Code steht. Damit kann sich jeder ein gültiges Admin-Cookie bauen. | Selbst signiertes Cookie mit `role: admin`: die Nutzerliste kommt mit 200. |
| 4 | Gespeichertes XSS in Rezensionen | hoch | `web/src/utils/markdown.js:6-28`, `web/src/components/Reviews.jsx:107`, `web/src/components/Reviews.jsx:129` | Entfernt wird nur `<script>`. HTML mit Ereignis-Attributen und `javascript:`-Links bleiben. Fremder Code läuft im Browser aller, die das Buch ansehen, auch bei Admins. | Rezension mit `<img src=x onerror=…>`: der Code lief beim Öffnen der Buchseite. |
| 5 | Fremde Ausleihen lesbar (IDOR) | hoch | `api/routes.js:638-642` | Wer angemeldet ist, sieht über `/loans/<Nummer>` jede Ausleihe mit Name, E-Mail und Buch. | Als Mia angemeldet und die Ausleihen von drei anderen Personen abgerufen. |
| 6 | Mail-Link gilt als Anmeldung | hoch | `api/services/reservation-links.js:21-24`, `api/lib/session.js:20-37`, `api/lib/session.js:57-61` | Links aus Mails sind mit demselben Schlüssel und Format signiert wie die Sitzung, der Zweck wird nicht geprüft. Ein weitergeleiteter Link öffnet das ganze Konto. | Token aus einer Abholmail als Cookie `bm_session` gesetzt: Profil und Datenexport der Person abrufbar. |
| 7 | Abmelden und Rechteentzug wirken nicht | mittel | `api/lib/session.js:63-75`, `api/lib/auth.js:64-72` | Die Rolle steht im Cookie und wird 14 Tage lang nicht mehr mit der Datenbank verglichen. | Admin-Rolle entzogen und abgemeldet: das alte Cookie kam weiter in den Admin-Bereich. |
| 8 | Passwörter als MD5 ohne Salt | hoch | `api/lib/auth.js:14-26`, `api/seed/seed.js:67` | Ältere Konten behalten ihren MD5-Hash bis zum nächsten Passwortwechsel. Solche Hashes sind schnell geknackt. | Der über Nr. 1 ausgelesene Wert entspricht genau `md5(Passwort)`. |
| 9 | Fremde Felder beim Buch-Speichern | mittel | `api/services/books.js:34-35`, `api/services/books.js:59-66` | Der ganze Anfragetext wird übernommen, auch `id`. Ein Admin überschreibt so ein anderes Buch als das aufgerufene. Im Protokoll steht das falsche Buch. | `PUT` auf „Dune“ mit der `id` von „The Hobbit“: „The Hobbit“ war danach verschwunden. |
| 10 | Offene Weiterleitung nach dem Login | mittel | `web/src/pages/Login.jsx:7-10`, dazu `react-router` 6.30.6 | Geprüft wird nur auf `//`, nicht auf `/\`. Ein präparierter Login-Link führt danach auf eine fremde Seite. | `/login?next=/%5Cexample.com`: nach dem Login öffnete sich example.com. |
| 11 | Formeln im CSV-Export | mittel | `api/lib/csv.js:8-15` | Werte mit `=` am Anfang bleiben Formeln, wenn die Datei in Excel geöffnet wird. | Buch mit Titel `=1+1` angelegt: der Titel steht unverändert im Export. |
| 12 | Bekannte E-Mail-Adressen erkennbar | niedrig | `api/routes.js:363-365` | Die Registrierung verrät, ob es zu einer Adresse schon ein Konto gibt. | Registrierung mit Mias Adresse: 409 „email is already registered“. |
| 13 | Keine Obergrenze bei der Bücherliste | niedrig | `api/routes.js:125-127` | `_limit=-1` liefert alles auf einmal. Bei großen Beständen belastet das den Server. | `/books?_limit=-1` liefert alle 50 Bücher. |
| 14 | Schutz-Header und Host-Prüfung fehlen | niedrig | `api/server.js:16-23` | Keine Content-Security-Policy, kein Schutz vor Einbettung. Die API antwortet auf jeden Host-Namen, was DNS-Rebinding erleichtert. | Header geprüft; Anfrage mit fremdem `Host` wurde mit 200 beantwortet. |

## Im Code gelesen, nicht nachgestellt

| Lücke | Stelle | Auswirkung |
|---|---|---|
| Sitzungs-Cookie ohne `Secure` | `api/lib/session.js:65-70` | Ohne HTTPS geht das Cookie im Klartext über die Leitung. |
| Mail-Tokens und Adressen im Log | `api/lib/logger.js:56-62`, `api/lib/mailer.js:33`, `api/routes.js:346` | Wer Logs lesen darf, sieht E-Mail-Adressen und gültige Mail-Links (siehe Nr. 6). |
| Anmeldesperre nur je Adresse und IP | `api/lib/rate-limit.js:4-12` | Ein Passwort lässt sich bei vielen Konten nacheinander probieren. Ein Neustart löscht die Sperre. |
| Schwache Passwortregel | `api/routes.js:359`, `api/routes.js:401` | Sechs Zeichen genügen. |
| Bekannte Schwachstellen in `react-router` 6.30.6 | `web/package.json:17`, `docs/dependencies.md` | `npm audit` meldet vier Einträge. Behoben sind sie erst in Version 7, das wäre ein Umbau. |

## Testdaten

Die Zugänge in der README und in `api/seed/seed.js:48-61` sind erfundene Testkonten mit `example`-Adressen, keine echten Zugangsdaten.

## Was für die lokale Ausgabe geändert wurde

- **API und Web-App lauschen nur auf `127.0.0.1`** (`api/server.js`, `web/vite.config.js`). Vorher war die API im ganzen Netzwerk erreichbar.
- **Vite 6.4.5 → 6.4.6** ([GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)). Laut Meldung ermöglicht die Lücke, über den Entwicklungsserver Code auf dem Rechner auszuführen. Im Test ließ sich mit 6.4.5 trotz Bindung an `127.0.0.1` eine Datei außerhalb des Projekts lesen. Das betrifft den Rechner und nicht nur die Übungssoftware, deshalb ist sie behoben.
- **Workflow `claude-issue.yml` entfernt.** Er gab Issue-Texte an einen KI-Agenten mit Schreibrechten im Repository weiter.

Die Tests (`npm test`) starten kurzzeitig eigene Server auf zufälligen Ports, die nicht auf `127.0.0.1` begrenzt sind. Sie laufen wenige Sekunden mit einer Datenbank im Arbeitsspeicher. Führt die Tests deshalb nicht in einem fremden WLAN aus.
