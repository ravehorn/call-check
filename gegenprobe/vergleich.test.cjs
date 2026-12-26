const test=require("node:test");
const assert=require('node:assert/strict');
const Probe=require('./vergleich.js');
const expected=require('./ergebnis.json');
const odoo=require('./odoo18.json');
const original=Probe.source();
test('Odoo totals and master data',()=>{
  assert.equal(odoo.kunden,expected.kunden_ziel);
  assert.equal(odoo.artikel,expected.artikel);
  assert.equal(odoo.belege,expected.belege);
  assert.deepEqual(odoo.summen,expected.soll);
  assert.equal(odoo.journalzeilen,odoo.posten+odoo.sammelbuchungen);
  assert.equal(odoo.abweichungen,0);
  assert.equal(odoo.journal_differenz_cent,0);
});
for(const [mode,ex] of Object.entries(expected.faelle)){
  test(mode+' against SQLite and PostgreSQL',()=>{
    const r=Probe.compare(original,Probe.change(original,mode));
    assert.deepEqual(r.left,expected.soll);
    assert.deepEqual(r.right,ex.ist);
    assert.deepEqual(r.diff.map(x=>[x.k,x.before.length,x.after.length,x.code]),ex.fehler);
    assert.deepEqual(r.diff.map(x=>x.code),odoo.rueckexport_tests[mode]);
    assert.deepEqual(r.diff.flatMap(x=>x.before),ex.soll);
    assert.deepEqual(r.diff.flatMap(x=>x.after),ex.zeilen);
    assert.equal(r.match,ex.kunden_ok);
    assert.equal(r.distinct,mode==='doppelt'?5399:5400);
  });
}
test('missing, extra, repeated keys',()=>{
 const [a,b]=original;
 const r=Probe.compare([a,a],[b]);
 assert.deepEqual(r.diff.map(x=>x.code),['quelle_mehrfach','zusatz']);
 assert.deepEqual(Probe.compare([a],[]).diff.map(x=>x.code),['fehlt']);
 assert.deepEqual(Probe.source(),original);
});
test('unknown mode, unexpected currency and noninteger cent rejected',()=>{
 assert.throws(()=>Probe.change(original,'not-a-mode'));
 for(const bad of [['x','k','d','USD',12],['x','k','d','EUR',1.5]])assert.throws(()=>Probe.compare([], [bad]));
});
