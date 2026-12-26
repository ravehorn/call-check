import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {examples,engine} from './modell.mjs';
import {readFile} from 'node:fs/promises';
const {audit,csv,evidence} = engine();
const check=diff=>audit([{...examples()[0],...diff}])[0];
test('Six independent records produce four open questions',()=>{
  const results=audit(examples());
  assert.deepEqual(results.map(r=>r.state),['variant','target','style','missing','exact','ambiguous']);
  assert.equal(results.filter(r=>r.review).length,4);
  assert.match(results[0].reason,/„36“/);
});
test('Permitted formatting differences preserve zeros and source strings',()=>{
  const fixture=examples().map(row=>Object.freeze(row));
  assert.equal(audit(fixture)[2].target,'fw008');
  assert.equal(check({title:'FW008',copy:'fw-008',target:'FW 008'}).state,'style');
  assert.equal(check({title:'FW008',copy:'fw-008',target:'FW8'}).state,'target');
});
test('Missing link data is not reported as a broken link',()=>{
  for (const target of [undefined,null,'','  ']) {
    const r=check({target});
    assert.equal(r.state,'missing'); assert.equal(r.review,true);
    assert.doesNotMatch(r.reason,/defekt|404|kaputt/i);
  }
  assert.equal(check({copy:null,title:'',target:null}).state,'missing');
});
test('Keep ambiguous and non-ASCII labels out of the accepted group',()=>{
  for (let code of ['--','\u200BKW315SV','KW315 SV.','A1--B','A1-','-A1','000','A','a000'+'a'.repeat(48),'A1\n','А1','Ａ1',3,[],{},false]) {
    assert.equal(check({copy:code}).state,'invalid',String(code));
  }
  assert.equal(check({copy:'KW317SV'}).state,'text');
  assert.equal(check({title:'KW300',target:'KW315SV36'}).state,'ambiguous');
  assert.equal(check({title:'KW315SV36',copy:'KW315SV',target:'KW315SV36'}).state,'text');
});
test('No accidental joins by duplicate or absent keys',()=>{
  const a=examples()[0];
  assert.throws(()=>audit([a,{...a}]),/ID/);
  for(const id of [null,'','K 1',1,'+K1','K1..']) assert.throws(()=>audit([{...a,id}]),/ID/);
  assert.throws(()=>audit([{...a,name:'   '}]),/Produkt/);
  assert.deepEqual(audit([]),[]);
});
test('A source note changes the check status of that exact row only',()=>{
  const rows=examples(), note=evidence(rows[0]), result=audit(rows,[note]);
  assert.equal(result.filter(r=>r.review).length,3);
  assert.equal(result[0].state,'noted');
  assert.equal(result[0].source,note.source);
  for(const field of ['title','copy','target']) assert.equal(result[0][field],rows[0][field]);
  assert.equal(audit(rows)[0].state,'variant');
  assert.throws(()=>evidence(rows[1]),/Zusatz/);
});
test('A new ID, a changed source field or a blank citation reopens the case',()=>{
  const row=examples()[0], note=evidence(row);
  for(const patch of [{id:'K02'},{name:'Waage'},{title:'KW-315SV'},{copy:'KW315SV37'},{target:'KW-315SV'}]) {
    assert.equal(audit([{...row,...patch}],[note])[0].state,'variant');
  }
  for(const altered of [{source:''},{values:null},{source:'  '},{values:[...note.values,'old']}])
    assert.equal(audit([row],[{...note,...altered}])[0].review,true);
});
test('The three-way result is independent of row order',()=>{
  assert.deepEqual(audit(examples().reverse()).reverse(), audit(examples()));
});
test('Semicolon CSV preserves Unicode and escapes pasted formula prefixes',()=>{
  const r=csv(audit(examples(),[evidence(examples()[0])]));
  assert.equal(r.charCodeAt(0),0xfeff); assert.match(r,/Fiktives Datenblatt · K07/);
  assert.equal(r.trimEnd().split('\r\n').length,7);
  for (const sample of ['=SUM(A1)','+4','-2','@user','\t=9','  =2','\u200B+222','＝1+1']) {
    const data=csv([check({copy:sample})]);
    assert.ok(data.includes(';"\''+sample.replace(/\t/g,' ')+'";'));
  }
  const escaped=csv([check({name:'Waage;"Neu"\nNeu'})]);
  assert.ok(escaped.includes('"Waage;""Neu"" Neu"'));
  assert.equal(escaped.trimEnd().split('\r\n').length,2);
});
test('Browser and manual n8n export contain the verified engine without credentials',async()=>{
  const read=path=>readFile(new URL(path,import.meta.url),'utf8');
  const obj=JSON.parse(await read('modellcheck.json'));
  assert.equal(obj.active,false);
  assert.deepEqual(obj.nodes.map(n=>n.type),['n8n-nodes-base.manualTrigger',...Array(3).fill('n8n-nodes-base.code')]);
  assert.ok(obj.nodes.every(n=>!n.credentials));
  assert.ok(obj.nodes[2].parameters.jsCode.includes(engine.toString()));
  const html=await read('index.html');
  assert.ok(html.includes(engine.toString()));
  assert.doesNotMatch(html,/<script[^>]+src=|fetch\(|XMLHttpRequest|document\.cookie|localStorage|<iframe|<img[^>]+src="http/i);
});
