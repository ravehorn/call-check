(() => {
  'use strict';
  const $=s=>document.querySelector(s), id=s=>document.getElementById(s);
  const {rates,bill,groups,slots,scope,note,pairing,euro,change,percent,check,fragment}=Badpreis;
  const db=rates(prices);
  const put=(key,v)=>{id(key).textContent=v;};
  const add=(parent,tag,txt=null)=>{const el=document.createElement(tag); if(txt!==null)el.textContent=txt;parent.append(el);return el;};
  const checked=name=>Number($('input[name="'+name+'"]:checked').value);
  let html='',verified=false;
  const formatRow=(tr,label,cols,data)=>{
    const th=add(tr,'th',label); th.scope='row';th.role='rowheader';tr.role='row';
    data.forEach((v,i)=>{const td=add(tr,'td',v);td.dataset.col=cols[i+1];td.role='cell';});
  };
  function makeTable(target,columns,label){
    target.replaceChildren();
    const t=add(target,'table');t.setAttribute('aria-label',label);t.role='table';
    const head=add(t,'thead'), r=add(head,'tr');head.role='rowgroup';r.role='row';
    columns.forEach(c=>{const h=add(r,'th',c);h.scope='col';h.role='columnheader';});
    const b=add(t,'tbody');b.role='rowgroup';return b;
  }
  function exportState(on){
    verified=on;
    id('copy').disabled=id('download').disabled=!verified;
    id('manual').hidden=true;
    put('saved',on?'Nur lokal. Keine Verbindung zu WordPress.':'Für den Export zuerst die Vorschau öffnen.');
  }
  id('preview').addEventListener('toggle',()=>exportState(id('preview').open));
  function render(){
    const who=checked('who'), length=checked('length');
    const daily=length===2;
    const extra=id('extra');extra.disabled=daily;
    if(daily)extra.checked=false;
    const slot=length*2+Number(extra.checked);
    const {over,what,a,b,delta,label}=bill(db,who,slot);
    const periods=['2 Std.','4 Std.','Tag'];
    const difference=delta===0?'Gleicher Preis':euro(Math.abs(delta))+(delta>0?' mehr':' weniger');
    put('description',daily?'Die Tageskarte gilt für den Badetag.':over?'Die erste angefangene halbe Stunde wird berechnet.':'Ausgang innerhalb der gebuchten Zeit.');
    put('what',label);
    for(const [key,item] of [['a',a],['b',b]]){
      put(key+'Value',euro(item.amount));
      id(key+'Bar').style.width=(item.amount/2500*100)+'%';
      put(key+'Terms',periods[item.stage]+' · '+item.terms.join(' + '));
    }
    put('diff',difference);
    put('increment',over?
      'Der Aufpreis für die zusätzliche Zeit steigt von '+euro(a.addon)+' auf '+euro(b.addon)+'.'+(a.base===b.base?' Die Karte selbst bleibt gleich teuer.':' Der Rest des Unterschieds entfällt auf die Karte.'):
      delta===0?'In diesem Beispiel bleiben die Preise für die gesamte Gruppe gleich.':
      'So ändert sich der Eintritt für '+(who===0?'eine Person':'alle zusammen')+' ab 1. Januar 2027.');
    put('caveat',who===2?pairing:who===1?'2026 umfasst Gruppe 1 einen Erwachsenen und bis zu drei Kinder. 2027 heißt die passende Karte Begleitangebot.':'Beispiel für einen regulären Eintritt ohne Ermäßigung.');
    put('live',groups[who][0]+', '+label+'. 2026 '+euro(a.amount)+', 2027 '+euro(b.amount)+'. '+difference+' pro Besuch.');
    put('household',groups[who][0]);
    const cols=['Karte','2026','2027','Änderung'];
    const tbody=makeTable(id('rows'),cols,'Gesamtpreise in Euro für '+groups[who][0]);
    slots.forEach((_,i)=>{
      const r=bill(db,who,i),tr=add(tbody,'tr');
      if(i===what){tr.className='chosen';tr.setAttribute('aria-current','true');}
      formatRow(tr,r.short,cols,[euro(r.a.amount),euro(r.b.amount),change(r.delta)]);
    });
    put('guide',scope+' '+note+' Alle Werte ohne Pfand und Mehrfachkarten. Die Skala der Grafik reicht von 0 bis 25 Euro.');
    id('hour').setAttribute('transform','rotate('+((length===0?60:120)+(over?15:0))+')');
    id('minute').setAttribute('transform','rotate('+(over?180:0)+')');
    id('clockday').setAttribute('visibility',daily?'visible':'hidden');
    id('clock-hands').setAttribute('visibility',daily?'hidden':'visible');
    html=fragment(db,sources,who);
    id('snippetView').innerHTML=html;
    id('preview').open=false;
    exportState(false);
  }
  function download(name,data,type){
    const url=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'}));
    const a=add(document.body,'a'); a.href=url;a.download=name;a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function downloadCsv(name,data){download(name,'\uFEFF'+data.trim().replace(/\r?\n/g,'\r\n')+'\r\n','text/csv');}
  function audit(){
    const csv=id('csv').value, own=csv.trim().replace(/\r\n?/g,'\n')!==sample.trim();
    const alerts=id('alerts');
    alerts.replaceChildren();
    id('checked').replaceChildren();put('editorNote','');put('sourceTitle','');
    id('printEditor').disabled=true;
    $('.findings').classList.remove('ok');
    id('csv').removeAttribute('aria-invalid');
    const method='Berechnet aus (neu − bisher) ÷ bisher × 100. Erst das Ergebnis wird auf eine Nachkommastelle gerundet.';
    put('method',method);
    updatePrint(own);
    let list;
    try{list=check(csv);}catch(e){
      put('countLabel','Eingabe prüfen');put('count',e.message);
      id('csv').setAttribute('aria-invalid','true');
      put('method','Die Tabelle wird erst bei vollständig gültigen Zeilen neu berechnet.');return;
    }
    const flagged=list.filter(x=>!x.match);
    const cols=['Posten','Bisher','Neu','Angabe','Berechnet'];
    const tbody=makeTable(id('checked'),cols,'Vergleich veröffentlichter und berechneter Prozentwerte');
    const title=own?'Eigene Eingabe':'Nürnberg · Tarife II bis IV';
    put('sourceTitle',title);
    put('countLabel',flagged.length?'Bitte gegenlesen':'Rechnung stimmt');
    put('count',list.length===1?(flagged.length?'Eine Abweichung':'Keine Abweichung'):flagged.length+' von '+list.length+' Zeilen abweichend');
    $('.findings').classList.toggle('ok',!flagged.length);
    for(const record of flagged.slice(0,3)){
      const card=add(alerts,'div');
      add(card,'h3',record.label);
      add(card,'p',euro(record.before)+' → '+euro(record.after));
      add(card,'p','Angabe '+percent(record.claim)+' · berechnet '+percent(record.actual));
    }
    if(flagged.length>3)add(alerts,'p','Weitere Abweichungen sind unten markiert.');
    for(const r of list){
      const tr=add(tbody,'tr');
      if(!r.match)tr.className='flag';
      formatRow(tr,r.label,cols,[euro(r.before),euro(r.after),percent(r.claim),percent(r.actual)]);
      if(!r.match)add(tr.lastElementChild,'span',' ≠').title='Weicht von der Angabe ab';
    }
    put('editorNote',own?'Eigene Eingabe · ohne externe Quellenprüfung. Es werden nur die angezeigten Werte verglichen.':
      'Quelle 5, Seite 1. Je fünf Zeilen der Tarife II, III und IV aus der städtischen Vergleichstabelle. Die Rubrik für Kinder wechselt die Altersgrenze, Gruppe 1 wird zum Begleitangebot. Geprüft wird die Rechnung mit den gedruckten Beträgen. Die Ursache einer Abweichung bleibt offen.');
    id('printEditor').disabled=false;
  }
  function updatePrint(own){
    let target=id('printlinks');
    target.replaceChildren();
    if(!id('redaktion').hidden && own){target.textContent='Eigene Prüfdaten. Keine Zuordnung zu den Tarifen der Stadt.';return;}
    target.append('Quellen · ');
    const links=id('redaktion').hidden?sources.slice(0,4):sources.slice(-1);
    links.forEach(([label,url],i)=>{if(i)target.append(' · ');add(target,'a',label).href=url;});
  }
  function switchPage(){
    const editor=['#redaktion','#export'].includes(location.hash);
    id('redaktion').hidden=!editor;id('besuch').hidden=editor;
    id(editor?'readerNav':'editorNav').removeAttribute('aria-current');
    id(editor?'editorNav':'readerNav').setAttribute('aria-current','page');
    updatePrint(id('csv').value.trim()!==sample.trim());
    if(location.hash==='#export'){id('export').scrollIntoView();} else if(location.hash!=='#inhalt')window.scrollTo(0,0);
  }
  id('review').onclick=audit;
  id('reset').onclick=()=>{id('csv').value=sample.trim();audit();};
  id('example').onclick=()=>downloadCsv('vergleich.csv',sample);
  id('rates').onclick=()=>downloadCsv('tarife.csv',prices);
  id('csv').addEventListener('input',audit);
  id('copy').onclick=async()=>{
    if(!verified)return;
    try{await navigator.clipboard.writeText(html);put('saved','HTML in die Zwischenablage kopiert.');}
    catch{
      const m=id('manual');m.hidden=false;m.value=html;m.focus();m.select();
      put('saved','Zum Kopieren Strg+C oder ⌘C drücken.');
    }
  };
  id('download').onclick=()=>{
    if(!verified)return;
    download('badbesuch-'+(checked('who')+1)+'.html',html,'text/html');
    put('saved','Download gestartet. Das HTML ist ein Ausschnitt für WordPress.');
  };
  document.querySelectorAll('[data-print]').forEach(el=>el.onclick=()=>window.print());
  $('.controls').addEventListener('change',render);
  window.addEventListener('hashchange',switchPage);
  const refs=add($('main'),'div');refs.id='printlinks';refs.hidden=true;refs.className='printlinks';
  id('csv').value=sample.trim();switchPage();render();audit();
})();
