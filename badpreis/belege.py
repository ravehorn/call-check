"""Verify the printed numbers independently on the three named, local city PDFs."""
import csv
import hashlib
import pathlib
import sys
import re
from decimal import Decimal as D, ROUND_HALF_UP
import fitz

root = pathlib.Path(__file__).parent
folder = pathlib.Path(sys.argv[1]) if len(sys.argv) == 2 else pathlib.Path.cwd()
sources = {
    "oldlaw": (2, "38588cdc52f756b2c4aa838317d1c2b762c987e805c02be8f28a3c01149f8d74"),
    "rat": (1, "a17e635f5b6d103307823645bedce2feb96828cafa974becacae10aa5b7aae41"),
    "proposal": (0, "add208fa0c04450b372c4fa6c70175f9c3d2a13e3c0aa0c49404d2d3ceb48157"),
}

def load_pdf(key):
    page, digest = sources[key]
    raw = (folder / (key+".pdf")).read_bytes()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f"{key} hat sich geändert. Neue Fassung manuell prüfen.")
    with fitz.open(stream=raw, filetype="pdf") as doc:
        line = " ".join(doc[page].get_text().split())
        return line.rsplit("Langwasserbad ", 1)[1]

def num(x):
    return D(x.replace(",", ".").rstrip("%"))

def numbers(text, label, count):
    seq = text.split(label+" ", 1)[1].split()[:count]
    if len(seq) != count or not all(re.fullmatch(r"[0-9]+,[0-9]{1,2}%?", e) for e in seq):
        raise ValueError("Format prüfen "+label)
    return list(map(num, seq))

def read_csv(name):
    with (root/name).open(encoding="utf-8") as file:
        return list(csv.reader(file, delimiter=";"))[1:]

old, new, proposal = (load_pdf(key) for key in sources)
expected = {
    ("2026","Einzel"): numbers(old,"Erwachsene",4),
    ("2026","Gruppe 1"): numbers(old,"Gruppe 1",4),
    ("2026","Gruppe 2"): numbers(old,"Gruppe 2",4),
    ("2027","Einzel"): numbers(new,"Vollzahlende",3),
    ("2027","Begleitangebot"): numbers(new,"Gruppe",3),
}
prices = read_csv("tarife.csv")
for year, card, *values in prices:
    if year == "2027" and values[-1] == "-":
        values.pop()
    if expected.pop((year,card)) != list(map(num, values)):
        raise ValueError("Preisabweichung "+year+"/"+card)
if expected:
    raise ValueError("Nicht alle Preise vorhanden")

tally, flags = 0, []
rows = read_csv("vorlage.csv")
for i, (name, source) in enumerate([
    ("Vollzahlende","Vollzahlende"),("Ermäßigt","Ermäßigte Gebühr"),
    ("Kind","Kinder und Jugendliche"),("Kind mit Nürnberg-Pass","Kinder und Jugendliche mit Nürnberg-Pass"),
    ("Gruppe 1","Gruppe 1"),
]):
    values = numbers(proposal, source, 9)
    for j, period in enumerate(("2 Std.", "4 Std.", "Tag")):
        title, *cells = rows[i+5*j]
        before, after, rate = values[3*j:3*j+3]
        if title != name+" · "+period or list(map(num, cells)) != [before, after, rate]:
            raise ValueError("Werte in Übersicht prüfen "+title)
        calc = ((after/before-1)*100).quantize(D("0.1"),rounding=ROUND_HALF_UP)
        if calc != rate:
            flags.append((title, str(rate), str(calc)))
        tally += 1
if tally != len(rows) or len(flags) != 2:
    raise ValueError("Umfang der Vergleichstabelle prüfen")
print("18 Gebühren und 45 Zahlen der Übersicht stimmen mit den PDF-Dateien überein.")
for title, reported, calculated in flags:
    print(title, reported+"%", "→", calculated+"%")
