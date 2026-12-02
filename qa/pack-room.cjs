'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const f of ['engine','roster','online','pack-battle','pack-room'])require('../docs/'+f+'.js');
const {PackBattle,PackRollback,PackRoom,roster,stages,cleanName}=DogPack;
const seats=['fern','otis','noodle','clover'].map((dog,id)=>({dog,id,name:'Dog '+id,ready:false}));
const empty=DogFight.idleInput;
test('every seat can move independently and simultaneous last stocks resolve on all large maps',()=>{
  for(const stage of Object.keys(stages)){
    const w=new PackBattle(seats,stage,37),x=w.dogs.map(f=>f.x);
    for(let t=0;t<20;t++)w.frame(seats.map((s,i)=>({...empty,x:i%2?1:-1})));
    w.dogs.forEach((f,i)=>assert.ok((f.x-x[i])*(i%2?1:-1)>5));
    w.dogs[0].stocks=w.dogs[2].stocks=1;w.knockouts([w.dogs[0],w.dogs[2]]);
    assert.deepEqual(w.opponents(w.dogs[1]).map(f=>f.index),[3]);
    w.frame(seats.map(()=>empty));w.dogs[1].stocks=w.dogs[3].stocks=1;w.knockouts([w.dogs[1],w.dogs[3]]);
    assert.equal(w.end,-1);
  }
});
test('Fern and Otis have eight distinct specials and different recovery paths',()=>{
  const ids=new Set(),returns=[];
  for(const [i,s] of seats.slice(0,2).entries()){
    for(const side of ['neutral','forward','down','up']){
      const w=new PackBattle(seats,'foundry',7),f=w.dogs[i];f.ground=-1;
      w.special(f,{airSide:side,face:1});ids.add(f.attack.moveId);assert(f.attack.active>0);
      if(side==='up')returns.push([f.vx,f.vy]);
    }
  }
  assert.equal(ids.size,8);assert(returns[0][0]>returns[1][0]);assert(returns[1][1]<returns[0][1]);
  assert.equal(cleanName('  <Fern>  '),'Fern');assert.equal(Object.keys(roster).length,6);
});
test('four independent rollback clients converge on the uninterrupted simulation after late and uneven inputs',()=>{
  const baseline=new PackBattle(seats,'viaduct',39),mail=[];
  const clients=seats.map((_,seat)=>new PackRollback(seats,'viaduct',39,seat,(frame,v)=>{
    for(let i=0;i<4;i++)if(i!==seat)mail.push({at:frame+1+(seat+i)%5,i,seat,frame,v});
  }));
  for(let n=0;n<380;n++){
    for(const m of mail.filter(m=>m.at===n))assert(clients[m.i].receive(m.seat,m.frame,m.v));
    const inputs=seats.map((_,i)=>({...empty,x:(n+i*40)%140<70?1:-1,jump:n%71===i,attack:n%17===i,special:n%43===i,y:n%100<30?-1:0}));
    for(let i=0;i<4;i++)assert(clients[i].tick(inputs[i]));
    baseline.frame(inputs.map(x=>DogOnline.unpack(DogOnline.pack(x,true))));
  }
  for(const m of mail.filter(m=>m.at>=380))assert(clients[m.i].receive(m.seat,m.frame,m.v));
  for(const c of clients){c.confirm();assert.equal(c.confirmed,380);
    for(const w of [c.known,c.world])assert.deepEqual(w.dogs,baseline.dogs);}
});
test('a connection cannot trigger a fight, ready cancels, all ready starts, or host gets ten seconds',t=>{
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const starts=[],events={start:(...v)=>starts.push(v),status(){},lobby(){}};
  const r=new PackRoom(events,seats[0]);r.host=true;r.phase='lobby';r.seats=structuredClone(seats);
  r.message(3,['ready',true]);t.mock.timers.tick(12000);assert.equal(starts.length,0);
  r.ready();t.mock.timers.tick(9999);assert.equal(starts.length,0);r.ready();t.mock.timers.tick(10001);assert.equal(starts.length,0);
  r.ready();r.message(1,['pick',{...seats[1],dog:'pip'}]);t.mock.timers.tick(10000);assert.equal(starts.length,0);
  r.ready();t.mock.timers.tick(10000);assert.equal(starts.length,1);
  r.back();for(const i of [2,0,1,3])r.message(i,['ready',true]);assert.equal(starts.length,2);
  r.back();r.seats=r.seats.slice(0,1);r.ready();t.mock.timers.tick(11000);assert.equal(starts.length,2);
});

test('reselecting the same fighter leaves a running countdown intact',t=>{
  t.mock.timers.enable({apis:['setTimeout','Date']});
  let starts=0;
  const r=new PackRoom({start:()=>starts++,status(){},lobby(){}},seats[0]);
  r.host=true;r.phase='lobby';r.seats=structuredClone(seats);
  r.ready();const deadline=r.deadline;t.mock.timers.tick(3500);
  r.pick(seats[0]);r.message(1,['pick',seats[1]]);r.voteStage(r.stage);
  assert.equal(r.deadline,deadline);t.mock.timers.tick(6500);assert.equal(starts,1);
});
test('a guest retries its lobby invite once when the data channel drops and ignores stale events',()=>{
  const {EventEmitter}=require('node:events');
  let connects=0;const peers=[];
  const makePeer=()=>{const p=new EventEmitter();p.destroy=()=>{};p.connect=()=>{connects++;const c=new EventEmitter();c.open=true;c.send=()=>{};c.close=()=>{};return c;};peers.push(p);return p;};
  const r=new PackRoom({status(){},lobby(){}},seats[2],makePeer),ticket=r.ticket;
  try{
    r.open('join','ABC234');peers[0].emit('open');const original=r.link;
    original.emit('data',['welcome',1,4]);original.emit('close');original.emit('error',new Error('old connection'));
    assert.equal(r.phase,'connecting');assert.equal(r.code,'ABC234');assert.equal(peers.length,2);assert.equal(r.ticket,ticket);
    peers[1].emit('open');assert.equal(connects,2);r.link.emit('data',['welcome',1,4]);
    r.link.emit('data',['lobby',seats,'signal',0]);assert.equal(r.phase,'lobby');assert.equal(r.stage,'signal');
  }finally{r.close();}
});

test('ballots use the player count, a single vote per seat, and one host draw at start',()=>{
  const {onlineStageIds,resolveStage}=DogPack;
  const two=onlineStageIds(2),four=onlineStageIds(4);
  assert.equal(two.length,8);assert.deepEqual(four,Object.keys(stages));
  const r=new PackRoom({lobby(){},start(){},status(){}},seats[0]);
  r.host=true;r.phase='lobby';r.seats=structuredClone(seats.slice(0,2));
  r.message(1,['vote','canal']);r.message(1,['vote','picnic']);
  assert.equal(resolveStage(r.seats,()=>0),'picnic');
  r.voteStage('canal');
  assert.deepEqual(new Set([0,.99].map(v=>resolveStage(r.seats,()=>v))),new Set(['picnic','canal']));
  r.seats.push({...seats[2]});r.publish();
  assert.deepEqual(r.seats.map(s=>s.vote),[null,null,null]);
  r.message(1,['vote','canal']);assert.equal(r.seats[1].vote,null);
  r.message(1,['vote','signal']);r.message(1,['ready',true]);r.message(1,['vote','foundry']);
  assert.equal(r.seats[1].vote,'signal');
  for(const n of [2,3,4]){
    const players=seats.slice(0,n).map(s=>({...s,vote:'random'})),pool=onlineStageIds(n);
    assert.deepEqual(pool.map((id,i)=>resolveStage(players,()=>(i+.5)/pool.length)),pool);
  }
  for(const id of Object.keys(DogFight.arenas)){
    const world=new PackBattle(seats.slice(0,2),id,7);
    assert.equal(world.stage,id);assert.equal(world.layout,null);
    world.frame([empty,empty]);assert.deepEqual(world.terrain,DogFight.platforms(id,world.time));
    assert.throws(()=>new PackBattle(seats,id,7),RangeError);
  }
});
test('large stages have safe spawn decks, a real furnace gap, and rollback-safe counter-moving lifts',()=>{
  for(const id of Object.keys(stages)){
    const world=new PackBattle(seats,id,37);
    for(const f of world.dogs){const p=world.terrain[f.ground];assert(!p.thin&&p.x1<f.x&&f.x<p.x2);assert.equal(f.y,p.y);}
  }
  const roofs=stages.foundry.terrain.filter(p=>!p.thin);assert.equal(roofs.length,2);assert(roofs[1].x1-roofs[0].x2>90);
  const w=new PackBattle(seats,'signal',83),other=new PackBattle(seats,'signal',83);
  const rider=w.dogs[0],lift=w.terrain[1];Object.assign(rider,{ground:1,x:(lift.x1+lift.x2)/2,y:lift.y});
  let highest=Infinity,lowest=-Infinity;
  for(let n=0;n<440;n++){
    w.frame(seats.map(()=>empty));assert.equal(rider.ground,1);assert.equal(rider.y,w.terrain[1].y);
    assert(Math.abs(w.terrain[1].y+w.terrain[2].y-750)<1e-8);
    highest=Math.min(highest,rider.y);lowest=Math.max(lowest,rider.y);
    if(n===235)other.copyFightFrom(w);
    else if(n>235){other.frame(seats.map(()=>empty));assert.deepEqual(other.terrain,w.terrain);assert.equal(other.dogs[0].y,rider.y);}
  }
  assert(lowest-highest>110);assert.equal(stages.signal.terrain[1].y,375);
});
test('camera holds a dead zone, eases back after a knockout, and frames recoverable fighters',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  const w=new PackBattle(seats,'viaduct',83),frame=t=>({...DogPack.cameraFrame(w,1200,680,t)});
  const first=frame(0);w.dogs.forEach(f=>f.x+=3);assert.equal(frame(16).x,first.x);
  Object.assign(w.dogs[2],{x:0,y:615});Object.assign(w.dogs[3],{x:1580,y:510});
  const wide=frame(32);for(const f of w.dogs)assert(Math.abs(f.x-wide.x)*wide.z<600);
  w.dogs[2].absent=true;w.dogs[3].stockLift={};
  const next=frame(48);assert(next.z>=wide.z&&next.z<wide.z*1.15);
  let last;for(let i=1;i<180;i++)last=frame(48+i*16.66);
  assert(last.z>wide.z*1.3);
  const phone=DogPack.cameraFrame(w,390,844,3500);
  assert(w.dogs.slice(0,2).every(f=>Math.abs(f.x-phone.x)*phone.z<195));
});

function lineUpAtEdge(w,indices,edge){
  for(const i of indices)Object.assign(w.dogs[i],{x:edge.x+(edge.left?-14:14),y:edge.y+23,
    ground:-1,vy:20,ledgeLock:0,respawning:0,jumps:0,usedDodge:true,usedUp:true});
}
test('a crowded ledge gives every seat a chance, and only the catcher refreshes recovery',()=>{
  for(const count of [3,4]){
    const wins=Array(count).fill(0);
    for(let i=1;i<=128;i++){
      const w=new PackBattle(seats.slice(0,count),'foundry',Math.imul(i,2654435761)>>>0);
      const indices=w.dogs.map(f=>f.index),p=w.terrain[0],events=[];
      lineUpAtEdge(w,indices,{x:p.x2,y:p.y,left:false});w.emit=n=>events.push(n);
      w.frame(indices.map(()=>empty));
      assert.equal(events.filter(n=>n==='ledge').length,1);assert(!events.includes('ledgeTrump'));
      const winner=w.dogs.find(f=>f.ledge);wins[winner.index]++;assert.equal(winner.jumps,2);
      for(const f of w.dogs.filter(f=>f!==winner)){
        assert.equal(f.jumps,0);assert(f.usedDodge&&f.usedUp&&f.ledgeLock>0);
        assert.equal(f.ledgeCatches,0);assert.equal(f.ledgeTrump,null);
      }
    }
    assert(wins.every(n=>n>=20),'seat distribution '+wins);
  }
});
test('both furnace lips settle independently and a waiting defender is displaced only once',()=>{
  const world=new PackBattle(seats,'foundry',45);
  const [a,b]=world.terrain,edges=[{x:a.x2,y:a.y,index:0,left:false},{x:b.x1,y:b.y,index:1,left:true}];
  lineUpAtEdge(world,[0,2],edges[0]);lineUpAtEdge(world,[1,3],edges[1]);world.frame(seats.map(()=>empty));
  for(const edge of edges)assert.equal(world.dogs.filter(f=>f.ledge?.index===edge.index).length,1);
  const w=new PackBattle(seats,'foundry',63),[holder,...others]=w.dogs,edge=edges[0];
  w.hangLedge(holder,edge);lineUpAtEdge(w,[1,2,3],edge);const bumped=[];
  w.emit=(n,e)=>{if(n==='ledgeTrump')bumped.push(e.target.index);};
  w.frame(seats.map(()=>empty));assert.deepEqual(bumped,[0]);assert(holder.ledgeTrump);
  const next=others.find(f=>f.ledge);assert(next);assert.equal(next.ledgeCatches,1);
  const misses=others.filter(f=>f!==next);
  for(const f of misses)assert.equal(f.ledgeCatches,0);
  for(let i=0;i<8;i++)w.frame(seats.map(()=>empty));
  assert.deepEqual(bumped,[0]);
});
test('late inputs rewind a four-way catch to the same winner and remaining recovery resources',()=>{
  const baseline=new PackBattle(seats,'foundry',310),mail=[];
  const clients=seats.map((_,i)=>new PackRollback(seats,'foundry',310,i,(frame,v)=>{
    for(let j=0;j<4;j++)if(j!==i)mail.push({at:frame+1+(i+j)%4,j,i,frame,v});
  }));
  for(const w of [baseline,...clients.flatMap(c=>[c.world,c.known])]){
    const p=w.terrain[0];lineUpAtEdge(w,[0,1,2,3],{x:p.x2,y:p.y,left:false});
  }
  const deliver=m=>assert(clients[m.j].receive(m.i,m.frame,m.v));
  for(let frame=0;frame<45;frame++){
    mail.filter(m=>m.at===frame).forEach(deliver);
    const inputs=seats.map((s,i)=>({...empty,y:frame===0&&i===2?1:0,x:frame>12?(i%2?1:-1):0,jump:frame===22&&i===2}));
    baseline.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    for(const [i,c] of clients.entries())assert(c.tick(inputs[i]));
  }
  mail.filter(m=>m.at>=45).forEach(deliver);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,45);
    for(const w of [c.world,c.known]){assert.deepEqual(w.dogs,baseline.dogs);assert.equal(w.random.state,baseline.random.state);}}
});
test('all six fighters can take the inside ledge or recover after a real bump from either roof',()=>{
  require('../docs/pack-ledge.js');
  for(const dog of Object.keys(roster))for(const role of ['take','escape'])for(const roof of [0,1]){
    const others=Object.keys(roster).filter(id=>id!==dog);
    const w=new PackBattle([dog,...others.slice(0,2)].map(dog=>({dog})),'foundry',581,1);
    const d=new DogPack.FoundryPractice(w,role,roof),f=w.dogs[0],events=[];
    if(role==='escape'){assert(f.ledge);d.step(w,empty);assert(f.ledgeTrump&&w.dogs[1].ledge);}
    w.emit=name=>events.push(name);let outcome='';
    for(let i=0;i<480&&!outcome;i++)outcome=d.step(w,{...empty,x:role==='take'?d.inward:-d.inward,jump:role==='take'?!!f.ledge:i===13});
    assert.equal(outcome,'clear',[dog,role,roof,d.frames].join(' '));
    if(role==='take')assert(d.caught&&events.includes('ledgeTrump'));
  }
  const w=new PackBattle(seats.slice(0,3),'foundry',581,1),d=new DogPack.FoundryPractice(w,'take',0);
  let outcome='';for(let i=0;i<480&&!outcome;i++)outcome=d.step(w,empty);
  assert.equal(outcome,'fall');
});
