# Taktprobe · Vier Fahrten. Ein Tag?

[Interaktive Rechnung](https://ravehorn.github.io/call-check/vierfahrten/) · [Mit der späteren Fahrt](https://ravehorn.github.io/call-check/vierfahrten/#de/BE/2-3-4-6) · [English](https://ravehorn.github.io/call-check/vierfahrten/#en/P/2-3-4-6)

Eine Person fährt am Montag um 16 und 20 Uhr, am Dienstag um 8 Uhr und noch einmal am Dienstag um 12 oder 16 Uhr. Alle vier Fahrten dauern je 30 Minuten. Im ersten Fall liegen zwischen der ersten Abfahrt und der letzten Ankunft 20 Stunden und 30 Minuten. Im zweiten Fall sind es 24 Stunden und 30 Minuten.

| Eigene Fahrten je AB-Gebiet · Januar 2027 | Letzte Fahrt um 12 Uhr | Letzte Fahrt um 16 Uhr |
|---|---:|---:|
| Berlin | 11,50 € mit einer 24-Stunden-Karte | 13,20 € mit der 4-Fahrten-Karte |
| Potsdam | 6,60 € mit einer 24-Stunden-Karte | 9,70 € mit 24-Stunden-Karte und Einzelfahrt |
| Brandenburg an der Havel, Cottbus oder Frankfurt (Oder) | 5,90 € mit einer 24-Stunden-Karte | 8,60 € mit 24-Stunden-Karte und Einzelfahrt |

In Berlin sind am zweiten Termin die vier Fahrten als Paket 2,30 € günstiger als eine 24-Stunden-Karte plus Einzelfahrt. In Potsdam gewinnt die Kombination mit 30 Cent Vorsprung. Ausprobieren mit den Beispielknöpfen oder durch Umsetzen der Fahrt im Raster. Jede Stadt wird getrennt gerechnet.

## Grenzen

Tarifstand zum 1. Januar des jeweiligen Jahres, geprüft am 26. Dezember 2026. Nur voller Preis für einen Erwachsenen, ausschließlich getrennte, einzeln fahrkartenpflichtige Fahrten im selben AB-Gebiet. Kein Vergleich mit Abos, Mitnahmeregeln, Vorkäufen, Übergangsregelungen für alte Fahrscheine, Sonderprodukten oder Kurzstrecken. Modellwoche ohne Zeitumstellung. Keine Verbindungsauskunft oder verbindliche Kaufempfehlung.

## Quellen

- [VBB-Tarif 2026, Tabellen 2.1 und 2.2, S. 145–146](https://www.vbb.de/fileadmin/user_upload/VBB/Dokumente/Tickets-Abonnements/vbb-tarifbroschuere.pdf#page=145) und [datierte Übersicht 2026](https://unternehmen.vbb.de/fileadmin/user_upload/VBB/Dokumente/Presse/25-fahrpreise-tarifanpassung-2026-Kommunikation.pdf#page=1). Der erste Link kann künftig auf eine andere Fassung zeigen.
- [VBB-Tarif 2027, Tabellen 2.1 und 2.2, S. 159–160](https://www.vbb.de/fileadmin/user_upload/VBB/Dokumente/Tickets-Abonnements/vbb-tarifbroschuere_01.01.2027.pdf#page=159) und [VBB zur Tarifänderung](https://unternehmen.vbb.de/presse/neue-fahrpreise-im-vbb-zum-1-januar-2027-1/).
- In beiden Tarifheften S. 54–57 zu Einzelfahrausweisen, Mehrfahrtenkarten und [24-Stunden-Karten](https://www.vbb.de/tickets/tagestickets/24-stunden-karte/). Die Zeitfelder liegen mindestens vier Stunden auseinander.

## Rechenweg

Alle Geldbeträge sind ganze Cent. Das Modell vergleicht eine vollständig aufgebrauchte 4-Fahrten-Karte mit den möglichen Folgen von Einzel- und 24-Stunden-Karten. An der ersten ungedeckten Fahrt startet entweder ein Einzelticket oder eine 24-Stunden-Karte. Letztere umfasst jede weitere Fahrt, die vollständig in das Zeitfenster passt. Ein späterer Start könnte die erste Fahrt nicht abdecken. Ein früherer würde die Gültigkeit am Ende verkürzen.

Die Gegenprobe in [plan.test.mjs](plan.test.mjs) testet jede Teilmenge möglicher Aktivierungen einschließlich Überlappungen und bezahlt alle unversorgten Fahrten einzeln. Für 20.475 Zeitpläne aus 28 Feldern, drei Preisgruppen und zwei Tarifstände stimmen alle 122.850 Mindestpreise überein. Das ist eine mathematische Kontrolle. Daraus lässt sich keine Verteilung realer Fahrten ableiten.

## Lokal prüfen

Die [HTML-Datei](index.html) läuft nach dem Speichern offline. Sie benötigt JavaScript. Der öffentliche Link enthält die Sprache, den Gebietscode und vier Feldnummern im Fragment. Die CSV nutzt Semikola, Minuten ab Montag 0 Uhr und Cent. Dabei steht B1 für Berlin, P1 für Potsdam und S/V/C1 für die drei anderen Städte.

```sh
node --test plan.test.mjs
node build.mjs
```

Der Build mit Node.js 22 benötigt keine Pakete. Optional die beiden oben verlinkten VBB-Tarifhefte als `vbb26.pdf` und `vbb27.pdf` im selben lokalen Verzeichnis speichern. Mit Python und PyMuPDF 1.26.5 vergleicht `python3 preise.py PFAD_ZUM_VERZEICHNIS` die Prüfsummen, Tarifausgaben, Tabellen und 18 Preise mit [preise.json](preise.json). Eine geänderte Ausgabe erfordert eine neue inhaltliche Prüfung. Die Tarifhefte sind nicht Teil dieses Projekts.

Unabhängige Arbeitsprobe. Recherche, Texte, Gestaltung, Code und Tests mit OpenAI Codex erstellt. [DM Sans, SIL Open Font License 1.1](fonts/OFL.txt).
