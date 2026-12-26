/* Pure model. Integers are euro cents and minutes since Monday 00:00. */
(() => {
  'use strict';
  const DAYS=7,TIMES=[8,12,16,20],DURATION=30,DAY=1440;
  const times=Array.from({length:28},(_,i)=>(Math.floor(i/4)*24+TIMES[i%4])*60);
  const examples=Object.freeze({
    together:[2,3,4,5], later:[2,3,4,6], two:[0,1,8,9], separate:[0,9,16,27]
  });
  const clean=ids=>{
    if(!Array.isArray(ids)||ids.length!==4||new Set(ids).size!==4||
        !ids.every(x=>Number.isInteger(x)&&x>=0&&x<times.length))throw Error('Choose four distinct departures.');
    return [...ids].sort((a,b)=>a-b);
  };
  function move(ids,selected,destination){
    const normalized=clean(ids);
    if(!normalized.includes(selected)||!Number.isInteger(destination)||times[destination]===undefined)
      throw Error('Invalid slot');
    if(normalized.includes(destination))return {ids:normalized,selected:destination};
    return {ids:clean(normalized.map(x=>x===selected?destination:x)),selected:destination};
  }
  function solve(ids,prices){
    const order=clean(ids),{single,four,day}=prices;
    if(![single,four,day].every(x=>Number.isSafeInteger(x)&&x>0&&x<100000))throw Error('Invalid price');
    const slots=order.map(i=>times[i]);
    const options=[{cost:four,kind:'four',packs:1,days:0,singles:0,parts:[{kind:'four',ids:order,cents:four}]}];
    // Single tickets cannot span two starts. With an unlimited pass it never costs
    // extra to include every complete trip still inside the activated period.
    function visit(i,cost,days,singles,parts){
      if(i===slots.length){
        options.push({cost,kind:!days?'singles':!singles?'days':'mixed',packs:0,days,singles,parts});
        return;
      }
      visit(i+1,cost+single,days,singles+1,[...parts,{kind:'single',ids:[order[i]],cents:single}]);
      let end=i+1;
      while(end<slots.length && slots[end]+DURATION<=slots[i]+DAY)end++;
      visit(end,cost+day,days+1,singles,[...parts,{kind:'day',ids:order.slice(i,end),cents:day}]);
    }
    visit(0,0,0,0,[]);
    const rank=(a,b)=>a.cost-b.cost||a.parts.length-b.parts.length;
    const best=[...options].sort(rank)[0];
    const withDay=options.filter(x=>x.days>0).sort(rank)[0];
    const max=Math.max(...slots.map((start,ix)=>slots.slice(ix).filter(t=>t+DURATION<=start+DAY).length));
    return {best,withDay,max,four:options[0],singles:options.find(x=>x.singles===4),span:slots[3]+DURATION-slots[0],order};
  }
  function* schedules(){
    for(let i=0;i<25;i++)for(let j=i+1;j<26;j++)for(let k=j+1;k<27;k++)for(let l=k+1;l<28;l++)yield [i,j,k,l];
  }
  function csv(data,ids){
    const rows=[['area_code','year','start_1_min','start_2_min','start_3_min','start_4_min','duration_min','max_trips_in_24h','single_cent','pack_cent','pass_cent','best_cent','singles','packs','passes']];
    for(const [year,edition] of Object.entries(data))for(const fare of Object.values(edition.fares)){
      const {best,max,order}=solve(ids,fare);
      rows.push([fare.code,year,...order.map(x=>times[x]),DURATION,max,fare.single,fare.four,fare.day,best.cost,best.singles,best.packs,best.days]);
    }
    return rows.map(row=>row.join(';')).join('\r\n')+'\r\n';
  }
  globalThis.FourTrips={DAYS,TIMES,DURATION,DAY,times,examples,clean,move,solve,schedules,csv};
})();
