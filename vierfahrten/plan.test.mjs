import './plan.js';
import { readFileSync } from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const {solve,times,examples,move,schedules,csv}=FourTrips;
const data=JSON.parse(readFileSync(new URL('./preise.json',import.meta.url)));
test('The schedule is in a fixed, ordinary week with four starts each day',()=>{
  assert.equal(times.length,28);assert.equal(times.at(0),480);assert.equal(times.at(-1),9840);
  assert.throws(()=>solve([0,2,2,3],data[2027].fares.P));
  for (const bad of [[0,2,3],[0,2,3,28],[-1,1,2,3],[0,2.1,3,4],['1',2,3,4],[1,2,3,NaN]])assert.throws(()=>solve(bad,data[2027].fares.BE));
  assert.throws(()=>solve([0,1,2,3],{single:1,day:0,four:2}));
});
test('Selecting an occupied slot keeps all trips, moving to a free one orders them',()=>{
  assert.deepEqual(move([2,4,3,5],4,2),{selected:2,ids:[2,3,4,5]});
  assert.deepEqual(move([2,4,3,5],2,27),{selected:27,ids:[3,4,5,27]});
  assert.throws(()=>move(examples.later,0,3));assert.throws(()=>move(examples.later,2,29));
});
test('Four hours later changes the cost of the week and can change the best combination',()=>{
  for (const [area,old,future] of [['BE',[1120,1240],[1150,1320]],['P',[630,930],[660,970]],['BCF',[560,830],[590,860]]]){
    for (const [y,pair] of [[2026,old],[2027,future]]){
      const f=data[y].fares[area], a=solve(examples.together,f),b=solve(examples.later,f);
      assert.deepEqual([a.span,b.span],[1230,1470]);
      assert.deepEqual([a.best.cost,b.best.cost],pair);
      assert.equal(a.best.days,1);assert.equal(b.best.kind,area==='BE'?'four':'mixed');
      assert.deepEqual([a.max,b.max],[4,3]);
      assert.equal(solve(examples.two,f).best.cost,f.four);
      assert.equal(solve(examples.separate,f).best.cost,f.four);
    }
  }
});
test('A later start of a 24h pass can cover the last three rides',()=>{
  const cost=solve([0,4,5,6],data[2027].fares.P).best;
  assert.equal(cost.cost,970);
  assert.deepEqual(cost.parts.map(x=>x.ids),[[0],[4,5,6]]);
});
test('A different fare could favour a single or two day passes',()=>{
  assert.equal(solve([0,1,8,9],{single:100,day:145,four:400}).best.days,2);
  assert.equal(solve([0,1,8,9],{single:50,day:145,four:400}).best.singles,4);
});
test('CSV gives six area-year combinations without confusing calendar labels and minute units',()=>{
  const rows=csv(data,examples.later).trim().split('\r\n').map(x=>x.split(';'));
  assert.equal(rows.length,7);assert.ok(rows.every(x=>x.length===15));
  assert.deepEqual(rows[4],['B1','2027','960','1200','1920','2400','30','3','400','1320','1150','1320','0','1','0']);
});
// Independent check. Enumerate every set of pass activations, including overlapping ones.
// Pay for one single per uncovered departure. Compare with the cost of the complete pack.
function oracle(ids,price){
  const starts=ids.map(i=>24*Math.floor(i/4)+[8,12,16,20][i%4]);
  let best=price.four;
  for(let subset=0;subset<16;subset++){
    const bought=starts.filter((_,idx)=>subset&(1<<idx));
    const singles=starts.filter(t=>!bought.some(b=>t>=b&&t+0.5<=b+24)).length;
    best=Math.min(best,singles*price.single+bought.length*price.day);
  }
  return best;
}
for(const year of [2026,2027]){
  test('Every distinct four-trip schedule in '+year+' · 20,475 schedules × 3 tariff groups',()=>{
    let n=0;
    for(const f of Object.values(data[year].fares)){
      const freq=[0,0,0,0,0];
      for(const ids of schedules()){
        const {best,max}=solve(ids,f);
        freq[max]++;
        assert.equal(best.cost,oracle(ids,f));
        assert.deepEqual(best.parts.flatMap(p=>p.ids),ids);
        assert.equal(best.parts.reduce((n,p)=>n+p.cents,0),best.cost);
        for(const p of best.parts)if(p.kind==='day')assert.ok(times[p.ids.at(-1)]+30<=times[p.ids[0]]+1440);
        const kind=max===4?'days':max===3&&f.code!=='B1'?'mixed':'four';
        assert.equal(best.kind,kind);n++;
      }
      assert.deepEqual(freq,[0,3876,14869,1705,25]);
    }
    assert.equal(n,61425);
  });
}
