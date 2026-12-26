/* Number formatting, data checks and pricing. Everything below runs offline. */
(() => {
  'use strict';
  const euro = n => new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100)+'\u00a0€';
  const percent = n => (n/10).toFixed(1).replace('.',',')+'\u00a0%';
  const change = n => (n>0?'+':'')+euro(n);
  const fields = (line,count,idx) => {
    const cells=line.split(';').map(s=>s.trim());
    if(cells.length!==count) throw Error('Zeile '+idx+' braucht genau '+count+' Spalten. Trenne sie mit Semikolon.');
    return cells;
  };
  function lines(csv,header,limit){
    if (typeof csv!=='string' || csv.length>65536) throw Error('Maximal 64 KiB Text einfügen.');
    const data=csv.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().split('\n');
    if(data.shift()!==header) throw Error('In der ersten Zeile muss „'+header+'“ stehen.');
    if(!data.length || data.length>limit) throw Error('Erwartet werden 1 bis '+limit+' Datenzeilen.');
    return data;
  }
  function cents(input,number){
    if(!/^(?:0|[1-9]\d{0,6}),\d{2}$/.test(input)) throw Error('Zeile '+number+' benötigt Eurobeträge mit Komma und zwei Nachkommastellen, z. B. 8,10.');
    return Number(input.replace(',',''));
  }
  function tenths(before,after){
    if (![before,after].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999) || before===0)
      throw Error('Der Ausgangswert muss größer als null sein. Beide Werte müssen in den zulässigen Bereich fallen.');
    // One decimal percentage point, rounded at ties away from zero without binary ties.
    const delta=after-before;
    return Math.sign(delta)*Math.floor((Math.abs(delta)*2000+before)/(2*before));
  }
  function check(csv){
    const labels=new Set();
    return lines(csv,'Posten;Bisher;Neu;Angabe',150).map((line,i)=>{
      const row=i+2, [label,old,future,reported]=fields(line,4,row);
      if(!label||label.length>92||/^[=+\-@]|[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>"]/u.test(label))
        throw Error('Zeile '+row+' braucht eine kurze Textbezeichnung ohne Formeln oder Markup.');
      const id=label.normalize('NFC').replace(/\s+/g,' ').toLowerCase();
      if(labels.has(id)) throw Error('Zeile '+row+' hat dieselbe Bezeichnung wie ein früherer Posten.');
      labels.add(id);
      const before=cents(old,row), after=cents(future,row);
      if(!before) throw Error('Zeile '+row+' kann nicht mit einem Ausgangswert von 0,00 berechnet werden.');
      if(!/^[+-]?\d{1,12},\d\s?%$/.test(reported)) throw Error('Zeile '+row+' braucht eine Prozentzahl mit einer Nachkommastelle wie 5,0%.');
      const claim=Number(reported.replace(/[,\s%]/g,''));
      const actual=tenths(before,after);
      return {row,label,before,after,claim,actual,match:claim===actual};
    });
  }
  function rates(csv){
    const required=['2026/Einzel','2026/Gruppe 1','2026/Gruppe 2','2027/Einzel','2027/Begleitangebot'];
    const db=new Map();
    lines(csv,'Jahr;Karte;2 Stunden;4 Stunden;Tag;je 30 Min.',required.length).forEach((line,i)=>{
      const [year,key,two,four,day,plus]=fields(line,6,i+2);
      const id=year+'/'+key;
      if(!required.includes(id) || db.has(id)) throw Error('Unbekannter oder doppelter Tarif in Zeile '+(i+2));
      if ((year==='2026')===(plus==='-')) throw Error('Nachzahlungsregel passt nicht zum Jahr.');
      const vals=[two,four,day].map(v=>cents(v,i+2));
      if(!vals[0]||vals[1]<vals[0]||vals[2]<vals[1]) throw Error('Unplausible Preisfolge.');
      const addon=plus==='-'?null:cents(plus,i+2);
      if (addon===0) throw Error('Die Nachgebühr fehlt.');
      db.set(id,{label:key,vals,addon});
    });
    if(db.size!==required.length)throw Error('Fehlende Tarifzeile.');
    return db;
  }
  const groups=[
    ['1 Erwachsener',['Einzel'],['Einzel']],
    ['1 Erwachsener und 2 Kinder',['Gruppe 1'],['Begleitangebot']],
    ['2 Erwachsene und 2 Kinder',['Gruppe 2'],['Begleitangebot','Einzel']]
  ];
  const slots=[
    ['2 Stunden','2 Std.',0,false],
    ['2 Std. + Nachzahlung','2 Std. +',0,true],
    ['4 Stunden','4 Std.',1,false],
    ['4 Std. + Nachzahlung','4 Std. +',1,true],
    ['Tageskarte','Tag',2,false]
  ];
  const scope='Langwasserbad und Südstadtbad, Schwimmen ohne Sauna. Erwachsene zahlen voll. Die Kinder im Beispiel sind 8 und 12 Jahre alt.';
  const note='Das Plus steht für die erste berechnete halbe Stunde nach der Zeitkarte. 2026 kommt ein Zuschlag hinzu. Ab Januar 2027 wird die nächsthöhere Tarifstufe fällig. Keine Aussage zu Kulanzzeiten.';
  const pairing='Für zwei Erwachsene mit zwei Kindern rechnen wir 2027 ein Begleitangebot und einen separaten regulären Eintritt zusammen. Das ist eine Beispielsumme. Wie die Kasse die Karten kombiniert, ist offen.';
  function bill(db,who,what){
    if(!Number.isInteger(who)||!groups[who]||!Number.isInteger(what)||!slots[what])throw Error('Ungültige Auswahl.');
    const [label,short,index,over]=slots[what];
    function total(year,parts){
      const tickets=parts.map(part=>db.get(year+'/'+part));
      const sums=tickets.map(t=>t.vals[index]);
      const base=sums.reduce((a,b)=>a+b,0);
      const addon=over?tickets.reduce((n,t)=>n+(year===2026?t.addon:t.vals[index+1]-t.vals[index]),0):0;
      const amounts=over&&year===2027?tickets.map(t=>t.vals[index+1]):sums;
      const terms=tickets.map((t,i)=>t.label+' '+euro(amounts[i]));
      if(over&&year===2026)terms.push('Nachgebühr '+euro(addon));
      return {amount:base+addon,base,addon,terms,stage:over&&year===2027?index+1:index};
    }
    const a=total(2026,groups[who][1]), b=total(2027,groups[who][2]);
    return {who,what,label,short,over,a,b,delta:b.amount-a.amount};
  }
  function fragment(db,sources,who){
    const examples=slots.map((_,i)=>bill(db,who,i));
    const links=sources.slice(0,4).map(([label,url])=>{
      if(!/^https:\/\/[a-z.]+\.nuernberg\.de\/[A-Za-z0-9.%/?&=#_-]+$/.test(url))throw Error('Unerwartete Quelle.');
      return '<a href="'+url.replaceAll('&','&amp;')+'">'+label+'</a>';
    });
    // Generated only from fixed options and checked sources. Pasted CSV never enters HTML.
    return ['<h3>Schwimmen in Nürnberg · '+groups[who][0]+'</h3>','<p>'+scope+'</p>',
      '<table><caption>Gesamtpreis pro Besuch</caption><thead><tr><th scope="col">Karte</th><th scope="col">2026</th><th scope="col">2027</th><th scope="col">Änderung</th></tr></thead><tbody>',
      ...examples.map(r=>'<tr><th scope="row">'+r.short+'</th><td>'+euro(r.a.amount)+'</td><td>'+euro(r.b.amount)+'</td><td>'+change(r.delta)+'</td></tr>'),
      '</tbody></table>','<p>'+note+'</p>',...(who===2?['<p>'+pairing+'</p>']:[]),
      '<p>Stand 26.12.2026 · '+links.join(' · ')+'</p>'].join('\n');
  }
  globalThis.Badpreis={rates,bill,groups,slots,scope,note,pairing,euro,change,percent,tenths,check,fragment};
})();
