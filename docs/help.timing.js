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
  function blank(){return {frames:names.map(()=>({bins:Array(bins).fill(0),ms:0,long:0})),joins:[]};}
  function read(){
    const data=blank();
    try{
      const old=JSON.parse(sessionStorage.getItem(key));
      for(const [i,f] of data.frames.entries()){
        const prev=old.frames[i];
        f.ms=Number.isFinite(prev.ms)&&prev.ms>=0&&prev.ms<1e9?prev.ms:0;f.long=number(prev.long);
        for(let b=0;b<bins;b++)f.bins[b]=number(prev.bins[b]);
      }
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
  const review=$('stock-review'),result=$('result'),lobby=group?$('room'):$('online-review');
  const entry=group?$('entry'):$('online-actions');
  let data,prior,at=0,dirty=false,active=false,frame,joining=null;
  function flush(){
    if(!dirty)return;
    try{sessionStorage.setItem(key,JSON.stringify(data));dirty=false;}catch{}
  }
  // Measure only the selected path at admission. Candidate addresses, IDs and
  // credentials stay out of storage. Do not infer a relay from its configuration.
  async function readRoute(rtc,record,owner){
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
    }catch{} // Older browsers can still time the join.
  }
  function finish(ok){
    if(!joining)return;
    const {tag,start,conn}=joining;
    const record=[tag,Math.round(performance.now()-start),ok];
    if(!ok && conn?.hostAnswered)record.push(3);
    data.joins.push(record);joining=null;
    if(ok && conn?.peerConnection?.getStats)readRoute(conn.peerConnection,record,data);
    if(data.joins.length>30)data.joins.shift();
    dirty=true;flush();
  }
  function page(){
    if(group && review.open)return 3;
    if(group?film.open:!film.hidden&&!dialog.open)return 2;
    if(screen.hidden||dialog.open||group&&result.open)return -1;
    return group?1:0;
  }
  function sample(now){
    if(!active)return;
    if(joining){
      if(!lobby.hidden && (group?!$('select').hidden:!$('online-wait').hidden))finish(true);
      else if(!entry.hidden && (joining.started || performance.now()-joining.start>1500))finish(false);
      else if(entry.hidden)joining.started=true;
    }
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
    globalThis.df3TimeJoin=conn=>{if(active&&joining)joining.conn=conn;};
    frame=requestAnimationFrame(sample);
  }
  $(group?'join-form':'online-join-form').addEventListener('submit',()=>{
    if(!active)return;
    const invite=!group && /^#room\//i.test(location.hash) &&
      location.hash.slice(6).toUpperCase()===$('online-code')?.value.trim().toUpperCase();
    finish(false);joining={tag:group?1:invite?3:0,start:performance.now()};
  },true);
  addEventListener('pagehide',()=>{active=false;delete globalThis.df3TimeJoin;cancelAnimationFrame(frame);finish(false);flush();});
  document.addEventListener('visibilitychange',()=>{prior=-1;if(document.hidden)flush();});
  addEventListener('pageshow',begin);
  begin();
  if(active&&group&&new URLSearchParams(location.search).has('room'))joining={tag:2,start:0};
})();
