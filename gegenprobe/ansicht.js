'use strict';
(()=>{
  const $=s=>document.querySelector(s);
  const items=Probe.source();
  const euro=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(n/100);
  const cnt=n=>new Intl.NumberFormat('de-DE').format(n);
  const date=s=>s.split('-').reverse().join('.');
  const titles={
    doppelt:['Wo ist R00002?','R00001 steht zweimal im Rückexport. R00002 fehlt. Beide betreffen denselben Kunden und sind am selben Tag fällig.'],
    zuordnung:['Der falsche Kunde','Die Beträge bleiben am richtigen Beleg. Die beiden Kundennummern wurden vertauscht. Hier fällt schon der Vergleich je Kunde auf.'],
    frist:['Der falsche Termin','Zwei Fälligkeiten sind vertauscht. Wer allein den offenen Betrag prüft, könnte den falschen Kunden zu früh erinnern.'],
    cent:['Ein Cent auf Wanderschaft','Ein Cent ist vom ersten zum zweiten Beleg desselben Kunden gewandert. Erst der Vergleich der Restbeträge je Rate findet ihn.'],
    sauber:['Alle Posten stimmen überein','Nur die Reihenfolge wurde umgedreht. Jeder Schlüssel kommt genau einmal vor. Partner, Fälligkeit, Währung und Restbetrag sind unverändert.']
  };
  const labels={fehlt:'Fehlt',ziel_mehrfach:'Doppelt',kunde:'Kunde',frist:'Fälligkeit',rest:'Restbetrag',ok:'Stimmt'};
  const buttons=[...document.querySelectorAll('button[data-mode]')];
  let selected,report;
  const mode=()=>{const m=location.hash.slice(1);return Object.hasOwn(titles,m)?m:'doppelt'};
  const short=k=>k.split('_').slice(-2).join(' / ');
  function cellValue(list,m){
     if(!list.length)return 'Kein Posten';
     const item=list[0];
     if(m==='zuordnung')return item[1].slice(3);
     if(m==='frist')return date(item[2]);
     const copies=m==='doppelt'?list.length+' × ':'';
     return copies+euro(item[4]);
  }
  function display(m){
    selected=m;
    const target=Probe.change(items,m);
    const r=Probe.compare(items,target);
    if(r.left.some((n,i)=>n!==r.right[i]))throw Error('Unerwartete Kontrollsumme');
    report=r;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(m===b.dataset.mode)));
    const clean=!r.diff.length;
    $('.paper').classList.toggle('clean',clean);
    $('#status').textContent=clean?'Kontrolllauf  /  0 Abweichungen':'Prüfstopp  /  '+r.diff.length+' Schlüssel betroffen';
    $('#titre').textContent=titles[m][0];
    $('#reason').textContent=titles[m][1];
    const sample=clean?items.slice(0,2).map(row=>({k:row[0],before:[row],after:[target.find(t=>t[0]===row[0])],code:'ok'})):r.diff;
    const tbody=$('#evidence');
    tbody.replaceChildren();
    for(const {k,before,after,code} of sample){
      const tr=document.createElement('tr');
      const group=[short(k),cellValue(before,m),cellValue(after,m),labels[code]];
      group.forEach((v,i)=>{
        const el=document.createElement(i===0?'th':'td');
        el.textContent=v;
        if(!i)el.scope='row';
        if(i===1||i===2)el.dataset.label=i===1?'Altsystem':'Rückexport';
        tr.append(el);
      });
      tbody.append(tr);
    }
    $('#foot').textContent=(clean?'Zwei Beispiele. ':'')+cnt(r.distinct)+' verschiedene Schlüssel im Rückexport. '+(r.match?'Die Kundensummen stimmen.':'Zwei Kundensummen weichen ab.');
    for(const [i,id] of ['number','debit','credit','balance'].entries())$('#'+id).textContent=i?euro(r.right[i]):cnt(r.right[i]);
    $('.work').hidden=false;
  }
  for(const b of buttons)b.addEventListener('click',()=>{
    if(location.hash!=='#'+b.dataset.mode)history.replaceState(null,'','#'+b.dataset.mode);
    display(b.dataset.mode);
  });
  window.addEventListener('hashchange',()=>{if(mode()!==selected)display(mode())});
  function csv(){
    const headers=['Probe','Schluessel','Befund','Anzahl_Alt','Anzahl_Neu','Kunde_Alt','Kunde_Neu','Faellig_Alt','Faellig_Neu','Summe_Cent_Alt','Summe_Cent_Neu','Waehrung'];
    const field=(rows,i)=>rows.map(r=>r[i]).join(' | ');
    const amount=rows=>rows.reduce((s,x)=>s+x[4],0);
    const lines=report.diff.map(({k,before:a,after:b,code})=>[selected,k,labels[code],a.length,b.length,field(a,1),field(b,1),field(a,2),field(b,2),amount(a),amount(b),'EUR']);
    lines.push([selected,'GESAMT',report.diff.length+' betroffene Schlüssel',report.left[0],report.right[0],'','','','',report.left[3],report.right[3],'EUR']);
    const blob=new Blob(['\ufeff'+[headers,...lines].map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(';')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;
    a.download='gegenprobe-'+selected+'.csv';
    document.body.append(a);a.click();a.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('#export').addEventListener('click',csv);
  display(mode());
})();
