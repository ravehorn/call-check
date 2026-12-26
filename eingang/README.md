# Werkstattpost

[Interaktive Arbeitsprobe öffnen](https://ravehorn.github.io/call-check/eingang/) · [n8n-Workflow](werkstattpost.json) · [Testfälle](eingang.test.mjs)

Eine Werkstatt erhält eine Anfrage für drei Innentüren. Das CRM speichert den Vorgang, doch die Antwort geht verloren. Bei der zweiten Zustellung muss die Werkstatt zuerst klären, was beim ersten Versuch passiert ist. In der Demo startet der Test bei Schritt 3. **Erneut zustellen** zeigt den Abgleich.

Der Browser und der manuell gestartete n8n-Workflow verwenden dieselben Funktionen und fiktiven Daten. Beide spielen eine Folge von acht Eingängen im Arbeitsspeicher durch. Modellantworten und CRM sind simuliert. Die Demo verschickt nichts und speichert keine Formulare. Es gibt keine Kundendaten, API-Schlüssel, aktiven Webhooks oder Zeitpläne.

| Eingang | Was passiert | CRM-Zugriff |
|---|---|---|
| 1 · W-142 | Reparaturwunsch mit wörtlichem Beleg | PUT → V-001 |
| 2 · W-142 | Dieselbe Nachricht kommt erneut | keiner |
| 3 · W-143 | Angebot für drei Türen, Bestätigung fehlt | PUT mit verlorener Antwort |
| 4 · W-143 | Externe ID und Kategorie stimmen überein | GET → V-002 |
| 5 · W-144 | Der angegebene Rückrufwunsch steht nicht im Text | keiner |
| 6 · W-145 | Die Auswertung wurde abgelehnt | keiner |
| 7 · W-142 | Geänderter Text mit alter ID | keiner |
| 8 · W-146 | Die Anfrage ist leer | keiner |

Das Ergebnis sind zwei Schreibzugriffe und ein Lesezugriff. Kein Vorgang löst eine Buchung oder eine Kundennachricht aus.

## Selbst testen

Node.js 24 genügt. Die Beispielanwendung benötigt keine npm-Pakete.

```sh
node --test eingang.test.mjs
node build.mjs
```

Der zweite Befehl erzeugt die [Offline-Demo](index.html) und die Importdatei. Die Tests verwenden neben der Simulation auch ein lokales HTTP-Gegenstück auf 127.0.0.1 und eine temporäre SQLite-Datei. Ein Test bricht nach erfolgreichem Schreiben die Verbindung ab, öffnet das Journal neu und prüft, dass nur noch gelesen wird. Ein weiterer prüft dreißig gleichzeitige Zustellungen über zwei Datenbankverbindungen.

### Mit n8n

In einer leeren lokalen Testinstanz die JSON-Datei importieren und den manuellen Start ausführen. Der letzte Schritt vergleicht den Verlauf mit den erwarteten Statuswerten. Im CLI-Test unter n8n 2.50.20 und Node.js 24.24.0 stimmten alle acht Ergebnissätze mit der Referenz überein.

```sh
n8n import:workflow --input=werkstattpost.json
n8n execute --id=WerkstattPost001 --rawOutput > lauf.log
node pruefen.mjs lauf.log
```

Das ausführliche n8n-Protokoll kann interne Laufzeitdaten enthalten. Es bleibt lokal. Die Importdatei hat eine feste Test-ID. Nur in einer separaten Entwicklungsumgebung verwenden.

## Was die Tests absichern

- Die Kombination aus Betrieb und Ereignis-ID bestimmt, ob eine Auswertung nötig ist. Die SQLite-Variante reserviert die Kombination eindeutig. Ein anderer Text unter derselben ID erfordert eine Entscheidung.
- Das Beispiel baut einen Request im Format der [OpenAI Responses API](https://developers.openai.com/api/docs/quickstart) mit [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs). Es verwendet einen Platzhalter für das Modell. Der Prüfcode verlangt einen vollständigen Textblock, zulässige Felder und einen wörtlichen Beleg. Eine passende Textstelle garantiert keine korrekte Einordnung.
- Vor der simulierten Änderung wird der Zustand als unbekannt vermerkt. Fehlt die Bestätigung, führt die nächste Zustellung einen Abgleich per externer ID aus. Auch ein leerer Suchtreffer beweist keinen fehlgeschlagenen Schreibzugriff. Unklare Fälle bleiben zur Prüfung offen.

### Gegenprobe mit Verneinungen

Ein korrektes Zitat kann das Gegenteil der Absicht ausdrücken. In „Bitte morgen zurückrufen“ und „Bitte nicht zurückrufen“ lässt sich derselbe Beleg finden. Eine zusätzliche Gegenprobe testet drei solche Satzpaare. Bei erkennbaren Verneinungen oder einem Widerruf geht der gesamte Vorgang vor der Modellauswertung in die manuelle Prüfung. Das betrifft auch harmlose Fälle wie „Die Tür schließt nicht“. Die Wortliste ist unvollständig. Aus einem Modellurteil lässt sich keine Erlaubnis zur Kontaktaufnahme ableiten.

## Grenzen

Die n8n-Datei speichert ihren Zustand nur innerhalb eines Testlaufs. Der [separate Adapter](adapter.mjs) demonstriert einen stabilen Schlüssel, REST und Speicherung über einen Neustart hinweg. Für Produktivbetrieb wären ein authentifizierter Eingang, ein belastbarer Mandantenbezug, geeigneter Datenschutz, ein Freigabeweg, definierte Fristen für hängende Vorgänge und ein CRM mit einer eindeutigen externen ID zu klären. Der Testadapter legt den fiktiven Text im Klartext ab. Keine echten Anfragen einspielen.

Mit OpenAI Codex entwickelt. Die Werkstatt und alle Anfragen sind erfunden.
