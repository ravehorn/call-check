// Fixed model fields from a fictional CMS export. No scraping or network requests.
export function examples() {
  return [
    {id:'K07',name:'Feinwaage',title:'KW315SV',copy:'KW315SV36',target:'KW315SV'},
    {id:'K12',name:'Glaswaage',title:'GL-410',copy:'GL-410',target:'GL-401'},
    {id:'K03',name:'Kompaktwaage',title:'FW-008',copy:'FW 008',target:'fw008'},
    {id:'K14',name:'Backwaage',title:'BT-80',copy:'BT-80',target:''},
    {id:'K09',name:'Briefwaage',title:'BW035',copy:'BW035',target:'BW035'},
    {id:'K21',name:'Tischwaage',title:'TS600',copy:'TS600S',target:'TS600L'}
  ];
}
export function engine() {
  const sources = ['title', 'copy', 'target'];
  const labels = ['Überschrift', 'Testtext', 'Linkziel'];
  const names = {variant:'Zusatz prüfen',target:'Ziel prüfen',missing:'Angabe fehlt',ambiguous:'Mehrdeutig',
    exact:'Identisch',style:'Schreibweise',noted:'Belegt',invalid:'Format prüfen',text:'Text prüfen'};
  const key = value => value.replace(/[ -]/g,'').toUpperCase();
  function valid(value) {
    return typeof value === 'string' && value.length <= 48 && /^[a-zA-Z0-9]+(?:[ -][a-zA-Z0-9]+)*$/.test(value)
      && /[A-Za-z]/.test(value) && /[0-9]/.test(value);
  }
  function base(row) {
    const values = sources.map(field=>row[field]);
    const absent = values.flatMap((v,i)=>v==null || (typeof v==='string' && !v.trim()) ? [labels[i]]:[]);
    if (absent.length) return ['missing',absent.join(', ')+' ohne Modellcode. Im Quellexport nachsehen. Die Erreichbarkeit des Links bleibt offen.'];
    if (!values.every(valid)) return ['invalid','Mindestens ein Wert passt nicht zum vereinbarten Format. Bitte den vollständigen Modellcode prüfen.'];
    const [a,b,c] = values.map(key);
    if (a===b && b===c) return new Set(values).size===1
      ? ['exact','In allen drei Feldern steht derselbe Modellcode. Das sagt nichts über Preis oder Lieferbarkeit aus.']
      : ['style','Nach dem Vergleich ohne Leerzeichen und Bindestriche und in Großbuchstaben stimmen alle Zeichen überein. Originalwerte bleiben erhalten.'];
    if (a===b) return ['target','Überschrift und Testtext stimmen überein. Der Export nennt für das Linkziel ein anderes Modell. Artikelzuordnung prüfen.'];
    if (a===c && b.startsWith(a)) return ['variant','Der Testtext endet zusätzlich auf „'+b.slice(a.length)+'“. Das kann eine Variante oder eine längere Artikelnummer sein. Herstellerangabe prüfen.'];
    if (a===c) return ['text','Der Testtext weicht von beiden anderen Feldern ab. Mit der Originalquelle abgleichen.'];
    return ['ambiguous','Mehr als eine Zuordnung ist möglich. Weder eine Mehrheit noch eine ähnliche Schreibweise belegt die richtige Variante.'];
  }
  function evidence(row) {
    const [code] = base(row);
    if (code!=='variant') throw new TypeError('Kein eindeutiger Zusatz');
    return {id:row.id, name:row.name, values:sources.map(field=>row[field]), source:'Fiktives Datenblatt · '+row.id};
  }
  function audit(rows, approvals=[]) {
    const ids = new Set();
    return rows.map(row=>{
      if (!row || typeof row.id!=='string' || !/^[A-Z][A-Z0-9-]{0,20}$/.test(row.id) || ids.has(row.id)) throw new TypeError('Fehlende oder doppelte Zeilen-ID');
      ids.add(row.id);
      if (typeof row.name!=='string' || !row.name.trim() || row.name.length>64) throw new TypeError('Produktname prüfen');
      let [state,reason]=base(row);
      const note=state==='variant' && approvals.find(e=>e && e.id===row.id && e.name===row.name && Array.isArray(e.values) &&
        e.values.length===3 && sources.every((s,i)=>row[s]===e.values[i]) && typeof e.source==='string' && e.source.trim().length);
      if (note) {
        state='noted';
        reason='Die Redaktion hat beide Bezeichnungen für diese Zeile mit einem Beleg verknüpft. Ändert sich einer der drei Werte, gilt der Beleg nicht mehr.';
      }
      return {id:row.id,name:row.name,title:row.title,copy:row.copy,target:row.target,state,
        label:names[state],reason,source:note ? note.source : '',review:!['exact','style','noted'].includes(state)};
    });
  }
  function csv(audited) {
    // All values quoted, protect against formulas and avoid multiline cells.
    const wrap=v=>{
      let value=String(v??'').replace(/[\x00-\x1f\x7f]/g,' ');
      if (/^[\s\u200B\u200C\u200D]*[=+@\-＝＋＠－]/u.test(value)) value="'"+value;
      return '"'+value.replace(/"/g,'""')+'"';
    };
    return '\ufeff'+[['ID','Produkt','Überschrift','Testtext','Zielmodell','Prüfen','Befund','Hinweis','Beleg'],
      ...audited.map(r=>[r.id,r.name,r.title,r.copy,r.target,r.review?'ja':'nein',r.label,r.reason,r.source])]
      .map(row=>row.map(wrap).join(';')).join('\r\n')+'\r\n';
  }
  return {audit,csv,evidence,key,labels,sources};
}
