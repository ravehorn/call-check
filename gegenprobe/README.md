# Gegenprobe

[Interaktiver Abgleich](https://ravehorn.github.io/call-check/gegenprobe/) · [Eine Seite als PDF](Gegenprobe.pdf) · [Drei synthetische CSV-Dateien](testdaten.zip) · [SQL](abgleich.sql)

Eine fehlende Forderung und ein Duplikat über jeweils 119 € können selbst beim Vergleich nach Kunde unbemerkt bleiben. Der Test erzeugt diesen Fall mit R00001 und R00002. Durch eine freigegebene Kundenzuordnung gehören die beiden Belege zum selben Partner. Die Posten sind am selben Tag fällig.

| Kontrolle | Unverändert | Kopie mit Duplikat |
|---|---:|---:|
| Zeilen | 5.400 | 5.400 |
| Soll | 2.017.037,42 € | 2.017.037,42 € |
| Haben | 169.903,02 € | 169.903,02 € |
| Saldo | 1.847.134,40 € | 1.847.134,40 € |
| Verschiedene Schlüssel | 5.400 | 5.399 |
| Fehlende bzw. mehrfache Schlüssel | 0 | 2 |

Die synthetische Quelle hat einen Mandanten, ein Forderungskonto, eine Währung (EUR) und einen festen Stichtag. Von 12.000 Kundensätzen sind 600 Zweitnummern nach ausdrücklicher Zuordnung zusammengeführt. Weitere 60 Paare mit gleichem Namen und Ort bleiben getrennt. 1.800 Artikel. 4.800 Belege, davon 600 mit zwei Raten. Die 5.400 Posten enthalten 415 negative Restbeträge.

## Lokal nachrechnen

In diesem Unterverzeichnis, Python ab 3.9 und optional Node.js 22, ohne zusätzliche Pakete.

```sh
python3 -B gegenprobe.py
python3 -B -m unittest -v
node --test vergleich.test.cjs
```

[gegenprobe.py](gegenprobe.py) erzeugt und liest drei CSV-Dateien im Speicher. Mit `--ausgabe PFAD` schreibt es deren ZIP und [ergebnis.json](ergebnis.json) mit SHA-256 der drei Dateien und den betroffenen Zeilen. Die zugelassenen Aliaspaare sind Teil des Testaufbaus in `approvals()`. Die Dateiprüfsummen sichern die Reproduktion. Ob der Export den tatsächlichen Bestand umfasst, kann nur der zusätzliche Abgleich mit dem Original zeigen.

[vergleich.js](vergleich.js) erzeugt die Posten unabhängig in JavaScript. Der Browser vergleicht alle Schlüssel, ganzzahlige Centbeträge, Partner und Fristen. Die Oberfläche funktioniert als lokale Datei und über HTTPS. Sie enthält keinen Upload oder Zugriff auf ein ERP-System. Die Tests vergleichen alle fünf Fälle mit SQLite und dem aufgezeichneten PostgreSQL-Lauf. Die CSV-Ausgabe enthält alle Abweichungen und genau eine Gesamtzeile.

## Odoo-Prüfung

Zwei vollständige Läufe mit [Odoo 18.0 vom 15.12.2026](https://hub.docker.com/_/odoo/) und PostgreSQL 16.16 auf Linux/arm64 ergaben dasselbe [Protokoll](odoo18.json). [odoo_probe.py](odoo_probe.py) legt die synthetischen Stammdaten in einem leeren Testmandanten an, verknüpft [externe IDs](https://www.odoo.com/documentation/18.0/applications/essentials/export_import_data.html) und prüft die gespeicherten Werte. 36 ausgeglichene Sammelbuchungen enthalten 5.400 offene Forderungszeilen und 36 Gegenzeilen. Umsatz und Umsatzsteuer werden dabei nicht neu erzeugt. Das Beispiel prüft Restwerte ohne Belegnachbau und ersetzt keine fachliche Entscheidung zur Eröffnungsbilanz.

Die Rückleseprobe geht von **allen** Forderungszeilen des Mandanten aus. Damit kann sie auch zusätzliche und unzugeordnete Posten erkennen. Die [Odoo-Felder](https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move_line.py) für Rest in Firmen- und Belegwährung müssen in PostgreSQL zunächst exakte Centbeträge ergeben. Der anschließende Vergleich verwendet ganze Zahlen. Jeder Schlüssel wird je Seite vor dem Join gezählt. Bei nicht eindeutigen Zeilen wird kein beliebiger Einzelbetrag verwendet. Die SQL-Abfrage gibt je Schlüssel den ersten Widerspruch aus. Weitere Abweichungen können nach Behebung sichtbar werden.

Wir verändern anschließend Kopien des ausgelesenen Bestands. Vier Fehlertypen betreffen je zwei Schlüssel. Kunden, Fälligkeiten, Centbeträge oder die Schlüssel selbst sind verändert. Alle vier Fälle lassen den Gesamtsaldo unverändert. Nur der Kontrolllauf mit umgekehrter Zeilenreihenfolge bleibt fehlerfrei. Am Ende wird die gesamte Testtransaktion zurückgerollt. Eine unabhängige Abfrage nach jedem Lauf fand null Buchungen und null neue Stammdaten im Testbestand.

### Umgebung zum Nachstellen

Nur für eine **neue isolierte Wegwerfinstanz**. Der Test braucht weder Unternehmensdaten noch produktive Systeme. Er verwendet den generischen Kontenplan, ohne Demodaten, mit deaktivierten Hintergrundaufgaben und HTTP-Diensten. Die lokale Testdatenbank besitzt keine externe Netzwerkschnittstelle. Das Python-Skript erwartet den leeren Testbestand und zusätzlich eine bewusst gesetzte Kennzeichnung. Assertions aktiviert lassen. Kein Importwerkzeug für Kundendateien.

1. PostgreSQL 16 in einer eigenen Netzwerkumgebung ohne externe Verbindung starten. Eine leere UTF-8-Datenbank `abgleich18` für einen separaten Benutzer mit CREATEDB und ohne Superuser-Rechte anlegen. Einzelne virtuelle Maschinen eignen sich ebenfalls.
2. Odoo 18 im selben isolierten Netz auf die Testdatenbank richten. Mit `-i account,product --without-demo=all --no-http --stop-after-init` installieren. Kontenplan `generic_coa` und das Journal `MISC` prüfen.
3. Nur in dieser Testdatenbank `CREATE TABLE gp_erlaubnis(test_kopie boolean NOT NULL)` und `INSERT INTO gp_erlaubnis VALUES (TRUE)` ausführen.
4. Dieses Verzeichnis schreibgeschützt als `/mnt/gp` bereitstellen. Unter `odoo shell` mit `--no-http --workers=0 --max-cron-threads=0` den folgenden Code ausführen. Für einen kleineren ersten Test `klein=True` ergänzen.
5. Die Ausgabe nach `GP:` mit [odoo18.json](odoo18.json) vergleichen. Nach Ende der Testtransaktion die Zahl der Buchungen und die Zuordnungen in `ir_model_data` für das Modul `gegenprobe` separat prüfen. Die Wegwerfinstanz danach entfernen.

```python
import sys
sys.path.insert(0, '/mnt/gp')
from odoo_probe import test_database
result = test_database(env)
```

Die beiden getesteten offiziellen Docker-Images sind `postgres@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93` und `odoo@sha256:e8a19805ceb349f5b0755516a49adb367b95e40be1f479dd49a5c431c632a2aa`. Die Reproduktion verwendet interne Odoo-18-Methoden. Ein Versionswechsel erfordert erneute Prüfung.

**Geltungsbereich.** Kein Wechselkurs, keine offenen Zahlungen nach dem Stichtag, keine Steuerschlüssel oder Mehrmandantenfälle. Produktionsfreigaben, Datenschutzentscheidungen, Saldenbestätigungen und Rücksetzverfahren bleiben beim jeweiligen Fachteam. Die [einseitige Beschreibung](Gegenprobe.pdf) beschreibt auch diese weitergehenden Prüfschritte.

Arbeitsprobe für @ravehorn, mit OpenAI Codex entwickelt und geprüft. Eigene synthetische Daten. Schriftarten [DM Sans](fonts/OFL.txt) und [Fraunces](fonts/OFL-Fraunces.txt) unter SIL Open Font License.
