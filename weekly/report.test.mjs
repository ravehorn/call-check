import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { weeklyReport, demoBatch } from './report.mjs';

test('a late booking beats an older event even when the older event arrives last', () => {
  const batch = demoBatch();
  const result = weeklyReport(batch);
  assert.deepEqual(
    [result.received, result.excluded, result.repeats, result.unique, result.qualified, result.booked, result.notBooked, result.pending, result.other, result.rate],
    [14,2,4,8,6,4,2,0,2,67]
  );
  assert.equal(result.losses.price,1);
  assert.equal(result.losses.no_slot,1);
  assert.deepEqual(result, weeklyReport({...batch, events:batch.events.reverse()}));
});

test('retry events do not inflate call totals, revenue opportunities or bookings', () => {
  const a = weeklyReport(demoBatch('initial'));
  const b = weeklyReport(demoBatch('replayed'));
  assert.equal(a.summary,b.summary);
  assert.equal(a.rate,50);
  assert.equal(b.repeats,2);
  assert.equal(b.pending,1);
  assert.equal(b.notBooked,2);
});

test('Atlanta local week excludes next Monday and includes the prior evening in UTC', () => {
  const batch = demoBatch();
  const event = batch.events[0];
  const events = ['2026-12-14T04:59:59Z','2026-12-14T05:00:00Z','2026-12-21T04:59:59Z','2026-12-21T05:00:00Z']
    .map((startedAt,i) => ({...event, startedAt,callId:'case-'+i}));
  const r = weeklyReport({...batch,events});
  assert.equal(r.excluded,2);
  assert.equal(r.booked,2);
});

test('unknowns and conflicting updates go to review, never a guess', () => {
  const batch = demoBatch();
  const a = batch.events[0];
  const events = [a,{...a,outcome:'declined'},{...a,callId:'B',intent:'unclear'}, {...a,callId:'C',outcome:'declined',reason:'unmapped'}];
  const r = weeklyReport({...batch,events});
  assert.equal(r.uncertain,2);
  assert.equal(r.losses.unknown,1);
  assert.equal(r.booked,0);
  assert.equal(r.notBooked,1);
});

test('bad rows count as invalid and empty denominators have no percentage', () => {
  const batch = demoBatch();
  const e = batch.events[0];
  const events = [null, {}, {...e,revision:0},{...e,startedAt:'2026-12-14'}, {...e,callId:''}];
  const r = weeklyReport({...batch,events});
  assert.equal(r.invalid,5);
  assert.equal(r.rate,null);
  assert.throws(() => weeklyReport({...batch,monday:'2026-12-15'}), /Monday/);
});

test('the owner summary omits caller information', () => {
  const batch = demoBatch();
  const events = [{...batch.events[0],callId:'PRIVATE-ID',transcript:'PRIVATE-TEXT', name:'PRIVATE-NAME', phone:'PRIVATE-PHONE'}];
  assert.ok(!JSON.stringify(weeklyReport({...batch,events})).includes('PRIVATE'));
});

test('the n8n export contains the same tested calculation, no credentials or network nodes', () => {
  const wf = JSON.parse(readFileSync(new URL('./call-review.json',import.meta.url)));
  assert.equal(wf.active,false);
  assert.equal(wf.nodes.length,3);
  assert.equal(wf.nodes[0].type,'n8n-nodes-base.manualTrigger');
  for(const node of wf.nodes.slice(1)) {
    assert.equal(node.type,'n8n-nodes-base.code');
    assert.equal(node.credentials,undefined);
  }
  assert.ok(wf.nodes[1].parameters.jsCode.startsWith(demoBatch.toString()));
  assert.ok(wf.nodes[2].parameters.jsCode.startsWith(weeklyReport.toString()));
});
