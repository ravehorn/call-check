import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { intake, fixtures, laboratory, play } from './eingang.mjs';
import { journal, localAdapters } from './adapter.mjs';

const { receive, interpret, request, valid } = intake();
const [repair,, doors] = fixtures();
const response = content => ({ status: 'completed', output: [
  { type: 'message', role: 'assistant', status: 'completed', content }
] });
const item = value => ({ type: 'output_text', text: JSON.stringify(value) });

test('Eight deliveries produce two CRM writes, one reconciliation and four simulated classifications', async () => {
  const result = await play(fixtures());
  assert.deepEqual(result.map(r => r.status),
    ['created','duplicate','uncertain','reconciled','review','review','conflict','stopped']);
  assert.deepEqual(result.map(r => r.writes), [1,1,2,2,2,2,2,2]);
  assert.deepEqual(result[2].tickets, result[3].tickets);
  assert.deepEqual(result[3].trace, [{ verb: 'GET', key: 'NORD/W-143' }]);
  assert.equal(result[2].ticket, null);
  assert.equal(result[3].ticket, 'V-002');
  assert.equal(result.at(-1).calls, 4);
  assert.equal(result.at(-1).reads, 1);
});

test('Reject empty fields, extra delimiters and long messages before classification', async () => {
  const lab = laboratory();
  for (const bad of [null, {tenant:'A/B'}, {id:'W-999\n'}, {text:' '}, {text:'a'.repeat(1501)}]) {
    const event = bad ? { ...repair.event, ...bad } : null;
    assert(!valid(event));
    assert.equal((await receive(event, lab.services)).status,'stopped');
  }
  assert.equal(lab.actions.length, 0);
});

test('Structured output schema includes all fields, and omits the tenant and source ID', () => {
  const req = request(doors.event.text, 'only-an-example');
  assert.equal(req.store, false);
  assert.equal(req.text.format.type,'json_schema');
  assert.equal(req.text.format.strict,true);
  assert.equal(req.text.format.schema.additionalProperties,false);
  assert.deepEqual(req.text.format.schema.required, Object.keys(req.text.format.schema.properties));
  assert.doesNotMatch(JSON.stringify(req),/NORD|W-143/);
  assert(!('tools' in req));
});

test('Refusal, incomplete response, unknown category, extra fields, tool calls and fabricated quotes go to review', () => {
  const good = response([item(doors.answer)]);
  const text = doors.event.text;
  const mistakes = [
    null, {}, { ...good, status: 'incomplete' }, { ...good, error: { code: 'x' } },
    response([{type:'refusal'}]), response([{type:'output_text',text:'not JSON'}]),
    response([item(doors.answer),{type:'refusal'}]), response([item({art:'angebot',beleg:'kostenlos'})]),
    response([item({ ...doors.answer, art: 'termin' })]), response([item({ ...doors.answer, art: 'unklar' })]),
    response([item({ ...doors.answer, next: 'send' })]), response([item({ art: 'angebot' })]),
    { ...good, output: [{type:'function_call'}, ...good.output] }
  ];
  for (const m of mistakes) assert(interpret(m, text).reason);
  assert.deepEqual(interpret({ ...good, output: [{type:'reasoning'}, ...good.output] }, text), doors.answer);
});

test('Same ID on two accounts is independent. Reusing an ID with changed text never replaces the first ticket.', async () => {
  const lab = laboratory();
  lab.set(repair);
  const old = await receive(repair.event, lab.services);
  assert.equal((await receive({ ...repair.event, tenant:'SUED' }, lab.services)).ticket, 'V-002');
  assert.equal((await receive({ ...repair.event, text:'Geänderter Inhalt' }, lab.services)).status,'conflict');
  assert.equal((await receive(repair.event, lab.services)).ticket, old.ticket);
  assert.equal(lab.tickets.size,2);
});

test('Reject a missing or mismatched CRM response, even when a ticket number looks plausible', async () => {
  for (const value of [null, { key:'NORD/W-999',ticket:'V-003',art:'angebot' },
    { key:'NORD/W-143',ticket:'V-003',art:'reparatur' }, { key:'NORD/W-143',ticket:'?',art:'angebot' }]) {
    const lab = laboratory();
    lab.set(doors);
    let writes = 0;
    lab.services.crm.put = () => { writes++; return value; };
    lab.services.crm.find = () => value;
    for (let i=0;i<3;i++) assert.equal((await receive(doors.event, lab.services)).status, 'uncertain');
    assert.equal(writes, 1);
  }
});

test('A classifier outage creates no CRM task and repeated deliveries stay in review', async () => {
  const lab = laboratory();
  let asked = 0;
  lab.services.classify = () => { asked++; throw Error('unavailable'); };
  for (let i=0;i<2;i++) assert.equal((await receive(repair.event, lab.services)).status,'review');
  assert.equal(asked,1);
  assert.equal(lab.tickets.size,0);
});

test('Two SQLite connections reserve 30 concurrent deliveries once', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'anfrage-'));
  const stores = [0,1].map(() => journal(join(dir,'cases.db')));
  try {
    const lab = laboratory();
    lab.set(repair);
    const results = await Promise.all(Array.from({length:30},(_,i) =>
      receive(repair.event,{ ...lab.services, store:stores[i%2] })));
    assert.equal(results.filter(r => r.status==='created').length,1);
    assert.deepEqual(lab.actions.map(a => a.verb),['KI','PUT']);
    assert.equal((await receive(repair.event,{ ...lab.services, store:stores[1] })).ticket,'V-001');
  } finally { stores.forEach(s => s.close()); await rm(dir,{recursive:true,force:true}); }
});

test('Real loopback REST, lost write response, restart, database reopen and GET by external ID', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'anfrage-'));
  const db = join(dir,'demo.db');
  const log = [];
  let record = null, store = journal(db);
  const server = createServer(async (req,res) => {
    let chunks = '';
    for await (const part of req) chunks += part;
    const body = chunks ? JSON.parse(chunks) : undefined;
    log.push({ verb:req.method, path:req.url, body });
    res.setHeader('content-type','application/json');
    if (req.url === '/v1/responses') return res.end(JSON.stringify(response([item(doors.answer)])));
    if (req.method === 'PUT') {
      record = { ticket:'V-333', key:'NORD/W-143', art:body.art };
      return req.socket.destroy(); // test endpoint commits, then loses the acknowledgement
    }
    res.end(JSON.stringify(record));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    const adapters = localAdapters(server.address().port);
    assert.equal((await receive(doors.event,{store,...adapters})).status,'uncertain');
    store.close();
    store = journal(db);
    const found = await receive(doors.event,{store,...adapters});
    assert.equal(found.status,'reconciled');
    assert.equal(found.ticket,'V-333');
    assert.equal((await receive(doors.event,{store,...adapters})).status,'duplicate');
    assert.deepEqual(log.map(r => [r.verb,r.path]),[
      ['POST','/v1/responses'],['PUT','/vorgaenge/NORD%2FW-143'],['GET','/vorgaenge/NORD%2FW-143']
    ]);
    assert.deepEqual(log[0].body,request(doors.event.text,'offline-demo'));
    assert.deepEqual(log[1].body,{art:'angebot'});
  } finally {
    server.close(); server.closeAllConnections(); store.close();
    await rm(dir,{recursive:true,force:true});
  }
});

test('Inactive n8n export runs off synthetic items with no connectors or external requests', async () => {
  const workflow = JSON.parse(await readFile(new URL('./werkstattpost.json', import.meta.url)));
  assert.equal(workflow.active,false);
  assert.equal(workflow.nodes[0].type,'n8n-nodes-base.manualTrigger');
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  let input = [];
  for (const node of workflow.nodes.slice(1)) {
    assert.equal(node.type,'n8n-nodes-base.code');
    assert.doesNotMatch(node.parameters.jsCode,/\b(fetch|require|process)\s*[(.]/);
    input = await new AsyncFunction('$input',node.parameters.jsCode)({all:()=>input});
  }
  assert.deepEqual(input.map(x=>x.json),await play(fixtures()));
});

test('A matching phrase can be negated. Keep these cases with a human, including on retry.', async () => {
  for (const [art, beleg, yes, no] of [
    ['rueckruf','zurückrufen','Bitte morgen zurückrufen.','Bitte NICHT zurückrufen.'],
    ['angebot','Angebot','Bitte senden Sie mir ein Angebot.','Ich möchte kein Angebot.'],
    ['reparatur','reparieren','Bitte die Tür reparieren.','Bitte die Tür auf keinen Fall reparieren.']
  ]) {
    const reply = response([item({art,beleg})]);
    assert.deepEqual(interpret(reply, yes), {art,beleg});
    assert(interpret(reply, no).reason);
    const lab = laboratory();
    const event = { ...repair.event, text:no };
    lab.set({event, answer:{art,beleg}});
    for (let i=0;i<2;i++) assert.equal((await receive(event, lab.services)).status,'review');
    assert.deepEqual(lab.actions, []);
    assert.equal(lab.tickets.size,0);
  }
});
