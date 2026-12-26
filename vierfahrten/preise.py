"""Read the 18 regular AB fare amounts from the two locally stored VBB tariff brochures."""
import json
import sys
import re
from pathlib import Path
from hashlib import sha256
import fitz

root = Path(__file__).parent
files = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
docs = [
    (2026, 145, 'd422c16668b095fdf27b583aa57eaeb68f89221842437ec20e185e23602fdde9',
     'https://www.vbb.de/fileadmin/user_upload/VBB/Dokumente/Tickets-Abonnements/vbb-tarifbroschuere.pdf'),
    (2027, 159, '730a8f4a768ed30c8df6ec6b56365c69b423879d55de01d3171a9cada31d0e3a',
     'https://www.vbb.de/fileadmin/user_upload/VBB/Dokumente/Tickets-Abonnements/vbb-tarifbroschuere_01.01.2027.pdf'),
]
areas = {'BE': 'B1', 'P': 'P1', 'BCF': 'S/V/C1'}


def value(text, code):
    # All discounted codes have an E suffix and must not match.
    hits = re.findall(r'(?<!\S)AB '+re.escape(code)+r' (\d+),(\d{2})(?=\s|$)', text)
    if len(hits) != 1:
        raise ValueError(f'Expected exactly one AB regular fare for {code}, got {hits}')
    euros, cents = hits[0]
    return int(euros)*100 + int(cents)


def extract(year, first, digest, url):
    raw = (files / f'vbb{year%100:02d}.pdf').read_bytes()
    if sha256(raw).hexdigest() != digest:
        raise ValueError(f'Unexpected file for {year}. Review the edition, conditions, pages and identifiers before updating.')
    with fitz.open(stream=raw, filetype='pdf') as pdf:
        singles, days = [' '.join(pdf[i].get_text().split()) for i in [first-1, first]]
    if f'Januar {year}' not in singles or 'Tabelle 2.1' not in singles or 'Tabelle 2.2' not in days:
        raise ValueError('Wrong edition or table')
    fares = {
        group: {
            'code': code,
            'single': value(singles, code),
            'four': value(singles, code+'M'),
            'day': value(days, code+'T')
        }
        for group, code in areas.items()
    }
    return {'url':url,'page':first,'sha256':digest,'fares':fares}


records = {d[0]:extract(*d) for d in docs}
output = json.dumps(records, indent=2, ensure_ascii=False)+'\n'
target = root / 'preise.json'
if '--write' in sys.argv[2:]:
    target.write_text(output,encoding='utf-8')
elif target.read_text(encoding='utf-8') != output:
    raise ValueError('The 18 source prices or provenance differ from preise.json')
print('18 AB fares from two fixed VBB editions match preise.json.')
