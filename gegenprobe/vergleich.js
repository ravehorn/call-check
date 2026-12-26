/* Plain integer model of the five synthetic comparisons. No customer data. */
'use strict';
const Probe=(()=>{
  const formatId=n=>('00000'+n).slice(-5);
  function source(){
    const items=[];
    for(let i=1;i<=4800;i++){
      const client=i===2?11401:1+((i-1)*7919)%12000;
      const partner='gp_K'+formatId(client>11400?client-11400:client);
      for(let j=1;j<=(i%8===0?2:1);j++){
        const key='gp_DE01_2026_R'+formatId(i)+'_'+j;
        const days=i<=2?15:i*7%83-42+(j-1)*30;
        const date=new Date(Date.UTC(2026,10,30+days)).toISOString().slice(0,10);
        const cents=i<=2?11900:((i*673+j*1013)%81347+1)*(i%13===0?-1:1);
        items.push([key,partner,date,'EUR',cents]);
      }
    }
    return items;
  }
  function change(input,mode){
    const out=input.map(r=>r.slice());
    switch(mode){
      case 'doppelt': out[1]=out[0].slice(); break;
      case 'zuordnung': [out[2][1],out[3][1]]=[out[3][1],out[2][1]];break;
      case 'frist': [out[2][2],out[3][2]]=[out[3][2],out[2][2]];break;
      case 'cent': out[0][4]--;out[1][4]++;break;
      case 'sauber': out.reverse(); break;
      default: throw Error('Unbekannte Probe');
    }
    return out;
  }
  function scan(items){
    const keyed=new Map(),partners=new Map(),total=[items.length,0,0,0];
    for(const row of items){
      const [id,who,,cur,c]=row;
      if(cur!=='EUR'||!Number.isSafeInteger(c)||!id||!who)throw Error('Fehler in Testdaten');
      const p=partners.get(who)||[0,0,0];
      p[0]++;
      const bucket=c<0?2:1;
      p[bucket]+=Math.abs(c);
      total[bucket]+=Math.abs(c);
      total[3]+=c;
      partners.set(who,p);
      if(!keyed.has(id))keyed.set(id,[]);
      keyed.get(id).push(row);
    }
    return {keyed,partners,total};
  }
  function same(a,b){return !!b&&a.length===b.length&&a.every((x,i)=>x===b[i]);}
  function compare(a,b){
    const left=scan(a), right=scan(b),diff=[];
    const ids=[...new Set([...left.keyed.keys(),...right.keyed.keys()])].sort();
    for(const k of ids){
      const before=left.keyed.get(k)||[],after=right.keyed.get(k)||[];
      let code='';
      if(!before.length)code='zusatz';
      else if(before.length>1)code='quelle_mehrfach';
      else if(!after.length)code='fehlt';
      else if(after.length>1)code='ziel_mehrfach';
      else {
        for(const [i,tag] of [[1,'kunde'],[3,'waehrung'],[4,'rest'],[2,'frist']]){
          if(before[0][i]!==after[0][i]){code=tag;break;}
        }
      }
      if(code)diff.push({k,before,after,code});
    }
    const match=left.partners.size===right.partners.size&&[...left.partners].every(([id,x])=>same(x,right.partners.get(id)));
    return {left:left.total,right:right.total,distinct:right.keyed.size,diff,match};
  }
  return {source,change,compare};
})();
if(typeof module!=='undefined')module.exports=Probe;
