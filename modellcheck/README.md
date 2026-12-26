# Modellcheck

[Sechs Produktkarten ausprobieren](https://ravehorn.github.io/call-check/modellcheck/) · [n8n-Export](modellcheck.json) · [Testfälle](modell.test.mjs)

Die Überschrift nennt eine Feinwaage mit der Nummer **KW315SV**. Im Testtext steht **KW315SV36**. Das kann dieselbe Waage sein. Ob der Zusatz zur Artikelnummer gehört, muss eine Person anhand einer Quelle entscheiden.

Mit **Beleg simulieren** bekommt K07 einen fiktiven Nachweis. Die Zahl der offenen Fälle sinkt von vier auf drei. **CSV speichern** exportiert alle sechs Zeilen mit den ursprünglichen Angaben. **Beleg entfernen** öffnet die Frage erneut. Beim Neuladen beginnt die Demo von vorn.

## Was die Prüfung leisten kann

| Karte | Beobachtung | Aktion |
|---|---|---|
| K07 | Längere Bezeichnung im Text | Herstellerangabe prüfen |
| K12 | Zielmodell weicht ab | Zuordnung im Export prüfen |
| K03 | Nur Formatunterschiede | Ausweisen und Originalwerte erhalten |
| K14 | Kein Modell für den Händlerlink | Quelldaten prüfen |
| K09 | Drei identische Werte | Kein Hinweis |
| K21 | Unterschiedliche Varianten | Zuordnung offenlassen |

Die sechs fiktiven Datensätze enthalten je eine eindeutige ID, den Produktnamen und drei bereits getrennt vorliegende Modellcodes. Das Feld für das Linkziel beruht auf einer mitgelieferten Produktzuordnung. Die Arbeitsprobe liest keine Webseiten, ruft keine Händlerlinks auf und bewertet keine Produkte.

Die Regel akzeptiert für dieses Beispiel alphanumerische Modellcodes mit optionalen Bindestrichen oder Leerzeichen. Sie erhält führende Nullen. Abweichungen nur bei Großschreibung, Bindestrichen und Leerzeichen werden gesondert angezeigt. Vor einem Einsatz muss die Redaktion entscheiden, ob diese Regel zur Produktfamilie passt. Auch exakt gleiche Codes garantieren keine Produktidentität. Ein Beleg gilt nur für die unveränderte Zeile. Keine automatische Korrektur.

## Nachvollziehen

Node.js 22 oder 24 genügt für die Demo. Der Build benötigt keine npm-Pakete.

```sh
node build.mjs
node --test modell.test.mjs
```

In einer lokalen n8n-Testumgebung lässt sich [modellcheck.json](modellcheck.json) über den manuellen Start ausführen. Die Datei enthält ausschließlich den Start und drei Code-Schritte. Der Test verwendet dieselben Funktionen wie die Browseransicht und erwartet sechs Ergebnisse mit vier offenen Fällen. Es gibt keine fremden Daten, Zugangsdaten, Zeitpläne oder Schreibzugriffe.

Den gespeicherten Rohoutput einer lokalen n8n-Ausführung mit `node pruefen.mjs /pfad/zur/ausgabe.json` vergleichen. Laufzeitprotokolle lokal aufbewahren. Die Demo wurde mit n8n 2.50.20 ausgeführt. Alle sechs Zeilen einschließlich der Begründungen stimmten mit der Referenz überein.

Mit OpenAI Codex entwickelt. Die Daten und der Beispielbeleg sind erfunden.
