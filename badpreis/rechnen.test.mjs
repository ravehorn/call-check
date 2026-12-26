import './rechnen.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
const read=n=>file(new URL(n,import.meta.url),'utf8');
const {check,tenths,rates,bill,groups,slots,fragment}=globalThis.Badpreis;
const prices=read('tarife.csv'),data=read('vorlage.csv'),links=JSON.parse(read('quellen.json'));
const db=rates(prices),head='Posten;Bisher;Neu;Angabe\n';
const expected=[
 [[560,670,820,930,1020],[600,850,850,1050,1050]],
 [[810,970,1200,1360,1370],[850,1200,1200,1400,1400]],
 [[1240,1490,1800,2050,2210],[1450,2050,2050,2450,2450]]
];
for(const [i,name] of groups.entries()){
  test(name[0]+' · fünf Varianten beider Jahre',()=>{
    for(const j of slots.keys()){
      const {a,b,delta}=bill(db,i,j);
      assert.deepEqual([a.amount,b.amount],[expected[i][0][j],expected[i][1][j]]);
      assert.equal(a.amount,a.base+a.addon);
      assert.equal(b.amount,b.base+b.addon);
      assert.equal(delta,b.amount-a.amount);
      assert.ok(Math.max(a.amount,b.amount)<=2500);
      if(j===1||j===3)assert.equal(b.amount,bill(db,i,j+1).b.amount);
    }
  });
}
test('Der Aufpreis ist nicht der Unterschied zwischen den Jahren',()=>{
  let r=bill(db,2,1);
  assert.deepEqual([r.a.addon,r.b.addon,r.delta],[250,600,560]);
  assert.equal(r.delta,bill(db,2,0).delta+r.b.addon-r.a.addon);
  assert.equal(bill(db,1,2).delta,0);
});
test('Unklare Kombinationen führen zu keinem Betrag',()=>{
  for(const [a,b] of [[-1,2],[0,5],[2,1.3],['0',2],[NaN,0]])assert.throws(()=>bill(db,a,b));
});
test('Nur die feste Struktur der Gebührentabelle wird angenommen',()=>{
  for(const input of [prices.slice(0,prices.lastIndexOf('2027')),prices.replace('Gruppe 1','Gruppe 2'),prices.replace('1,10','-'),prices.replace('8,20','4,90'),prices.replace('2027;Einzel','2026;Einzel'),prices.replace('1,10','0,00')]) assert.throws(()=>rates(input));
});
test('Werte aus der Vergleichstabelle, auch als UTF-8-BOM und CRLF',()=>{
  const results=check(data);
  assert.equal(results.length,15);
  assert.deepEqual(results.filter(e=>!e.match).map(e=>[e.row,e.claim,e.actual]),[[3,50,53],[6,51,49]]);
  assert.deepEqual(results,check('\uFEFF'+data.replace(/\n/g,'\r\n')));
  assert.equal(check(data.replace('4,00;5,0%','4,00;5,3%').replace('8,50;5,1%','8,50;4,9%')).every(e=>e.match),true);
});
test('Zwei Preispaare pro Zeitstufe werden unabhängig abgeglichen',()=>{
  const records=check(data);
  for(const [slot,ix] of [[0,0],[2,5],[4,10]]){
    for(const [profile,offset] of [[0,0],[1,4]]){
      const real=bill(db,profile,slot), entry=records[ix+offset];
      assert.deepEqual([entry.before,entry.after],[real.a.amount,real.b.amount]);
    }
  }
});
test('Runden auf ein Zehntel, auch bei Halbwerten und sinkenden Preisen',()=>{
  assert.equal(tenths(2000,2001),1);assert.equal(tenths(2000,1999),-1);
  assert.equal(tenths(150,150),0);assert.equal(tenths(50,0),-1000);
  assert.equal(tenths(1,999999999),999999998000);
  assert.throws(()=>tenths(0,1));
  assert.equal(check(head+'Preis;12,00;11,00;-8,3%')[0].match,true);
});
test('Zufällige Centbeträge gegen unabhängige Ganzzahldivision',()=>{
  let state=2185;
  const next=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)%999999999)+1;
  for(let i=0;i<10000;i++){
    const a=next(),b=next(),n=BigInt(Math.abs(b-a))*1000n,d=BigInt(a);
    const reference=Number(n/d+(2n*(n%d)>=d?1n:0n))*Math.sign(b-a);
    assert.equal(tenths(a,b),reference);
  }
});
test('Ungültige Eingaben einschließlich geteilter Bezeichnungen und Feldeinschleusungen',()=>{
  const valid='Standard;4,00;5,00;25,0%';
  for(const row of ['',';0,00;1,00;5,4%',valid+'\n'+valid.toLowerCase(),valid+'\n',valid.replace('4,00','0,00'),valid.replace('4,00','4.00'),valid.replace('5,00','1.200,50'),valid.replace('25,0%','25%'),valid.replace('Standard','<b>'),valid.replace('Standard','=SUM()'),valid+';x',valid.replace('Standard','"Preis"'),valid.replace('Standard','x'.repeat(100)),valid.replace('Standard','z\u202ex')]){
    if(row===valid+'\n'){assert.equal(check(head+row).length,1);continue;}
    assert.throws(()=>check(head+row));
  }
  assert.throws(()=>check('Kein Header\n'+valid));
  assert.throws(()=>check('x'.repeat(65537)));
  const make=n=>head+Array.from({length:n},(_,i)=>i+' '+valid).join('\n');
  assert.equal(check(make(150)).length,150);assert.throws(()=>check(make(151)));
});
test('WordPress enthält genaue Preise, Geltungsbereich und leicht prüfbare Quellen',()=>{
  for(const i of [0,1,2]){
    const html=fragment(db,links,i);
    assert.equal((html.match(/<th scope="row">/g)||[]).length,5);
    assert.equal((html.match(/<a href=/g)||[]).length,4);
    assert.equal(html.includes('Kasse'),i===2);
    assert.doesNotMatch(html,/<script|<iframe|onload|style=|<img|<form/i);
  }
  assert.throws(()=>fragment(db,[['Test','https://nicht-nuernberg.de/']],0));
});
