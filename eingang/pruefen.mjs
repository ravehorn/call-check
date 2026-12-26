import { readFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import { play, fixtures } from './eingang.mjs';

const raw = await readFile(process.argv[2], 'utf8');
const run = JSON.parse(raw.match(/^\{\s*"[\s\S]*?^\}/m)?.[0] ?? raw);
assert.equal(run.status,'success');
const data = run.data.resultData;
assert.equal(data.lastNodeExecuted,'Schreibvorgänge prüfen');
const rows = data.runData[data.lastNodeExecuted][0].data.main[0].map(x => x.json);
assert.deepEqual(rows,await play(fixtures()));
console.log('n8n und Testkern stimmen in allen acht Schritten überein.');
console.table(rows.map(({id,status,calls,writes,reads})=>({id,status,calls,writes,reads})));
