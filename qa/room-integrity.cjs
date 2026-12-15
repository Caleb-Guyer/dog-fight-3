'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {EventEmitter}=require('node:events');
global.window=globalThis;
for(const f of ['engine','roster','online','pack-battle','pack-room'])require('../docs/'+f+'.js');
const {PackRoom,PackRollback,confirmedStamp}=DogPack;
const seats=['pip','otis','noodle','clover'].map((dog,id)=>({dog,id,name:'Dog '+id}));
function fixture(size=2){
  let note='',frame=0;
  const r=new PackRoom({start(){},lobby(room,message){note=message;},confirmed:()=>frame},seats[0]);
  r.host=true;r.canCheck=true;r.begin(seats.slice(0,size),'viaduct',19);
  return {r,note:()=>note,advance:()=>frame++};
}
test('generated six-character codes route from either lobby and legacy links take priority',()=>{
  for(let i=0;i<100;i++){
    for(const kind of ['duel','group']){
      const code=DogOnline.roomCode(kind);
      assert.equal(code.length,6);
      assert.deepEqual(DogOnline.invitation(code.toLowerCase()),{kind,code});
    }
  }
  assert.equal(DogOnline.invitation('pack.html?room=D23234').kind,'group');
  assert.equal(DogOnline.invitation('https://example.org/index.html#room/GBC234').kind,'duel');
  assert.equal(DogOnline.invitation('QUCKAE','duel').kind,'group');
  assert.equal(DogOnline.invitation('X'),null);
});
test('quickplay tries a fifth room and returns a working invite option after the eighth busy host',()=>{
  let status='',p;
  const r=new PackRoom({status:s=>status=s,lobby(){}},seats[0],()=>{
    p=new EventEmitter();p.destroy=()=>{};p.connect=()=>new EventEmitter();return p;
  });
  try{
    r.open('quick');
    for(let i=0;i<8;i++){
      assert.equal(r.code,'QUCKA'+'ABCDEFGH'[i]);
      p.emit('error',{type:'unavailable-id'});p.emit('open');r.link.emit('data',['busy','Room full']);
    }
    assert.equal(r.phase,'idle');assert.match(status,/8 Quickplay rooms.*Create a room/);
  }finally{r.close();}
});
test('pulse traffic cannot strand a stalled room, including while waiting on a final KO',t=>{
  t.mock.timers.enable({apis:['Date']});
  for(const finishing of [false,true]){
    const {r,note,advance}=fixture();
    if(finishing)r.reportFinish(1,32);
    advance();r.checkProgress();
    t.mock.timers.tick(12000);r.checkProgress();assert.equal(r.phase,'fight');
    if(finishing)advance();
    t.mock.timers.tick(4000);r.checkProgress();assert.equal(r.phase,'lobby');
    assert.match(note(),finishing?/confirm the finish/:/inputs stopped/);
    assert(r.seats.every(s=>!s.ready));
  }
});
test('reports compare the same confirmed frame, reject conflicting state, ignore stale rounds and clear on rematch',()=>{
  const {r,note}=fixture(4);
  for(const id of [3,0,2,1])r.message(id,['state',19,120,332]);
  assert.equal(r.stateReports.size,0);
  r.reportState(240,700);r.message(1,['state',18,240,200]);assert.equal(r.phase,'fight');
  r.message(1,['state',19,240,200]);assert.equal(r.phase,'lobby');assert.match(note(),/out of sync/);
  r.begin(seats,'garden',29);assert.equal(r.stateReports.size,0);
  r.reportFinish(0,3);
  for(const id of [1,2,3])r.message(id,['finish',29,0,id===3?4:3]);
  assert.equal(r.phase,'lobby');assert.match(note(),/results differed/);
});
test('identical confirmed results allow a rematch while removals are restricted to lobby hosts',()=>{
  const {r}=fixture();r.reportFinish(1,36);r.message(1,['finish',19,1,36]);
  assert.equal(r.phase,'results');let sent;
  r.peers.set(1,{open:true,send:m=>sent=m,close(){},ticket:'one'});
  r.removeGuest(1);assert.equal(r.seats.length,2);
  r.back();r.seats[0].ready=true;r.removeGuest(1);
  assert.deepEqual(sent,['removed']);assert.equal(r.seats.length,1);assert(!r.seats[0].ready);
});
test('a rollback checkpoint samples confirmed frames independently of per-seat prediction or player names',()=>{
  const a=new PackRollback(seats,'foundry',44,0,()=>{});
  const b=new PackRollback(seats.map(s=>({...s,name:''})),'foundry',44,2,()=>{});
  const stamps=[[],[]];
  for(const [i,n] of [a,b].entries())n.onCheck=(f,v)=>stamps[i].push([f,v]);
  const inputs=i=>({...DogFight.idleInput,x:i===1?1:0,attack:i===0});
  for(let t=0;t<250;t++){
    for(const n of [a,b]){
      const delay=n===a?4:0;
      if(t>=delay)for(const i of [3,2,1,0])if(i!==n.mine)n.receive(i,t-delay,DogOnline.pack(inputs(i),true));
      n.tick(inputs(n.mine));
    }
  }
  assert.deepEqual(stamps[0],stamps[1]);assert.deepEqual(stamps[0].map(s=>s[0]),[120,240]);
  const before=confirmedStamp(a.known);a.known.dogs[1].damage+=1;
  assert.notEqual(confirmedStamp(a.known),before);
});

test('slow guest routes warn the full lobby without changing a vote, seat or ready timer',()=>{
  const sent=[],warnings=[],room=new PackRoom({delay:b=>warnings.push(b)},seats[0]);
  room.phase='lobby';room.host=true;room.deadline=1200;
  function guest(id){
    const link={send:msg=>sent.push([id,...msg]),open:true};
    room.peers.set(id,link);return link;
  }
  const a=guest(1),b=guest(2);
  function sample(c,ms){
    room.probe(c,5);room.measure(c,c.pulse-1,950);room.measure(c,c.pulse,5+ms);room.measure(c,c.pulse,900);
  }
  sample(a,260);sample(a,60);sample(a,80);
  assert.deepEqual(warnings,[]);
  sample(a,80);sample(b,80);sample(b,80);
  assert.deepEqual(warnings,[true]);
  assert.deepEqual(sent.filter(msg=>msg[1]==='delay'),[[1,'delay',true],[2,'delay',true]]);
  assert.equal(room.deadline,1200);
  room.peers.delete(2);room.updateDelay();assert.deepEqual(warnings,[true,false]);
  sample(a,150);sample(a,150);sample(a,130);assert(room.slow);sample(a,80);
  assert.deepEqual(warnings,[true,false,true,false]);
  room.phase='fight';sample(a,400);sample(a,400);assert(!room.slow);
});

test('a departure behind a half-second of queued traffic drains after the menu is available',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let closed=false,departed=false;
  const guest=new PackRoom({},seats[1]);
  guest.peer={destroy(){closed=true;}};
  guest.host=false;guest.round=152;guest.phase='fight';guest.canReturn=true;
  guest.link={open:true,send:msg=>setTimeout(()=>{if(!closed)departed=msg;},510)};
  guest.leave();assert.equal(guest.phase,'idle');
  t.mock.timers.tick(510);assert.deepEqual(departed,['depart',152]);assert(!closed);
  t.mock.timers.tick(1500);assert(closed);
});
