from collections import Counter
import csv
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

import gegenprobe as gp

class TestProbe(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw=gp.files()
        cls.guide=gp.approvals()
        cls.people,cls.skus,cls.mapping,cls.source=gp.stage(cls.raw,cls.guide)

    def test_shape(self):
        self.assertEqual(list(map(len,[self.mapping,self.people,self.skus,self.source])),[12000,11400,1800,5400])
        self.assertEqual(len(set(x.extern.rsplit('_',1)[0] for x in self.source)),4800)
        self.assertEqual(sum(r.cent<0 for r in self.source),415)
        self.assertEqual(len(set(self.people)),len(set(self.mapping.values())))
        self.assertEqual(gp.total(self.source),[5400,201703742,16990302,184713440])
        self.assertTrue(all(x.partner in self.people for x in self.source))

    def test_same_names_stay_distinct(self):
        m=self.mapping
        self.assertEqual(m['K00051'],m['K11451'])
        self.assertEqual(self.people[m['K00551']],self.people[m['K00611']])
        self.assertNotEqual(m['K00551'],m['K00611'])

    def test_punctuation_and_precision(self):
        self.assertEqual(gp.cents('70,71'),7071)
        for bad in ['0,00','-0,00','3,1','1,000','4','1.200,50','--1,10','1.19','00,01','+23,66','2,30 ']:
            with self.assertRaises(ValueError,msg=bad): gp.cents(bad)
        for val in [-1,1,7,10,-10,-7058,7071,7100,1000000000]:
            self.assertEqual(gp.cents(gp.euro(val)),val)

    def test_bad_inputs(self):
        for a,b in [('K00001','K99999'),('EUR','USD'),('DE01','DE02'),('2026-12-15','2026-13-15'),('Rest','Brutto'),('119,00','')]:
            data=dict(self.raw)
            data['posten']=data['posten'].replace(a.encode(),b.encode(),1)
            with self.assertRaises(ValueError,msg=a):
                gp.stage(data,self.guide)
        for key in ['kunden','artikel','posten']:
            data=dict(self.raw)
            data[key]+=data[key].splitlines(keepends=True)[1]
            with self.assertRaises(ValueError,msg=key):
                gp.stage(data,self.guide)

    def test_no_alias_chain(self):
        for malformed in [{'K00001':'K00001'},{'K00001':'K12500'},{'K00001':'K00002','K00002':'K00003'}]:
            with self.assertRaises(ValueError):
                gp.stage(self.raw,malformed)

    def test_order_and_empty(self):
        self.assertEqual(gp.compare(self.source,reversed(self.source)),[])
        self.assertEqual(len(gp.compare(self.source,[])),5400)
        self.assertEqual({r[3] for r in gp.compare([],self.source)}, {'zusatz'})
        for side in ['soll','ist']:
            with self.assertRaises(gp.sqlite3.IntegrityError):
                gp.compare([gp.Item(None,'a','d','USD',10)] if side=='soll' else [],
                           [gp.Item(None,'a','d','USD',10)] if side=='ist' else [])

    def test_duplicate_join(self):
        rows=self.source[:1]*4
        self.assertEqual(gp.compare(rows,rows[:2]),[(rows[0].extern,4,2,'quelle_mehrfach',None,None)])

    def test_independent_comparison(self):
        flags={'doppelt':['ziel_mehrfach','fehlt'],'frist':['frist']*2,'zuordnung':['kunde']*2,
               'cent':['rest']*2,'sauber':[]}
        for key,target in gp.cases(self.source):
            self.assertEqual(gp.total(self.source),gp.total(target))
            self.assertEqual(gp.by_customer(self.source)==gp.by_customer(target),key!='zuordnung')
            result=gp.compare(self.source,target)
            self.assertEqual([a[3] for a in result],flags[key])
            left,right=Counter(self.source),Counter(target)
            self.assertEqual({a[0] for a in result},{x.extern for x in set(left)|set(right) if left[x]!=right[x]})
            if key=='doppelt':
                self.assertEqual(len({t.extern for t in target}),5399)

    def test_same_key_disagreements(self):
        o=self.source[0]
        changes={'cent':(1,'rest'),'partner':('gp_Fehler','kunde'),'waehrung':('USD','waehrung'),'faellig':('2026-12-17','frist')}
        for field,(v,expected) in changes.items():
            for new in [v,None]:
                case=o._replace(**{field:new})
                self.assertEqual(gp.compare([o],[case])[0][3],expected)
        with self.assertRaises(ValueError):
            gp.total([o,o._replace(waehrung='USD')])

    def test_extra_and_missing(self):
        o=self.source[0]
        self.assertEqual([r[3] for r in gp.compare([o],[o._replace(extern='zz_extra')])],['fehlt','zusatz'])

    def test_public_fixtures(self):
        with tempfile.TemporaryDirectory() as d:
            gp.write_examples(Path(d))
            self.assertEqual((gp.ROOT/'ergebnis.json').read_text(encoding='utf-8'),(Path(d)/'ergebnis.json').read_text(encoding='utf-8'))
            for root in (gp.ROOT, Path(d)):
                with ZipFile(root/'testdaten.zip') as archive:
                    self.assertIsNone(archive.testzip())
                    self.assertEqual(archive.namelist(),['kunden.csv','artikel.csv','posten.csv'])
                    for n,raw in self.raw.items():
                        self.assertEqual(archive.read(n+'.csv'),raw)

    def test_cent_value_independent(self):
        from decimal import Decimal
        from io import StringIO
        raw=StringIO(self.raw['posten'].decode('utf-8'),newline='')
        rows=list(csv.DictReader(raw,delimiter=';'))
        direct=sum(Decimal(r['Rest'].replace(',','.')) for r in rows)
        self.assertEqual(direct*100,gp.total(self.source)[3])
        self.assertEqual(len(set((r['Firma'],r['Jahr'],r['Beleg'],r['Rate']) for r in rows)),5400)

if __name__=='__main__': unittest.main()
