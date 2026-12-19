'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../docs/help.timing.js'),'utf8');
const key='df3Times.abcdef00';
const online=fs.readFileSync(require.resolve('../docs/online.js'),'utf8');
function rig(group,mode='1',order='timer-first'){
  const ids=group?['arena','film','break','result','stock-review','room','entry','select','join-form']:
    ['match','dialog','dispatch-story','online-review','online-wait','online-actions','online-join-form'];
  const events={},on=(k,fn)=>{
    const previous=events[k];
    events[k]=previous?(...args)=>{previous(...args);fn(...args);}:fn;
  },el=Object.fromEntries(ids.map(id=>[id,{hidden:true,open:false,addEventListener:on}]));
  el[group?'code':'online-code']={value:group?'G23456':'D23456',dataset:{}};
  const sessionStorage={df3Meter:mode,getItem(k){return this[k]??null;},setItem(k,v){this[k]=v;}},document={documentElement:{dataset:{build:'abcdef00'}},getElementById:id=>el[id],addEventListener:on};
  let now=0,seq=0;
  const frames=new Map(),timers=new Map();
  const ctx={DogFight:{},document,URL,URLSearchParams,location:{search:'',hash:''},performance:{now:()=>now},sessionStorage,
    requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},cancelAnimationFrame:id=>frames.delete(id),
    setTimeout:(fn,ms)=>{timers.set(++seq,{fn,at:now+ms});return seq;},clearTimeout:id=>timers.delete(id),addEventListener:on};
  ctx.window=ctx;
  const load=()=>vm.runInNewContext(src,ctx);
  if(order==='timer-first')load();
  vm.runInNewContext(online,ctx);
  if(order==='room-first')load();
  return {ctx,document,events,el,sessionStorage,load,step(ms){
    now+=ms;
    for(const [id,timer] of [...timers])if(timer.at<=now&&timers.delete(id))timer.fn();
    for(const [id,fn] of [...frames])if(frames.delete(id))fn(now);
  },read(){return JSON.parse(sessionStorage[key]);}};
}
test('a hidden tab, pause and the gap on returning are excluded from frame readings',()=>{
  const {document,events,el,step,read}=rig(false);
  el.match.hidden=false;step(2);step(16.7);step(16.7);
  document.hidden=true;events.visibilitychange();step(4000);
  document.hidden=false;events.visibilitychange();step(2000);step(60);
  el.dialog.open=true;step(200);step(400);el.dialog.open=false;step(90);step(16.7);events.pagehide();
  const f=read().frames[0];
  assert.equal(f.bins[167],3);assert.equal(f.long,1);assert.equal(f.bins[600],1);
  assert.equal(f.bins.reduce((n,b)=>n+b),4);assert.equal(Math.round(f.ms*10),1101);
});
test('closed join, actual lobby and separate stock review with no code in the log',()=>{
  const {el,events,read,step,sessionStorage}=rig(true);
  el.select.hidden=false;el.room.textContent='G23456';events.submit();
  step(15);el.entry.hidden=false;step(70);el.entry.hidden=true;events.submit();
  step(300);el.room.hidden=false;step(180);
  el.arena.hidden=false;step(16);step(20);
  el['stock-review'].open=true;step(17);step(21);events.pagehide();
  assert.deepEqual(read().joins,[[1,85,false],[1,480,true]]);
  assert.equal(read().frames[1].ms,20);assert.equal(read().frames[3].ms,21);
  assert(!sessionStorage[key].includes('G23456'));
});
test('a disabled meter saves nothing and clearing the tab before browser Back cannot revive an old run',()=>{
  const off=rig(false,'0');off.el.match.hidden=false;off.step(10);off.step(19);off.events.pagehide();
  assert.equal(off.sessionStorage[key],undefined);
  const t=rig(false);t.el.match.hidden=false;t.step(0);t.step(20);t.events.pagehide();
  delete t.sessionStorage[key];t.events.pageshow();t.step(300);t.step(21);t.events.pagehide();
  assert.equal(t.read().frames[0].ms,21);
});

function rtc(local,remote,ready=true){
  return {getStats:async()=>new Map([
    ['channel',{type:'transport',selectedCandidatePairId:'active'}],
    ['stale',{type:'candidate-pair',localCandidateId:'relay',state:'succeeded'}],
    ['active',{type:'candidate-pair',state:ready?'succeeded':'waiting',localCandidateId:'here',remoteCandidateId:'there'}],
    ['here',{candidateType:local,address:'private-address'}],['there',{candidateType:remote,username:'private-username'}],
    ['relay',{candidateType:'relay',address:'other-address'}]
  ])};
}
test('only a selected path identifies the join and every identifier stays out of the report',async()=>{
  for(const [link,expected] of [[rtc('host','srflx'),1],[rtc('relay','prflx'),2],[rtc('host','relay'),2],
    [rtc('host',undefined),0],[rtc('relay','host',false),0],[{getStats:async()=>{throw Error('unavailable');}},0]]){
    const {el,ctx,events,step,read,sessionStorage}=rig(true);
    el.select.hidden=false;events.submit();
    ctx.df3TimeJoin({peerConnection:link});step(5);el.room.hidden=false;step(11);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(read().joins[0],expected?[1,16,true,expected]:[1,16,true]);
    assert(!/private|other-address|username|candidate|here|there/.test(sessionStorage[key]));
  }
});
test('retries use the final connection, late readings cannot revive deleted logs, and measuring is optional',async()=>{
  const t=rig(true);
  t.el.select.hidden=false;t.events.submit();t.ctx.df3TimeJoin({peerConnection:rtc('host','relay')});
  t.ctx.df3TimeJoin({peerConnection:rtc('host','host')});t.el.room.hidden=false;t.step(30);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(t.read().joins,[[1,30,true,1]]);
  t.events.submit();t.ctx.df3TimeJoin({peerConnection:rtc('host','relay')});t.step(42);
  t.events.pagehide();delete t.sessionStorage[key];t.events.pageshow();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(t.sessionStorage[key],undefined);
  assert.equal(rig(false,'0').ctx.df3TimeJoin,undefined);
});
test('distinguish a prefilled Duel invite from a code, keeping only a host response on failure',()=>{
  const {ctx,events,el,step,read,sessionStorage}=rig(false);
  ctx.location.hash='#room/D23456';el['online-code'].value='D23456';
  events.submit();ctx.df3TimeJoin({hostAnswered:true});step(100);el['online-actions'].hidden=false;step(500);
  el['online-code'].value='D54327';events.submit();step(1620);
  assert.deepEqual(read().joins,[[3,600,false,3],[0,1620,false]]);
  assert(!/D23456|D54327/.test(sessionStorage[key]));
});

const turn=()=>new Promise(resolve=>setImmediate(resolve));
test('the optional module can arrive after admission and still get the correct time and route',async()=>{
  for(const viaLink of [true,false]){
    const t=rig(true,'1','delayed');
    t.step(84);
    if(viaLink)t.ctx.DogOnline.timeGroupInvite();else t.events.submit();
    t.ctx.df3TimeJoin({peerConnection:rtc('relay','relay')});
    t.step(43);t.el.room.hidden=false;t.el.select.hidden=false;t.step(35);
    t.step(900);
    t.load();await turn();
    assert.deepEqual(t.read().joins,[[viaLink?2:1,viaLink?162:78,true,2]]);
    assert.equal(t.ctx.df3EarlyJoins,undefined);
  }
});
test('selection may follow admission. Retries stop on success, after three samples or at pagehide',async()=>{
  for(const outcome of ['eventual','unknown','hidden']){
    const t=rig(false,'1','room-first');let count=0;
    t.events.submit();
    t.ctx.df3TimeJoin({peerConnection:{getStats:async()=>++count===3&&outcome==='eventual'?rtc('relay','host').getStats():new Map()}});
    t.el['online-review'].hidden=t.el['online-wait'].hidden=false;
    t.step(19);await turn();
    if(outcome==='hidden')t.events.pagehide();
    for(const delta of [125,375,3500]){t.step(delta);await turn();}
    assert.equal(count,outcome==='hidden'?1:3);
    assert.deepEqual(t.read().joins,[outcome==='eventual'?[0,19,true,2]:[0,19,true]]);
  }
});
test('the page handing off a room link or refusing an invalid code does not report a failed guest',()=>{
  for(const group of [false,true]){
    const t=rig(group);
    const field=t.el[group?'code':'online-code'];
    for(const code of ['oops',group?'D23456':'G23456']){
      field.value=code;t.events.submit();t.step(1800);
    }
    t.events.pagehide();
    assert.equal(t.sessionStorage[key],undefined);
  }
});

test('match readings distinguish rematches and waits without recording room data',()=>{
  const t=rig(true),begin=t.ctx.df3TrackRound;
  const first=begin(4,false,false);
  first.waiting(true);t.step(320);first.waiting(true);t.step(1600);first.waiting(false);
  first.agreed();first.agreed();
  assert.deepEqual(t.read().rounds,[[1,4,0,0,1,1,1920,0]]);
  const second=begin(4,false,true);
  first.waiting(true);second.waiting(true);
  assert.deepEqual(t.read().rounds[1],[1,4,0,1,0,0,0,1]);
  t.step(180);second.waiting(false);second.agreed();
  assert.deepEqual(t.read().rounds[1],[1,4,0,1,1,1,180,0]);
  assert(!t.sessionStorage[key].includes('G23456'));
});
test('measurement is opt-in, bounded and cannot restore cleared rounds',()=>{
  assert.equal(rig(true,'0').ctx.df3TrackRound,undefined);
  const t=rig(false);
  for(let i=0;i<18;i++)t.ctx.df3TrackRound(2,true,i>0).agreed();
  const last=t.ctx.df3TrackRound(2,true,true);
  assert.equal(t.read().rounds.length,12);
  t.events.pagehide();delete t.sessionStorage[key];t.events.pageshow();
  last.agreed();assert.equal(t.sessionStorage[key],undefined);
  t.ctx.df3TrackRound(2,false,false);
  assert.deepEqual(t.read().rounds,[[0,2,0,0,0,0,0,0]]);
});
