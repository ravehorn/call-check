import { weeklyReport, demoBatch } from './report.mjs';
import { writeFileSync } from 'node:fs';

const stage = (id,name,x,jsCode) => ({
  id, name, type: 'n8n-nodes-base.code', typeVersion:2, position:[x,0],
  parameters: { mode:'runOnceForAllItems', jsCode }
});
const next = node => ({main:[[{node, type:'main', index:0}]]});
const workflow = {
  id:'WeeklyCallDemo01', name:'Weekly call review • fictional data', active:false,
  nodes:[
    { id:'start', name:'Run example', type:'n8n-nodes-base.manualTrigger',typeVersion:1,position:[0,0],parameters:{} },
    stage('fixtures','Build three test batches',260,
      demoBatch.toString() + "\nreturn ['initial','replayed','revised'].map(mode => ({json:{mode, batch:demoBatch(mode)}}));"),
    stage('report','Score calls and explain missed jobs',550,
      weeklyReport.toString() + "\nreturn $input.all().map(({json}) => ({json:{mode:json.mode, ...weeklyReport(json.batch)}}));")
  ],
  connections:{'Run example':next('Build three test batches'),'Build three test batches':next('Score calls and explain missed jobs')},
  settings:{executionOrder:'v1', timezone:'America/New_York'}
};
writeFileSync(new URL('./call-review.json',import.meta.url), JSON.stringify(workflow,null,2)+'\n');
