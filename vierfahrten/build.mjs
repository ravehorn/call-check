import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=f=>fs.readFileSync(f,'utf8');
const escapeText=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const css=[400,500,800].map(w=>{
  const bytes=fs.readFileSync('fonts/dm-sans-latin-'+w+'-normal.woff2').toString('base64');
  return "@font-face{font-family:'DM Sans';font-style:normal;font-weight:"+w+";font-display:swap;src:url(data:font/woff2;base64,"+bytes+") format('woff2')}";
}).join('\n');
const extra={
  url:'https://ravehorn.github.io/call-check/vierfahrten/',
  reference:'https://www.vbb.de/tickets/tagestickets/24-stunden-karte/',
  archive:'https://unternehmen.vbb.de/fileadmin/user_upload/VBB/Dokumente/Presse/25-fahrpreise-tarifanpassung-2026-Kommunikation.pdf#page=1',
  new:'https://unternehmen.vbb.de/presse/neue-fahrpreise-im-vbb-zum-1-januar-2027-1/'
};
const copy=JSON.parse(read('texte.json'));
const template=read('vorlage.html');
for(const match of template.matchAll(/data-(?:t|label)="(\w+)"/g))
  for(const lng of ['de','en'])if(!copy[lng][match[1]])throw Error('Missing '+lng+' '+match[1]);
const script='const copy='+json(copy)+',data='+json(JSON.parse(read('preise.json')))+',extra='+json(extra)+';';
const content=template
  .replace('/*STYLE*/',()=>read('blatt.css').replace('/*FONTS*/',()=>css))
  .replace('<!--OFL-->',()=>escapeText(read('fonts/OFL.txt')))
  .replace('/*PLAN*/',()=>read('plan.js'))
  .replace('/*DATA*/',()=>script)
  .replace('/*RUNTIME*/',()=>read('fahrten.js'));
fs.writeFileSync('index.html',content);
console.log('index.html',Buffer.byteLength(content),'bytes');
