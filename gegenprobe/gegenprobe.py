"""Reproducible, offline receivables reconciliation. Synthetic data only."""
import argparse
import csv
import hashlib
import io
import json
import re
import sqlite3
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
from typing import NamedTuple
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
SQL = (ROOT / 'abgleich.sql').read_text(encoding='utf-8')
HEAD = {
    'kunden': ('AltID','Name','Ort'),
    'artikel': ('SKU','Bezeichnung','Einheit'),
    'posten': ('Firma','Jahr','Beleg','Rate','AltID','Faellig','Waehrung','Rest'),
}
CUTOFF = date(2026, 11, 30)
class Item(NamedTuple):
    extern: str
    partner: str
    faellig: str
    waehrung: str
    cent: int

def euro(n):
    return ('-' if n<0 else '') + '%d,%02d' % divmod(abs(n),100)

def cents(s):
    if not re.fullmatch(r'-?(0|[1-9][0-9]{0,10}),[0-9]{2}',s):
        raise ValueError('Kein eindeutiger Betrag')
    v = int(s.replace(',',''))
    if not v:
        raise ValueError('Kein Restbetrag')
    return v

def customer(i):
    return 'K%05d' % i

def approvals():
    # An explicit fictional review decision, never inferred from names.
    return {customer(i+11400): customer(i) for i in range(1,601)}

def examples():
    # 600 confirmed aliases and 60 further same-name pairs that must stay separate.
    for i in range(1,12001):
        x = i-11400 if i>11400 else (i-60 if 601<=i<=660 else i)
        yield 'kunden', (customer(i), 'Musterbetrieb %05d' % x, 'Ort %02d' % (x%37))
    for i in range(1,1801):
        yield 'artikel', ('A%04d' % i, 'Schachtel %04d' % i, 'Stk')
    for i in range(1,4801):
        customer_no = 1+((i-1)*7919 % 12000)
        if i==2:
            customer_no=11401
        for seq in range(1, 3 if i%8==0 else 2):
            amount=(i*673+seq*1013) % 81347+1
            if i%13==0: amount=-amount
            delta=(i*7%83)-42+(seq-1)*30
            if i<=2: amount,delta=11900,15
            yield 'posten', ('DE01','2026','R%05d' % i, str(seq),customer(customer_no),
                             (CUTOFF+timedelta(days=delta)).isoformat(),'EUR',euro(amount))

def files():
    data = {n:io.StringIO(newline='') for n in HEAD}
    writers = {n:csv.writer(f, delimiter=';', lineterminator='\r\n') for n,f in data.items()}
    for n,w in writers.items(): w.writerow(HEAD[n])
    for n,row in examples(): writers[n].writerow(row)
    return {n:f.getvalue().encode('utf-8') for n,f in data.items()}

def read(name, data):
    rows = csv.reader(io.StringIO(data.decode('utf-8-sig'),newline=''),delimiter=';',strict=True)
    if tuple(next(rows,[]))!=HEAD[name]: raise ValueError(name + ': Schema stimmt nicht')
    for num,row in enumerate(rows,2):
        if len(row)!=len(HEAD[name]) or not all(v and v.strip()==v for v in row):
            raise ValueError('%s, Zeile %d' % (name,num))
        yield row

def master(name,data,pattern):
    found={}
    for key,*fields in read(name,data):
        if not re.fullmatch(pattern,key) or key in found: raise ValueError('Stammschlüssel')
        found[key]=fields
    if not found: raise ValueError('Leerer Bestand')
    return found

def stage(raw,aliases):
    customers=master('kunden', raw['kunden'], r'K[0-9]{5}')
    products=master('artikel', raw['artikel'], r'A[0-9]{4}')
    if set(aliases) - customers.keys() or set(aliases.values()) - customers.keys() or set(aliases) & set(aliases.values()):
        raise ValueError('Fehlende, verkettete oder zyklische Zuordnung')
    mapping={k:'gp_'+aliases.get(k,k) for k in customers}
    unique={mapping[k]:fields for k,fields in customers.items() if k not in aliases}
    seen=set()
    items=[]
    for org,year,doc,seq,who,due,ccy,amt in read('posten',raw['posten']):
        if (org!='DE01' or year!='2026' or not re.fullmatch(r'R[0-9]{5}',doc)
            or not re.fullmatch(r'[1-9][0-9]?',seq) or ccy!='EUR' or who not in mapping
            or date.fromisoformat(due).isoformat()!=due):
            raise ValueError('Ungeklärter Posten')
        key='_'.join(('gp',org,year,doc,seq))
        if key in seen: raise ValueError('Belegschlüssel mehrfach')
        seen.add(key)
        items.append(Item(key,mapping[who],due,ccy,cents(amt)))
    if not items: raise ValueError('Keine offenen Posten')
    return unique,products,mapping,items

def total(rows):
    if len({r.waehrung for r in rows})!=1: raise ValueError('Währungen nicht zusammenfassen')
    return [len(rows),sum(max(0,r.cent) for r in rows),sum(max(0,-r.cent) for r in rows),sum(r.cent for r in rows)]

def by_customer(rows):
    out=Counter()
    for r in rows:
        key=(r.partner,r.waehrung)
        out[(key,'Anzahl')]+=1
        out[(key,'Soll' if r.cent>0 else 'Haben')]+=abs(r.cent)
    return out

def compare(source,target):
    db=sqlite3.connect(':memory:')
    try:
        for name,rows in [('soll',source),('ist',target)]:
            db.execute('CREATE TABLE '+name+' (extern TEXT NOT NULL, partner TEXT, faellig TEXT, waehrung TEXT, cent INTEGER)')
            db.executemany('INSERT INTO '+name+' VALUES (?,?,?,?,?)',rows)
        return db.execute(SQL).fetchall()
    finally: db.close()

def cases(rows):
    # Simulate a bad return export with equal-size customers and unchanged debit/credit totals.
    a,b,c,d=rows[:4]
    assert a[1:]==b[1:] and a.extern!=b.extern and c.partner!=d.partner
    yield 'doppelt',[a,a]+rows[2:]
    yield 'zuordnung',[a,b,c._replace(partner=d.partner),d._replace(partner=c.partner)]+rows[4:]
    yield 'frist',[a,b,c._replace(faellig=d.faellig),d._replace(faellig=c.faellig)]+rows[4:]
    yield 'cent',[a._replace(cent=a.cent-1),b._replace(cent=b.cent+1)]+rows[2:]
    yield 'sauber',list(reversed(rows))

def digest(data):
    return hashlib.sha256(data).hexdigest()

def overview(raw):
    customers,products,mapping,rows=stage(raw,approvals())
    result=dict(stichtag=CUTOFF.isoformat(),kunden_alt=len(mapping),kunden_ziel=len(customers),
                artikel=len(products),belege=len({i.extern.rsplit('_',1)[0] for i in rows}),
                gutschriftzeilen=sum(x.cent<0 for x in rows),soll=total(rows),
                quellen={n+'.csv':digest(b) for n,b in raw.items()},faelle={})
    by_id={r.extern:r for r in rows}
    for name,target in cases(rows):
        diff=compare(rows,target)
        ids={d[0] for d in diff}
        result['faelle'][name]=dict(ist=total(target),kunden_ok=by_customer(rows)==by_customer(target),
            fehler=[x[:4] for x in diff],soll=[by_id[k] for k in sorted(ids)],
            zeilen=[i for i in target if i.extern in ids])
    return result

def write_examples(out):
    data=files()
    result=overview(data)
    out.mkdir(exist_ok=True,parents=True)
    (out/'ergebnis.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    with ZipFile(out/'testdaten.zip','w') as archive:
        for name,b in data.items():
            entry=ZipInfo(name+'.csv',(2026,12,26,0,0,0))
            entry.external_attr=0o100644<<16
            archive.writestr(entry,b,compress_type=ZIP_DEFLATED)
    return result

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--ausgabe',type=Path,help='Nur synthetische CSV-Dateien und Abgleich schreiben')
    out=cli.parse_args().ausgabe
    result=write_examples(out) if out else overview(files())
    print('Kunden %d → %d, Artikel %d, Belege %d' % tuple(result[k] for k in ['kunden_alt','kunden_ziel','artikel','belege']))
    print('Zeilen, Soll, Haben, Saldo (Cent)',result['soll'])
    for n,r in result['faelle'].items():
        print(n,len(r['fehler']),[f[3] for f in r['fehler']])
