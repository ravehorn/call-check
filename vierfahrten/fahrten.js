(() => {
  'use strict';
  const $=q=>document.querySelector(q);
  const el=id=>document.getElementById(id);
  const put=(id,t)=>{el(id).textContent=t;};
  const add=(parent,tag,t='',name='')=>{let node=document.createElement(tag);node.textContent=t;if(name)node.className=name;parent.append(node);return node;};
  const {TIMES,examples,move,solve,csv,clean}=FourTrips;
  const areas={BE:'Berlin',P:'Potsdam',CB:'Cottbus',FF:'Frankfurt (Oder)',BRB:'Brandenburg an der Havel'};
  const key=name=>name==='BE'||name==='P'?name:'BCF';
  let lang,area,ids,selected,t,euros;
  const strId=()=>lang+'/'+area+'/'+ids.join('-');
  const get=(year,city=area)=>data[year].fares[key(city)];
  const day=id=>Math.floor(id/4);
  const clock=id=>String(TIMES[id%4]).padStart(2,'0')+':00';
  const label=id=>t.days[day(id)]+' '+clock(id);
  const short=id=>t.captions[day(id)]+' '+clock(id);
  const fmt=c=>euros.format(c/100);
  const plus=c=>(c>0?'+':'')+fmt(c);
  const pressed=(btn,ok)=>btn.setAttribute('aria-pressed',String(ok));
  const options=()=>[...el('city').options].map(o=>o.value);
  const german=()=>lang==='de';
  function load(){
    let hash=location.hash.slice(1);
    let valid=true;
    lang=hash.startsWith('en')?'en':'de';area='BE';ids=[...examples.together];
    if(hash!=='de'&&hash!=='en'&&hash!==''){
      const match=/^(de|en)\/([A-Z]+)\/(\d{1,2}-\d{1,2}-\d{1,2}-\d{1,2})$/.exec(hash);
      try{
        if(!match||!options().includes(match[2]))throw Error();
        ids=clean(match[3].split('-').map(Number));area=match[2];
      }catch{valid=false;}
    }
    selected=ids.at(-1);
    translate();
    el('alert').hidden=valid;
    draw();
  }
  function translate(){
    t=copy[lang];document.documentElement.lang=lang;document.title=t.title;
    euros=new Intl.NumberFormat(german()?'de-DE':'en-IE',{style:'currency',currency:'EUR'});
    for(const node of document.querySelectorAll('[data-t]'))node.textContent=t[node.dataset.t];
    for(const node of document.querySelectorAll('[data-label]'))node.setAttribute('aria-label',t[node.dataset.label]);
    put('alert',t.statusError);
    $('#reset span').textContent=german()?'Zurücksetzen':'Reset';
    el('reset').title=$('#reset span').textContent;
    el('reset').setAttribute('aria-label',el('reset').title);
    pressed(el('en'),lang==='en');pressed(el('de'),lang==='de');
    $('#schedule').replaceChildren();add(el('schedule'),'span');
    for(const d of t.captions)add(el('schedule'),'span',d,'day');
    for(let i=0;i<4;i++){
      add(el('schedule'),'span',String(TIMES[i]).padStart(2,'0')+':00','time');
      for(let d=0;d<7;d++){
        let ix=4*d+i,btn=add(el('schedule'),'button','','cell');
        btn.id='slot'+ix;btn.type='button';
        btn.onclick=()=>{({ids,selected}=move(ids,selected,ix));update();};
      }
    }
    sources();
  }
  function update(){
    el('alert').hidden=true;
    if(location.protocol!=='file:')history.replaceState(null,'','#'+strId());
    draw();
  }
  function planName(plan,brief=false){
    if(plan.kind==='four')return brief?t.shortFour:t.p;
    if(plan.kind==='days' && plan.days===1)return brief?t.pass:t.h;
    if(plan.kind==='singles')return t.singles;
    if(plan.kind==='mixed'&&plan.days===1&&plan.singles===1)return brief?t.mixedshort:t.mixed;
    return [plan.days?plan.days+' × '+(german()?'24 Std.':'24h'):'',plan.singles?plan.singles+' × '+(german()?'Einzel':'single'):''].filter(Boolean).join(' + ');
  }
  function list(title,columns,rows,id,highlight){
    const box=el(id);box.replaceChildren();
    const table=add(box,'table');table.setAttribute('aria-label',title);
    const head=add(add(table,'thead'),'tr');
    columns.forEach(x=>{add(head,'th',x).scope='col';});
    const body=add(table,'tbody');
    rows.forEach((vals,i)=>{
      const row=add(body,'tr');if(i===highlight){row.className='current';row.setAttribute('aria-current','true');}
      add(row,'th',vals[0]).scope='row';
      vals.slice(1).forEach(val=>add(row,'td',val));
    });
  }
  function sources(){
    const refs=el('refs');refs.replaceChildren();el('paperlinks').replaceChildren();
    function cite(url,name){
      let link=add(add(refs,'li'),'a',name);link.href=url;link.rel='noopener noreferrer';link.target='_blank';
      if(el('paperlinks').childElementCount<2)el('paperlinks').append(link.cloneNode(true),'  ');
    }
    for(const [year,ed] of Object.entries(data))cite(ed.url+'#page='+ed.page,t.sourcesTitle+' '+year+' · '+t.pages+' '+ed.page+'–'+(ed.page+1));
    cite(extra.reference,t.rulesLink);
    cite(extra.archive,german()?'VBB · datierte Preisübersicht 2026':'VBB · dated 2026 fare comparison');
    cite(extra.new,german()?'VBB · Änderungen im Januar 2027':'VBB · changes in January 2027');
    let all=[];
    for(const [year,ed] of Object.entries(data))for(const f of Object.values(ed.fares))all.push([f.code+' · '+year,fmt(f.single),fmt(f.four),fmt(f.day)]);
    list(t.original,[t.code,t.s,t.shortFour,t.pass],all,'inputs',-1);
  }
  function draw(){
    el('city').value=area;el('copymsg').textContent='';$('.fallback').hidden=true;
    const before=solve(ids,get(2026)),now=solve(ids,get(2027)),delta=now.best.cost-before.best.cost;
    const activeIx=ids.indexOf(selected)+1;
    const earlier=ids.join('-');
    for(const ex of ['together','later'])pressed(el(ex),earlier===examples[ex].join('-'));
    put('ticketCity',area==='BRB'?'Brandenburg a. d. H.':areas[area]);
    put('amount',fmt(now.best.cost));put('kind',planName(now.best));put('previous',fmt(before.best.cost));put('delta',delta?plus(delta):t.zero);
    el('punches').replaceChildren();ids.forEach((ix,i)=>add(el('punches'),'span',String(i+1)));
    for(let i=0;i<28;i++){
      const box=el('slot'+i),order=ids.indexOf(i)+1;
      box.classList.toggle('filled',order>0);
      pressed(box,i===selected);
      box.setAttribute('aria-label',order?t.chosen+' '+order+' · '+label(i):t.chosen+' '+activeIx+' '+t.transfer+' '+label(i));
      box.textContent=order?String(order):'+';
      box.title=box.getAttribute('aria-label');
    }
    put('focused',t.chosen+' '+activeIx+' '+(german()?'verschieben':'selected'));put('slotinfo',short(selected));
    put('focusnr',String(activeIx));
    const maxLabel=[null,t.single,t.two,t.three,t.fourValid][now.max];
    put('horizon',maxLabel);
    let opts=[now.singles,now.four,now.withDay];
    let bestIndex=opts.findIndex(v=>v.cost===now.best.cost && v.kind===now.best.kind);
    const target=el('alternatives');target.replaceChildren();
    opts.forEach((o,i)=>{
      const win=i===bestIndex;
      const row=add(target,'div','',win?'choice best':'choice');
      let label=add(row,'div','','desc');
      add(label,'span',planName(o));
      if(win)add(label,'small',t.lower);
      add(label,'strong',fmt(o.cost));
      let track=add(row,'div','','track');track.setAttribute('aria-hidden','true');
      add(track,'span').style.width=(o.cost/Math.max(...opts.map(x=>x.cost))*100)+'%';
    });
    let gain=now.singles.cost-now.best.cost;
    put('saving',fmt(gain)+' '+t.save+'.');
    let recap=el('recap');recap.replaceChildren();
    now.best.parts.forEach(part=>{
      const text=part.kind==='single'?t.s:part.kind==='day'?t.h:t.p;
      const segment=add(recap,'div');
      add(segment,'span',part.ids.map(x=>String(ids.indexOf(x)+1)).join(' · '));
      add(segment,'span',text);add(segment,'b',fmt(part.cents));
    });
    const names=Object.keys(areas);
    list(t.regionsTitle,[t.columnArea,'2026','2027',t.combination],names.map(n=>{
      const last=solve(ids,get(2026,n)),next=solve(ids,get(2027,n));
      return [areas[n],fmt(last.best.cost),fmt(next.best.cost),planName(next.best,true)];
    }),'summary',names.indexOf(area));
    put('agenda',ids.map(label).join(' · '));
    put('live',el('city').selectedOptions[0].textContent+'. '+el('focused').textContent+', '+label(selected)+'. '+maxLabel+' '+planName(now.best)+', '+fmt(now.best.cost)+'.');
  }
  el('city').onchange=event=>{area=event.target.value;update();};
  for(const lng of ['de','en'])el(lng).onclick=()=>{lang=lng;translate();update();};
  for(const sample of ['together','later'])el(sample).onclick=()=>{ids=[...examples[sample]];selected=ids.at(-1);update();};
  el('reset').onclick=()=>el('together').click();
  el('skip').onclick=event=>{event.preventDefault();el('planner').focus();};
  el('print').onclick=()=>window.print();
  el('download').onclick=()=>{
    const blob=new Blob(['\uFEFF',csv(data,ids)],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=add(document.body,'a');a.href=url;a.download=t.filename+'-AB.csv';a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  el('share').onclick=async()=>{
    const link=extra.url+'#'+strId();
    try{
      await navigator.clipboard.writeText(link);put('copymsg',t.copied);
    }catch{
      $('.fallback').hidden=false;el('url').value=link;el('url').focus();el('url').select();
    }
  };
  window.addEventListener('hashchange',load);
  load();
})();
