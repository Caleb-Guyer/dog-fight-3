// Optional local performance notes. Only aggregate timings and numeric join
// outcomes enter session storage. Exercise the same game pages as regular play.
(()=>{
  'use strict';
  const $=id=>document.getElementById(id),version=document.documentElement.dataset.build;
  const key='df3Times.'+version,group=!!$('arena'),screen=group?$('arena'):$('match');
  const names=['Fight','Group fight','Story','Stock review'];
  const labels=['Duel code','Group code','Group invite','Duel invite'];
  const paths=['','Direct','Relayed','Host answered'];
  function routeCode(value){return Number.isInteger(value)&&value>0&&value<paths.length?value:0;}
  const bins=1002;
  const number=x=>Number.isSafeInteger(x)&&x>=0&&x<1e9?x:0;
  function blank(){return {frames:names.map(()=>({bins:Array(bins).fill(0),ms:0,long:0})),joins:[],rounds:[]};}
  function read(){
    const data=blank();
    try{
      const old=JSON.parse(sessionStorage.getItem(key));
      for(const [i,f] of data.frames.entries()){
        const prev=old.frames[i];
        f.ms=Number.isFinite(prev.ms)&&prev.ms>=0&&prev.ms<1e9?prev.ms:0;f.long=number(prev.long);
        for(let b=0;b<bins;b++)f.bins[b]=number(prev.bins[b]);
      }
      if(Array.isArray(old.rounds))data.rounds=old.rounds.slice(-12).filter(row=>
        Array.isArray(row) && row.length===8 && row.every((n,i)=>i===1?[2,3,4].includes(n):
          i===5||i===6?n===number(n):n===0||n===1));
      data.joins=old.joins.slice(-30).filter(j=>Array.isArray(j)&&labels[j[0]]&&Number.isInteger(j[0])&&j[1]===number(j[1])&&typeof j[2]==='boolean')
        .map(([tag,ms,ok,path])=>[tag,ms,ok,routeCode(path)]);
    }catch{}
    return data;
  }
  function describe(f,i){
    const count=f.bins.reduce((a,b)=>a+b,0);
    if(!count)return '';
    const percentile=p=>{
      let left=Math.ceil(p*count);
      for(let b=0;b<bins;b++)if((left-=f.bins[b])<=0)return b===bins-1?'>100':(b/10).toFixed(1);
    };
    return names[i]+' · '+Math.round(f.ms/1000)+' s · '+count+' frames · median '+percentile(.5)+' ms · p95 '+percentile(.95)+' ms · p99 '+percentile(.99)+' ms · '+f.long+' over 50 ms';
  }
  if($('timing')){
    const status=$('meter-status'),switcher=$('meter'),reset=$('meter-clear');
    function show(){
      try{
        const on=sessionStorage.df3Meter==='1',data=read();
        const rows=data.frames.map(describe).filter(Boolean);
        for(const [tag,ms,ok,path] of data.joins){
          const detail=path?' · '+paths[path]:ok?' · Route unknown':'';
          rows.push(labels[tag]+(ok?' · lobby in ':' · stopped before lobby at ')+(ms/1000).toFixed(2)+' s'+detail);
        }
        for(const [pack,seats,host,again,agreed,returns,ms,waiting] of data.rounds){
          const parts=[pack?'Group of '+seats:'Duel',host?'Host':'Guest',again?'Rematch':'First fight',
            agreed?'Result confirmed':'No confirmed result'];
          if(returns)parts.push((returns===1?'Reconnected in ':returns+' reconnects, longest ')+(ms/1000).toFixed(2)+' s');
          if(waiting)parts.push('Reconnect incomplete');
          rows.push(parts.join(' · '));
        }
        switcher.textContent=on?'Stop measuring':'Start measuring';
        status.textContent=(on?'Measuring in this tab.':'Timing off.')+(rows.length?'':' No readings yet.');
        $('readings').replaceChildren(...rows.map(line=>{const p=document.createElement('p');p.textContent=line;return p;}));
        $('include-reading').hidden=reset.disabled=!rows.length;
        if(on||rows.length||location.hash==='#timing')$('timing').open=true;
        $('share-reading').checked=false;
        $('share-reading').dispatchEvent(new Event('change',{bubbles:true}));
      }catch{unavailable();}
    }
    function unavailable(){
      status.textContent='Allow tab storage to use the timer.';
      switcher.disabled=reset.disabled=true;
    }
    switcher.onclick=()=>{
      try{sessionStorage.df3Meter=sessionStorage.df3Meter==='1'?'0':'1';show();}catch{unavailable();}
    };
    reset.onclick=()=>{try{sessionStorage.removeItem(key);show();}catch{unavailable();}};
    addEventListener('pageshow',show);
    show();
    return;
  }
  if(!screen)return;
  const dialog=group?$('break'):$('dialog'),film=group?$('film'):$('dispatch-story');
  const review=$('stock-review'),result=$('result');
  let data,prior,at=0,dirty=false,active=false,frame;
  function flush(){
    if(!dirty)return;
    try{sessionStorage.setItem(key,JSON.stringify(data));dirty=false;}catch{}
  }
  // Measure only the selected path at admission. Candidate addresses, IDs and
  // credentials stay out of storage. Do not infer a relay from its configuration.
  async function readRoute(rtc,record,owner,attempt=0){
    if(!active||owner!==data||!data.joins.includes(record)||rtc.connectionState==='closed')return;
    try{
      const report=await rtc.getStats();
      if(!active||owner!==data||!data.joins.includes(record))return;
      for(const item of report.values()){
        if(item.type!=='transport'||!item.selectedCandidatePairId)continue;
        const pair=report.get(item.selectedCandidatePairId);
        if(pair?.state!=='succeeded')continue;
        const types=[pair.localCandidateId,pair.remoteCandidateId].map(id=>report.get(id)?.candidateType);
        const path=types.includes('relay')?2:types.every(t=>['host','srflx','prflx'].includes(t))?1:0;
        if(!path)continue;
        record[3]=path;dirty=true;flush();return;
      }
    }catch{} // Some engines publish selection after the first data arrives.
    if(attempt<2 && active && owner===data)
      setTimeout(()=>readRoute(rtc,record,owner,attempt+1),attempt===0?125:375);
  }
  // Capture the outcome, never the room, participants, inputs or score.
  // The recorder stays with its round. A late callback after navigation or a
  // cleared report must never recreate the previous tab's data.
  function trackRound(seats,host,rematch){
    if(!active || !Number.isInteger(seats) || seats<2 || seats>4)return;
    const owner=data,row=[+group,seats,+!!host,+!!rematch,0,0,0,0];
    owner.rounds.push(row);
    if(owner.rounds.length>12)owner.rounds.shift();
    let waitingSince;
    const current=()=>active && data===owner && owner.rounds.at(-1)===row;
    const save=()=>{dirty=true;flush();};
    save();
    return {
      agreed(){
        if(!current() || row[4])return;
        row[4]=1;save();
      },
      waiting(on){
        if(!current() || !!on===!!row[7])return;
        row[7]=+!!on;
        if(on)waitingSince=performance.now();
        else{
          row[5]++;
          row[6]=Math.max(row[6],number(Math.round(performance.now()-waitingSince)));
        }
        save();
      }
    };
  }
  function acceptJoin({tag,ms,ok,answered,rtc,relayed}){
    if(!active)return;
    const record=[tag,ms,ok];
    if(ok && relayed)record.push(2);
    if(!ok && answered)record.push(3);
    data.joins.push(record);
    if(data.joins.length>30)data.joins.shift();
    dirty=true;flush();
    if(ok && rtc?.getStats)readRoute(rtc,record,data);
  }
  function page(){
    if(group && review.open)return 3;
    if(group?film.open:!film.hidden&&!dialog.open)return 2;
    if(screen.hidden||dialog.open||group&&result.open)return -1;
    return group?1:0;
  }
  function sample(now){
    if(!active)return;
    const next=document.hidden?-1:page();
    if(next>=0&&prior===next&&now>at){
      const dt=now-at,f=data.frames[next];
      f.bins[Math.min(bins-1,Math.round(dt*10))]++;
      f.ms+=dt;
      if(dt>50)f.long++;
      dirty=true;
    }
    if(next<0&&prior>=0)flush();
    prior=next;at=now;
    frame=requestAnimationFrame(sample);
  }
  function begin(){
    if(active)return;
    try{active=sessionStorage.df3Meter==='1';}catch{}
    if(!active)return;
    data=read();prior=-1;
    globalThis.df3AcceptJoin=acceptJoin;
    globalThis.df3TrackRound=trackRound;
    for(const result of globalThis.df3EarlyJoins||[])acceptJoin(result);
    delete globalThis.df3EarlyJoins;
    frame=requestAnimationFrame(sample);
  }
  addEventListener('pagehide',()=>{
    globalThis.df3FinishJoin?.(false);
    active=false;delete globalThis.df3AcceptJoin;delete globalThis.df3TrackRound;
    cancelAnimationFrame(frame);flush();
  });
  document.addEventListener('visibilitychange',()=>{prior=-1;if(document.hidden)flush();});
  addEventListener('pageshow',begin);
  begin();
})();
