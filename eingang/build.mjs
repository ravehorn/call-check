import { writeFile, readFile } from 'node:fs/promises';
import { intake, fixtures, laboratory, play } from './eingang.mjs';

const file = name => new URL('./' + name, import.meta.url);
const code = (id,name,x,jsCode) => ({
  id, name, type: 'n8n-nodes-base.code', typeVersion: 2, position: [x, 0],
  parameters: { mode: 'runOnceForAllItems', jsCode }
});
const start = { id: 'start', name: 'Test starten', type: 'n8n-nodes-base.manualTrigger',
  typeVersion: 1, position: [0,0], parameters: {} };
const source = [intake, laboratory, play].map(f => f.toString()).join('\n\n');
const example = code('cases', 'Acht Formulareingänge', 260, fixtures.toString()
  + '\nreturn fixtures().map(x => ({ json: x }));');
const run = code('process', 'KI und CRM simulieren', 545, source
  + '\nconst steps = await play($input.all().map(x => x.json));\nreturn steps.map(row => ({json: row}));');
const check = code('invariants', 'Schreibvorgänge prüfen', 835, [
  'const all = $input.all();',
  'const list = all.map(x => x.json);',
  "const expected = 'created,duplicate,uncertain,reconciled,review,review,conflict,stopped';",
  "if (list.map(r=>r.status).join(',') !== expected || list.at(-1).writes !== 2",
  "  || list.at(-1).reads !== 1 || list.at(-1).calls !== 4 || list[3].ticket !== 'V-002')",
  "  throw Error('Unerwarteter Verlauf im Testlauf');",
  'return all;'
].join('\n'));
const nodes = [start, example, run, check];
const connections = Object.fromEntries(nodes.slice(0,-1).map(({name},i) =>
  [name, { main: [[{node: nodes[i+1].name, type: 'main', index: 0}]] }]));
const workflow = { id: 'WerkstattPost001', name: 'Werkstattpost · acht Tests mit Beispieldaten',
  active: false, settings: {executionOrder: 'v1', timezone: 'Europe/Berlin'}, nodes, connections };
await writeFile(file('werkstattpost.json'), JSON.stringify(workflow, null, 2) + '\n');
if (!process.argv.includes('--workflow')) {
  const page = await readFile(file('vorlage.html'), 'utf8');
  await writeFile(file('index.html'), page.replace('/* ENGINE */', () => source + '\n' + fixtures.toString()));
}
