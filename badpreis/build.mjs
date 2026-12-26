import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=f=>fs.readFileSync(f,'utf8');
const escapeText=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const sources=JSON.parse(read('quellen.json'));
const css=fs.readdirSync('fonts').filter(f=>f.endsWith('.woff2')).sort().map(f=>{
  const [,family,weight,style]=f.match(/^([a-z-]+)-latin-(\d+)-(normal|italic)\.woff2$/);
  const bytes=fs.readFileSync('fonts/'+f).toString('base64');
  return "@font-face{font-family:'"+(family==='fraunces'?'Fraunces':'DM Sans')+"';font-style:"+style+";font-weight:"+weight+";font-display:swap;src:url(data:font/woff2;base64,"+bytes+") format('woff2')}";
}).join('\n');
const data='const prices='+json(read('tarife.csv'))+', sample='+json(read('vorlage.csv'))+', sources='+json(sources)+';';
const content=read('seite.html')
  .replace('/*THEME*/',()=>read('stil.css').replace('/*FONTS*/',()=>css))
  .replace('<!--CLOCK-->',()=>read('clock.svg'))
  .replace('<!--SOURCES-->',()=>sources.map(([name,url,desc])=>'<li><a href="'+escapeText(url)+'" target="_blank" rel="noopener noreferrer">'+escapeText(name)+'</a> · '+escapeText(desc)+'</li>').join('\n'))
  .replace('<!--LICENSE-->',()=>escapeText(read('fonts/dm-sans-OFL.txt')+'\n'+read('fonts/fraunces-OFL.txt')))
  .replace('/*CORE*/',()=>read('rechnen.js')).replace('/*DATA*/',()=>data).replace('/*UI*/',()=>read('app.js'));
fs.writeFileSync('index.html',content);
console.log('index.html',Buffer.byteLength(content),'bytes');
