import {readFile, writeFile} from 'node:fs/promises';
import {engine,examples} from './modell.mjs';
const file = name=>new URL(name,import.meta.url);
const code=(id,name,x,jsCode)=>({id,name,position:[x,0],type:'n8n-nodes-base.code',typeVersion:2,
  parameters:{mode:'runOnceForAllItems',jsCode}});
const nodes=[
  {id:'start',name:'Manuell starten',position:[0,0],type:'n8n-nodes-base.manualTrigger',typeVersion:1,parameters:{}},
  code('source','Sechs Produktkarten',260,examples.toString()+'\nreturn examples().map(json=>({json}));'),
  code('audit','Drei Modellfelder abgleichen',530,engine.toString()+'\nreturn engine().audit($input.all().map(i=>i.json)).map(json=>({json}));'),
  code('verify','Vier offene Fälle bestätigen',845,[
    'const input = $input.all();',
    'const states = input.map(r=>r.json.state);',
    "if(states.join(',') !== 'variant,target,style,missing,exact,ambiguous' || input.filter(r=>r.json.review).length!==4)",
    "  throw Error('Das Prüfergebnis weicht von den Testdaten ab.');",
    'return input;'
  ].join('\n'))
];
const connections=Object.fromEntries(nodes.slice(0,-1).map(({name},i)=>[name,{main:[[{node:nodes[i+1].name,type:'main',index:0}]]}]));
const workflow={id:'ModellCheck00001',name:'Modellcheck · sechs fiktive Produkte',active:false,settings:{executionOrder:'v1',timezone:'Europe/Berlin'},nodes,connections};
await writeFile(file('modellcheck.json'),JSON.stringify(workflow,null,2)+'\n');
if (!process.argv.includes('--workflow')) {
  const page=await readFile(file('vorlage.html'),'utf8');
  if (page.split('/* FUNCTIONS */').length!==2) throw Error('Einfügepunkt fehlt');
  await writeFile(file('index.html'),page.replace('/* FUNCTIONS */',()=>engine.toString()+'\n'+examples.toString()));
}
