# Beckenrand

[Zum Badvergleich](https://ravehorn.github.io/call-check/badpreis/) · [Prozentcheck ausprobieren](https://ravehorn.github.io/call-check/badpreis/#redaktion) · [Quellennachweis](quellen.json)

Eine unabhängige Arbeitsprobe, mit OpenAI Codex entwickelt. Stand 26. Dezember 2026. Keine offizielle Tarifauskunft. Die Datei [index.html](index.html) funktioniert auch nach dem Speichern offline. Die Berechnung braucht weder einen Server noch ein Nutzerkonto. Nur ausdrücklich gewählte Quellenlinks führen aus der Anwendung heraus.

## Die ersten 30 Minuten nach einer Zeitkarte

Zwei voll zahlende Erwachsene und zwei Kinder (8 und 12 Jahre) gehen für zwei Stunden ins Langwasserbad oder ins Südstadtbad, ohne Sauna. Wenn beim Ausgang die erste angefangene halbe Stunde abgerechnet wird, ergibt sich dieser Vergleich.

| Betrag | 2026 | Ab Januar 2027 |
|---|---:|---:|
| Karte bis zwei Stunden | 12,40 € | 14,50 € |
| Erste berechnete Überschreitung | 2,50 € | 6,00 € |
| Gesamt | 14,90 € | 20,50 € |

2026 gilt Gruppe 2. Ab 2027 rechnen wir ein Begleitangebot und einen regulären Eintritt zusammen. Für zwei Stunden ergibt das 8,50 € + 6,00 €. Bei Überschreitung greift die Vier-Stunden-Stufe mit 12,00 € + 8,50 €. Die **5,60 €** sind der Unterschied zum Vorjahr für den gesamten Besuch mit Nachzahlung. Davon entfallen 2,10 € auf die ursprüngliche Karte und 3,50 € auf den veränderten Aufpreis. Eine mögliche Kulanzzeit und die Abwicklung der Kartenkombination an der Kasse müssen vor redaktioneller Übernahme bestätigt werden.

Im Vergleich ändern wir nur den Haushalt und die Karte. Eine zusätzliche Zeitstufe wird erst berechnet, wenn die Nachzahlung ausgewählt ist. Das Modell erfasst keine Aufenthalte mit mehreren zusätzlichen Zeitstufen. Es optimiert weder Ermäßigungen noch Mehrfachkarten. Beide Kinder im Beispiel sind in beiden Jahren im Kindertarif.

## Für die Redaktion

1. Im Bereich **Redaktion** die 15 Zahlenreihen der [kommunalen Übersicht](https://online-service2.nuernberg.de/buergerinfo/getfile.asp?id=946240&type=do#page=1) prüfen. Für den ermäßigten Zweistundentarif ergibt 3,80 € auf 4,00 € gerundet 5,3 %. Für Gruppe 1 ergeben 8,10 € auf 8,50 € gerundet 4,9 %. Die Übersicht weist 5,0 % und 5,1 % aus. Die Ursache ist unbekannt. Die Gebührenbeträge stammen aus den jeweiligen Satzungen.
2. Andere Werte im Format der [Beispieldaten](vorlage.csv) einfügen. Pro Zeile eine eindeutige Bezeichnung, zwei Beträge mit Dezimalkomma und zwei Nachkommastellen sowie die Prozentangabe mit einer Nachkommastelle. Maximal 150 Zeilen. Beträge von 0 bis 9.999.999,99 € ohne Tausendertrennzeichen. Startwert größer null. Einfache Semikolon-Dateien, keine Zellformeln, wörtlichen Semikolons oder Anführungszeichen. Die Berechnung verwendet ganze Cent, rundet einmal auf eine Zehntelprozentstelle und zeigt Abweichungen. Bei ungültigen Werten wird das alte Ergebnis gelöscht.
3. Über **Drucken / PDF** eine Ansicht ausgeben. Die eingetragenen Prüfdaten verändern weder den Badvergleich noch dessen Export. Sie werden bei einem Neuladen durch die Beispieldaten ersetzt.
4. Für den gewählten Beispielhaushalt die Tabellenvorschau prüfen. Das HTML enthält fünf Varianten, Fußnoten und Quellen. In einem lokalen WordPress-Entwurf in den Block [Individuelles HTML](https://wordpress.org/documentation/article/custom-html/) einfügen und im verwendeten Theme prüfen. Keine Skripte oder fremden Einbettungen im HTML-Ausschnitt. Keine automatische Veröffentlichung.

## Zahlen und Umsetzung prüfen

Node 22 und eine aktuelle Chromium-Version reichen zum Nachbauen und Ausführen der Rechentests. Die Schriften liegen lokal bei. Ein erneuter Build überschreibt nur die abgeleitete HTML-Datei.

```sh
node build.mjs
node --test rechnen.test.mjs
```

Für den unabhängigen PDF-Abgleich die Originale in ein gesondertes Verzeichnis speichern. Die Dateinamen sind fest. Bei abweichendem Dateiinhalt stoppt die Prüfung und fordert eine erneute Sichtung.

- [oldlaw.pdf](https://www.nuernberg.de/imperia/md/zentral/dokumente/amtsblatt/2025/2025_23_amtsblatt.pdf#page=3) · Amtsblatt 23/2025, Seite 377. Für die damalige Nachzahlung auch [§ 3 Abs. 3 und § 9 der Gebührensatzung](https://nuernbergbad.nuernberg.de/fileadmin/user_upload/Downloads/Satzungen/Satzung_%C3%BCber_die_Geb%C3%BChhren_der_Nutzung.pdf?v=1765278530#page=2) beachten.
- [rat.pdf](https://www.nuernberg.de/imperia/md/zentral/dokumente/amtsblatt/2026_25_amtsblatt.pdf#page=1) · Amtsblatt 25/2026, Seiten 414, 415 und 418. [Betreiberübersicht 2027](https://nuernbergbad.nuernberg.de/service/eintrittspreise/).
- [proposal.pdf](https://online-service2.nuernberg.de/buergerinfo/getfile.asp?id=946240&type=do#page=1) · öffentliches Schwimmen, Seite 1. Fünf Zeilen über drei Tarifstufen, ohne Mehrfachkarten, Feierabend- oder Saunatarife.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install PyMuPDF==1.26.5
.venv/bin/python belege.py /Pfad/zum/Verzeichnis
```

Die Referenzprüfung gleicht 18 Gebühren und alle 45 Zahlen der 15 Vergleichszeilen ab. Sie berechnet die Prozentsätze mit Dezimalarithmetik. Das Webwerkzeug läuft unabhängig von Python.

### Lokaler WordPress-Test

Der Test erzeugt und entfernt drei temporäre Entwürfe in einem separaten Wegwerf-System. Er prüft die gespeicherten Tabellen nach Filterung und anschließender Ausgabe auf Beträge, Spalten- und Zeilenüberschriften, Datenzellen, Begleittext und Links. Keine Verbindung zu einer bestehenden Website. Testlauf mit WordPress 7.2, PHP 8.3.37 und [Playground CLI](https://developer.wordpress.org/playground/developers/local-development/wp-playground-cli/).

```sh
node wordpress-test.mjs > format.json
npx @wp-playground/cli@3.1.72 run-blueprint --blueprint=format.json --wp=7.2 --php=8.3
```

Der lokale Test bestätigt die Speicherung in WordPress Core. Schriftarten, Zeilenumbrüche und Filter auf einer konkreten Zielseite hängen vom Theme und den Plugins ab.

### Schriften und Grafik

DM Sans und Fraunces werden über Fontsource in unveränderten WOFF2-Dateien genutzt, jeweils unter SIL Open Font License 1.1. [DM Sans](fonts/dm-sans-OFL.txt) · [Fraunces](fonts/fraunces-OFL.txt). Beide Hinweise sind auch in der HTML-Datei enthalten. Die Schwimmergrafik ist ein eigenes SVG. Es wurden weder Stadtwappen noch fremde Markenbilder übernommen.
