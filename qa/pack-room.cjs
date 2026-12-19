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
    original.emit('data',['welcome',1,11]);original.emit('close');original.emit('error',new Error('old connection'));
    assert.equal(r.phase,'connecting');assert.equal(r.code,'ABC234');assert.equal(peers.length,2);assert.equal(r.ticket,ticket);
    peers[1].emit('open');assert.equal(connects,2);r.link.emit('data',['welcome',1,11]);
    r.link.emit('data',['lobby',seats,'signal',0]);assert.equal(r.phase,'lobby');assert.equal(r.stage,'signal');
  }finally{r.close();}
});

test('ballots use the player count, a single vote per seat, and one host draw at start',()=>{
  const {onlineStageIds,resolveStage}=DogPack;
  const two=onlineStageIds(2),four=onlineStageIds(4);
  assert.equal(two.length,10);assert.deepEqual(four,Object.keys(stages));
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
test('on Saltwind Wharf all six dogs can board, sail to the other pier, and catch a rival on either boat',()=>{
  const {PackBattle,roster}=DogPack;
  for(const dog of Object.keys(roster))for(const [from,to] of [[0,1],[1,0],[2,3],[3,2],[0,3]]){
    for(const phase of [0,105,217,350]){
      const w=new PackBattle([{dog},{dog:'pip'}],'wharf',341),[f,r]=w.dogs;
      for(let n=0;n<phase;n++)w.frame([empty,empty]);
      for(const [who,i] of [[f,from],[r,to]]){
        const p=w.terrain[i];Object.assign(who,{ground:i,x:(p.x1+p.x2)/2,y:p.y,vx:0,vy:0});
      }
      let boarded=false;
      for(let n=0;n<660 && !r.damage;n++){w.frame([w.cpuSeat(0),empty]);if(f.ground>=2)boarded=true;}
      assert(f.stocks===3 && r.damage>0,dog+' failed route '+from+' to '+to+' at '+phase);
      if(from<2 && to<2)assert(boarded);
    }
  }
});
test('four rollback peers carry riders horizontally and agree on a drop between the boats',()=>{
  const cast=seats.map(s=>({...s})),reference=new PackBattle(cast,'wharf',421),messages=[];
  let frame=0,changed=false;
  const clients=cast.map((_,i)=>new PackRollback(cast,'wharf',421,i,(n,input)=>{
    for(let j=0;j<4;j++)if(j!==i)messages.push({arrive:n+1+(i+j)%5,j,i,n,input});
  }));
  const worlds=[reference,...clients.flatMap(c=>[c.world,c.known])];
  for(const w of worlds)Object.assign(w.dogs[0],{ground:2,x:680,y:w.terrain[2].y});
  const deliver=until=>{
    while(messages.some(m=>m.arrive<=until)){
      const idx=messages.findIndex(m=>m.arrive<=until),[m]=messages.splice(idx,1);
      assert(clients[m.j].receive(m.i,m.n,m.input));
    }
  };
  for(frame=0;frame<208;frame++){
    deliver(frame);
    const inputs=cast.map((_,i)=>i===0 && frame>=94 && frame<111?{...empty,y:1}:empty);
    clients.forEach((c,i)=>assert(c.tick(inputs[i])));
    reference.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    if(frame===84)assert(reference.dogs[0].ground===2 && reference.dogs[0].x>773);
    if(frame===113)assert.equal(reference.dogs[0].ground,3);
    if(clients[1].world.dogs[0].ground!==reference.dogs[0].ground)changed=true;
  }
  deliver(Infinity);assert(changed);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,frame);
    for(const w of [c.known,c.world]){assert.deepEqual(w.terrain,reference.terrain);assert.deepEqual(w.dogs,reference.dogs);}}
  assert.deepEqual(stages.wharf.terrain,DogPack.wharfTerrain(0));
});
test('the follow camera keeps both ferry decks in play through a midchannel transfer',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  for(const [width,height,top,bottom] of [[390,844,49,155],[844,390,58,92],[1280,720,59,70]]){
    const w=new PackBattle(seats,'wharf',12);let previous;
    w.dogs.forEach((f,i)=>{
      const ground=i%2+2,p=w.terrain[ground];
      Object.assign(f,{ground,x:(p.x1+p.x2)/2+(i<2?-32:32),y:p.y});
    });
    for(let n=0;n<448;n++){
      w.frame(w.dogs.map((_,i)=>!i && n>=94 && n<=108?{...empty,y:1}:empty));
      const c=DogPack.cameraFrame(w,width,height,n*1000/60,1,bottom,false,top);
      for(const f of w.dogs){
        const x=width/2+(f.x-c.x)*c.z,feet=height/2+(f.y-c.y)*c.z;
        assert(x>=0 && x<=width && feet<=height-bottom && feet-f.stats.height*c.z>=top);
      }
      if(previous){
        assert(Math.hypot(previous.x-c.x,previous.y-c.y)*c.z<2);
        assert(Math.abs(1-previous.z/c.z)<.01);
      }
      previous={...c};
    }
  }
});

test('mixed rooms remove the wharf from votes and random draws then restore it when all peers support it',()=>{
  const r=new PackRoom({lobby(){},start(){},status(){}},seats[0]);
  r.host=true;r.phase='lobby';r.seats=structuredClone(seats);
  const peers=[1,2,3].map(i=>({open:true,wharf:true,send(){}}));
  peers.forEach((p,i)=>r.peers.set(i+1,p));r.publish();r.voteStage('wharf');assert.equal(r.seats[0].vote,'wharf');
  delete peers[1].wharf;r.publish();assert.equal(r.seats[0].vote,null);assert(!r.stagePool().includes('wharf'));
  r.message(1,['vote','wharf']);assert(!r.seats[1].vote);
  for(let i=0;i<20;i++)assert.notEqual(DogPack.resolveStage(r.seats,()=>i/20,undefined,r.stagePool()),'wharf');
  peers[1].wharf=true;r.publish();r.message(1,['vote','wharf']);assert.equal(r.seats[1].vote,'wharf');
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

test('aerial chases keep a landing in view above the HUD and mass respawns hold the last shot',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  for(const [width,height] of [[1280,700],[1440,390],[390,844]]){
    const w=new PackBattle(seats,'foundry',79),[left,right]=w.terrain;
    const frame=t=>({...DogPack.cameraFrame(w,width,height,t)});
    for(const [i,f] of w.dogs.entries())Object.assign(f,{x:(i%2?right.x1:left.x2)+(i%2?25:-25),y:100+i*6,ground:-1});
    const shot=frame(0),pixelY=y=>height/2+(y-shot.y)*shot.z;
    assert(pixelY(left.y)<height-Math.min(85,height*.17), 'lost the left landing behind the HUD');
    assert(pixelY(right.y)>0);assert(pixelY(Math.min(...w.dogs.map(f=>f.y-f.stats.height-33)))>=Math.min(48,height*.13)-1);
    for(const f of w.dogs)Object.assign(f,{stockLift:{},x:1200,y:230});
    for(let i=1;i<=75;i++){const hold=frame(i*16);assert.deepEqual([hold.x,hold.y,hold.z],[shot.x,shot.y,shot.z]);}
    w.dogs[0].stockLift=null;w.dogs[0].ground=1;w.dogs[0].y=right.y;
    const released=frame(1250);assert(Number.isFinite(released.z));assert(Math.abs(w.dogs[0].x-released.x)*released.z<width/2);
  }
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
  const saved=new PackBattle(seats.slice(0,3),'foundry',581,1),cage=new DogPack.FoundryPractice(saved,'take',0);
  for(let i=0;i<120&&!cage.onCage;i++)assert.equal(cage.step(saved,empty),'');
  assert(cage.onCage);assert.match(cage.cue,/cage toward the marked ledge/);
  const w=new PackBattle(seats.slice(0,3),'foundry',581,1),d=new DogPack.FoundryPractice(w,'take',1);
  let outcome='';for(let i=0;i<480&&!outcome;i++)outcome=d.step(w,empty);
  assert.equal(outcome,'fall');
});

function grabPairs(world,marks=[450,500,950,1000]){
  for(const [i,f] of world.dogs.entries())Object.assign(f,{x:marks[i],face:i%2?-1:1,invuln:0,respawning:0});
}
test('disjoint grabs coexist, genuine reciprocal grabs clash at their own position, and a third grab cannot steal a hold',()=>{
  const cast=Array(4).fill({dog:'pip'});
  for(const clash of [false,true]){
    const w=new PackBattle(cast,'viaduct',812);grabPairs(w);const log=[];
    w.emit=(type,e)=>{if(type==='grabClash')log.push([e.f.index,e.target.index,e.point.x]);};
    for(let i=0;i<18;i++)w.frame(cast.map((_,n)=>({...empty,grab:i===0&&(n%2===0||clash&&n===3)})));
    assert.equal(w.dogs[0].grip.target,1);
    if(clash){assert.deepEqual(log,[[2,3,975]]);assert.equal(w.dogs[2].grip,null);}
    else{assert.deepEqual(log,[]);assert.equal(w.dogs[2].grip.target,3);assert.notEqual(w.dogs[0].grip,w.dogs[2].grip);}
  }
  const w=new PackBattle(cast,'viaduct',812);grabPairs(w);
  for(let i=0;i<18;i++)w.frame(cast.map((_,n)=>({...empty,grab:i===0&&n===0})));
  const hold=w.dogs[1].grip;w.dogs[2].x=w.dogs[1].x+32;w.dogs[2].face=-1;
  for(let i=0;i<12;i++)w.frame(cast.map((_,n)=>({...empty,grab:i===0&&n===2})));
  assert.equal(w.dogs[1].grip,hold);assert.equal(w.dogs[2].grip,null);
});
test('a hit, mash escape or lost stock releases its own pair and the other holder can still throw',()=>{
  const cast=Array(4).fill({dog:'pip'});
  for(const end of ['hit','mash','ko'])for(const slot of [0,2]){
    const w=new PackBattle(cast,'viaduct',812),other=2-slot;grabPairs(w);const release=[];
    w.emit=(n,e)=>{if(n==='throwRelease')release.push([e.f.index,e.target.index]);};
    for(let i=0;i<20;i++)w.frame(cast.map((_,n)=>({...empty,grab:i===0&&n%2===0})));
    const remaining=w.dogs[other].grip;assert(w.dogs[slot].grip&&remaining);
    if(end==='hit')w.hit(w.dogs[slot],w.dogs[other+1],5,100,0,0,'jab',1,{x:w.dogs[slot].x,y:455});
    if(end==='ko')w.knockouts([w.dogs[slot+1]]);
    if(end==='mash'){
      for(let i=0;i<55&&w.dogs[slot].grip;i++)w.frame(cast.map((_,n)=>n===slot+1?{...empty,x:i%2?1:-1,attack:i%2===0}:empty));
    }
    assert.equal(w.dogs[slot].grip,null);assert.equal(w.dogs[slot+1].grip,null);
    assert.equal(w.dogs[other].grip,remaining);assert.equal(w.grapple,remaining);
    for(let i=0;i<55;i++)w.frame(cast.map((_,n)=>n===other?{...empty,y:-1}:empty));
    assert.deepEqual(release,[[other,other+1]]);assert.equal(w.grapple,null);
  }
});
test('the Viaduct exercise supports every dog and throw direction with two live holds',()=>{
  require('../docs/pack-grab.js');
  for(const dog of Object.keys(roster))for(const [dir,x,y] of [['forward',1,0],['back',-1,0],['up',0,-1],['down',0,1]]){
    const cast=[dog,...Object.keys(roster).filter(k=>k!==dog).slice(0,3)].map(dog=>({dog}));
    const w=new PackBattle(cast,'viaduct',17,1),drill=new DogPack.ViaductGrabs(w);
    let outcome='';for(let n=0;n<260&&!outcome;n++){
      const grip=w.dogs[0].grip;
      outcome=drill.step(w,{...empty,grab:n===0,attack:grip?.phase==='hold'&&!grip.pummelCount,
        x:grip?.pummelCount?x:0,y:grip?.pummelCount?y:0});
    }
    assert.equal(outcome,'clear',dog+' '+dir);
    assert(drill.paired&&drill.pummelled&&drill.otherReleased);assert.equal(drill.throwSide,dir);
  }
});
test('rollback repairs a predicted pair while preserving the other pair and both throws',()=>{
  const cast=Array(4).fill({dog:'pip'}),reference=new PackBattle(cast,'viaduct',875),mail=[];
  const clients=cast.map((_,i)=>new PackRollback(cast,'viaduct',875,i,(n,v)=>{
    for(let j=0;j<4;j++)if(i!==j)mail.push({at:n+1+(i+j)%5,j,i,n,v});
  }));
  for(const w of [reference,...clients.flatMap(c=>[c.known,c.world])])grabPairs(w);
  let pairs=false;const thrown=[];reference.emit=(n,e)=>{if(n==='throwRelease')thrown.push(e.f.index);};
  const deliver=m=>assert(clients[m.j].receive(m.i,m.n,m.v));
  for(let n=0;n<100;n++){
    mail.filter(m=>m.at===n).forEach(deliver);
    const inputs=cast.map((_,i)=>({...empty,grab:n===(i===2?1:0)&&i%2===0,attack:n===20&&i===0,
      y:n>38&&i===0?-1:0,x:n>53&&i===2?1:0,grabX:n>53&&i===2?1:0}));
    reference.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    pairs ||= !!(reference.dogs[0].grip&&reference.dogs[2].grip);
    clients.forEach((c,i)=>assert(c.tick(inputs[i])));
  }
  mail.filter(m=>m.at>=100).forEach(deliver);
  assert(pairs);assert.deepEqual(thrown,[0,2]);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,100);
    for(const w of [c.world,c.known]){assert.deepEqual(w.dogs,reference.dogs);assert.equal(w.random.state,reference.random.state);assert.equal(w.grapple,null);}}
});

test('a real hit pauses both participants for its exact duration while another fighter runs and jumps on time',()=>{
  for(const count of [3,4]){
    const cast=Array(count).fill({dog:'pip'}),make=()=>{
      const w=new PackBattle(cast,'viaduct',4);
      w.dogs.forEach((f,i)=>Object.assign(f,{x:[450,495,920,1270][i],face:i%2?-1:1,invuln:0,respawning:0}));
      return w;
    };
    const w=make(),control=make();let holds=0;
    for(let n=0;n<60;n++){
      const row=cast.map((_,i)=>i===0?{...empty,attack:n===22}:i===2?{...empty,x:1,jump:n===25}:empty);
      const f=w.dogs[0],old=f.attack?.time,frozen=f.contactTime>0;
      w.frame(row);control.frame(row.map((v,i)=>i===0?empty:v));
      assert.equal(w.hitStop,0);assert.equal(w.dogs[1].contactTime,f.contactTime);
      if(frozen){holds++;assert.equal(f.attack.time,old);}
      for(const field of ['x','y','vy','ground','jumpBuffer'])assert.equal(w.dogs[2][field],control.dogs[2][field]);
    }
    assert.equal(holds,2);assert(w.dogs[1].damage>0);assert.equal(w.dogs[1].lastContact.by,0);
  }
});
test('a projectile pauses its victim, and a local freeze follows a lift and accepts buffered jump',()=>{
  const cast=Array(4).fill({dog:'pip'}),w=new PackBattle(cast,'signal',32),[source,target,rider,other]=w.dogs;
  for(const f of w.dogs)f.invuln=0;
  assert(w.hit(target,source,9,190,4,0,'disc',1,{x:target.x,y:target.y-24}));
  assert(target.contactTime>0);assert.equal(source.contactTime,0);
  w.parry(other,source,1,{x:other.x,y:other.y-20},true);assert.equal(source.contactTime,0);assert.equal(other.contactTime,5/60);
  const deck=w.terrain[1];Object.assign(rider,{ground:1,x:(deck.x1+deck.x2)/2,y:deck.y});
  w.contactPause(3,rider,null);
  for(let t=0;t<3;t++){
    w.frame(cast.map((_,i)=>i===2?{...empty,jump:t===0}:empty));
    assert.equal(rider.y,w.terrain[1].y);assert.equal(rider.ground,1);
  }
  for(let t=0;t<8;t++)w.frame(cast.map(()=>empty));
  assert(rider.ground<0&&rider.vy<0);
});
test('directional hitstop movement and launch input match duel timing while the group stage keeps ticking',()=>{
  const cast=Array(4).fill({dog:'pip'}),group=new PackBattle(cast,'viaduct',773),duel=new PackBattle(cast.slice(0,2),'viaduct',773);
  for(const w of [group,duel]){
    const [a,b]=w.dogs;Object.assign(a,{x:500,invuln:0});Object.assign(b,{x:550,y:380,ground:-1,invuln:0,damage:90});
    w.hit(b,a,18,230,5,0,'heavy',1,{x:b.x,y:b.y-25});
  }
  const n=Math.round(duel.hitStop*60);assert(n>=6);let shifted=false;
  for(let i=0;i<n;i++){
    const row=[empty,{...empty,x:i%3===1?-1:0,y:i===n-1?-1:0},empty,empty];
    const previous=group.dogs[1].x;group.frame(row);duel.frame(row.slice(0,2));shifted ||=group.dogs[1].x!==previous;
    for(const key of ['x','y','vx','vy','stun'])assert.equal(group.dogs[1][key],duel.dogs[1][key]);
    assert.deepEqual(group.dogs[1].tumble,duel.dogs[1].tumble);
  }
  assert(shifted);assert(!group.dogs[1].tumble.pending);assert(group.time>duel.time);
});
test('the finishing pause waits for the last two surviving fighters',()=>{
  const cast=Array(4).fill({dog:'pip'});
  for(const survivors of [2,3,4]){
    const w=new PackBattle(cast,'viaduct',731,1);
    if(survivors<4)w.knockouts(w.dogs.slice(survivors));
    const [owner,target]=w.dogs;Object.assign(owner,{x:1400,y:490,invuln:0});
    Object.assign(target,{x:1440,y:470,ground:-1,damage:190,invuln:0});
    w.hit(target,owner,19,260,5,0,'heavy',1,{x:target.x,y:target.y-26});
    assert(target.tumble.threat);assert.equal(w.finalHitHold>0,survivors===2);
    for(let i=0;i<28;i++)w.frame(cast.map(()=>empty));assert.equal(w.finalHitHold,0);
  }
});
test('late hits and movement in the other lane converge on all four rollback clients',()=>{
  const cast=Array(4).fill({dog:'pip'}),w=new PackBattle(cast,'viaduct',4),mail=[];
  const clients=cast.map((_,i)=>new PackRollback(cast,'viaduct',4,i,(n,v)=>{
    for(let j=0;j<4;j++)if(i!==j)mail.push({at:n+1+(i+j)%5,j,i,n,v});
  }));
  for(const world of [w,...clients.flatMap(c=>[c.world,c.known])])grabPairs(world,[450,495,810,1000]);
  const deliver=m=>assert(clients[m.j].receive(m.i,m.n,m.v));let hits=0;
  w.emit=n=>{if(n==='hit')hits++;};
  for(let n=0;n<100;n++){
    mail.filter(m=>m.at===n).forEach(deliver);
    const row=cast.map((_,i)=>({...empty,attack:i===0&&n===22,x:i===3&&n<40?1:0,jump:i===2&&n===25}));
    w.frame(row.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));clients.forEach((c,i)=>assert(c.tick(row[i])));
  }
  mail.filter(m=>m.at>=100).forEach(deliver);assert(hits);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,100);for(const world of [c.known,c.world])assert.deepEqual(world.dogs,w.dogs);}
});
test('every rescuer can run through a real pummel and interrupt the throw; waiting lets the throw finish',()=>{
  require('../docs/pack-grab.js');
  for(const dog of Object.keys(roster))for(const attempt of [true,false]){
    const w=new PackBattle([dog,'brisket','noodle'].map(dog=>({dog})),'viaduct',581,1);
    const rescue=new DogPack.ViaductRescue(w);let result='',swung=false,movingDuringPummel=false;
    for(let t=0;t<140&&!result;t++){
      const [p,holder]=w.dogs,attack=attempt&&!swung && holder.x-p.x<=85;swung ||=attack;
      const paused=holder.contactTime>0,x=p.x;
      result=rescue.step(w,{...empty,x:attempt?1:0,attack});
      movingDuringPummel ||= paused&&p.x>x;
    }
    assert.notEqual(rescue.beat,null);assert.equal(result,attempt?'clear':'thrown',dog);
    if(attempt)assert(movingDuringPummel);
  }
});

test('a far parry keeps its own timing when two different contacts overlap',()=>{
  const w=new PackBattle(Array(4).fill({dog:'pip'}),'viaduct',63),[a,b,c,d]=w.dogs;
  for(const f of w.dogs)f.invuln=0;
  w.contactPause(2,a,b);w.parry(d,c,1,{x:d.x,y:d.y-24},false);
  const still=[];for(let i=0;i<6;i++){
    still.push(w.dogs.map(f=>Math.round(f.contactTime*60)));
    w.frame(w.dogs.map(()=>empty));
  }
  assert.deepEqual(still,[[2,2,5,5],[1,1,4,4],[0,0,3,3],[0,0,2,2],[0,0,1,1],[0,0,0,0]]);
});

test('all six CPUs cross Foundry in either direction and fight on the other roof',()=>{
  for(const dog of Object.keys(roster))for(const roof of [0,1])for(const seed of [9,26,50,99]){
    const w=new PackBattle([{dog},{dog:'brisket'}],'foundry',seed),[f,foe]=w.dogs;
    const home=w.terrain[roof],away=w.terrain[1-roof],dir=roof?-1:1;
    Object.assign(f,{x:(roof?home.x1:home.x2)-dir*205,y:home.y,ground:roof,face:dir});
    Object.assign(foe,{x:(roof?away.x2:away.x1)+dir*185,y:away.y,ground:1-roof});
    let touched=false,jumped=false,ticks=0;
    while(ticks++<210 && !(touched && foe.damage>0)){
      const command=w.cpuSeat(0);w.frame([command,empty]);jumped ||=command.jump && !!f.jumpSquat;
      touched ||=f.ground===1-roof;assert.equal(f.stocks,3);
    }
    assert(touched && jumped && foe.damage>0,[dog,roof,seed,ticks]);
  }
});
test('after recovering through the furnace gap every dog secures a landing from either side',()=>{
  for(const dog of Object.keys(roster))for(const roof of [0,1])for(const [offset,depth,jumps] of [[48,70,1],[28,75,0]]){
    const w=new PackBattle([{dog},{dog:'pip'}],'foundry',81),[f,foe]=w.dogs;
    const home=w.terrain[roof],away=w.terrain[1-roof],dir=roof?-1:1;
    Object.assign(f,{x:(roof?home.x1:home.x2)+dir*offset,y:home.y+depth,ground:-1,vy:115,jumps});
    Object.assign(foe,{x:(away.x1+away.x2)/2,y:away.y,ground:1-roof});
    for(let i=0;i<150 && f.ground<0 && f.stocks===3;i++)w.frame([w.cpuSeat(0),empty]);
    assert.equal(f.stocks,3,[dog,roof,jumps]);assert(f.ground>=0);
  }
});
test('a saved CPU crossing resumes with identical inputs, platforms, and damage',()=>{
  for(const dog of ['brisket','noodle']){
    const cast=[{dog},{dog:'pip'}],w=new PackBattle(cast,'foundry',44),restored=new PackBattle(cast,'foundry',2);
    const [f,t]=w.dogs,[left,right]=w.terrain;
    Object.assign(f,{x:right.x1+130,y:right.y,ground:1,face:-1});
    Object.assign(t,{x:left.x2-125,y:left.y,ground:0});
    let saved=false;
    for(let i=0;i<200;i++){
      const command=w.cpuSeat(0);
      if(saved){const replay=restored.cpuSeat(0);assert.deepEqual(replay,command);restored.frame([replay,empty]);}
      w.frame([command,empty]);
      if(saved){assert.deepEqual(restored.dogs,w.dogs);assert.deepEqual(restored.brains,w.brains);}
      else if(f.ground<0 && w.brains[0].roofLanding){restored.copyFightFrom(w);saved=true;}
    }
    assert(saved);assert(t.damage>0);
  }
});
test('Guard the crossing registers an airborne hit, a missed landing, and a fresh retry from either roof',()=>{
  require('../docs/pack-ledge.js');
  for(const dog of Object.keys(roster))for(const roof of [0,1])for(const defend of [false,true]){
    const w=new PackBattle([{dog},{dog:'pip'}],'foundry',581,1),drill=new DogPack.FoundryCrossing(w,roof);
    let result='';
    const intercept={fern:40,otis:42}[dog] ?? 35;
    for(let n=0;n<200 && !result;n++)result=drill.step(w,defend?{...empty,jump:n>=26&&n<40,attack:n===intercept}:empty);
    assert.equal(result,defend?'clear':'landed',[dog,roof,drill.frames]);assert(drill.airborne);
    if(defend)assert(w.dogs[1].damage>0);
    else assert.equal(drill.frames,roof?55:57,'Pip should cross in one jump');
  }
});

test('a clear home lane is kept and a camped home lane changes on every large stage',()=>{
  for(const id of Object.keys(stages))for(const count of [3,4])for(let seat=0;seat<count;seat++){
    const w=new PackBattle(seats.slice(0,count),id,39),f=w.dogs[seat],marks=w.layout.spawns;
    w.knockouts([f]);assert.equal(f.stockLift.x,marks[seat].x);
    const rival=w.opponents(f)[0],otherLane=rival.index;
    Object.assign(rival,{x:marks[seat].x,y:w.terrain[marks[seat].ground].y,ground:marks[seat].ground});
    const seed=w.random.state;
    w.knockouts([f]);assert.notEqual(f.stockLift.x,marks[seat].x);
    const clear=w.opponents(f).every(r=>Math.abs(r.x-f.stockLift.x)>=150);
    assert(clear,[id,count,seat,otherLane]);assert.equal(f.face,Math.sign(w.stageWidth/2-f.x));
    assert.equal(w.random.state,seed);assert.equal(f.stocks,1);
  }
  const w=new PackBattle(seats.slice(0,2),'foundry',15),[f,camp]=w.dogs;
  camp.x=f.x;w.knockouts([f]);assert.equal(f.stockLift.x,w.layout.spawns[0].x);
});
test('simultaneous losses keep clear lanes distinct regardless of order and respect a lift already in use',()=>{
  function play(order){
    const w=new PackBattle(seats,'viaduct',7),[a,b,c,d]=w.dogs;
    c.x=a.x;w.knockouts([a]);const reserved=a.stockLift.x;
    assert.notEqual(reserved,w.layout.spawns[0].x);
    d.x=w.layout.spawns[1].x;w.knockouts(order.map(i=>w.dogs[i]));
    assert.equal(a.stockLift.x,reserved);const places=[a,b,c].map(f=>f.stockLift.x);assert.equal(new Set(places).size,3);
    return places;
  }
  assert.deepEqual(play([1,2]),play([2,1]));
  const w=new PackBattle(seats,'foundry',83);w.knockouts([...w.dogs].reverse());
  assert.deepEqual(w.dogs.map(f=>f.stockLift.x),w.layout.spawns.map(m=>m.x));
});
test('the mail lift stays clear of the full Signal elevator cycle while a returning dog waits',()=>{
  for(const i of [2,3])for(const start of [0,1.8,3.6,5.4]){
    const w=new PackBattle(seats,'signal',39),f=w.dogs[i];w.time=start;w.frame(seats.map(()=>empty));w.knockouts([f]);
    assert.equal(f.stockLift.landing,0);
    for(let n=0;n<143;n++){
      const deck=w.terrain.find(p=>p.thin && p.x1<f.x && f.x<p.x2);
      assert(deck);assert(deck.y-f.y>=78-1e-8);w.frame(seats.map(()=>empty));
    }
    assert(f.stockLift.ready);w.frame(seats.map(()=>empty));assert(!f.stockLift);assert(f.stockGuard>0);
  }
});
test('a CPU chooses an active rival over a mail lift and still has a target when everyone is returning',()=>{
  const w=new PackBattle(seats,'viaduct',3),[a,b,c,d]=w.dogs;
  w.knockouts([a]);Object.assign(b,{x:a.x+5,y:a.y});Object.assign(c,{x:b.x+120,y:b.y});d.x=b.x+275;
  let target;const cpu=w.cpu;w.cpu=function(dt,f,foe){target=foe;return cpu.call(this,dt,f,foe);};
  w.cpuSeat(1);assert.equal(target,c);
  w.knockouts([c,d]);w.cpuSeat(1);assert(target.stockLift);
});
test('returning players can find their own ready lift without moving another client’s camera',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  function run(mask){
    const w=new PackBattle(seats,'viaduct',72),p=w.dogs[0];
    for(const [i,r] of w.dogs.slice(1).entries())r.x=1290+i*30;
    w.knockouts([p]);const frame=t=>({...DogPack.cameraFrame(w,1000,600,t,mask)});
    const first=frame(0);for(let n=1;n<=24;n++)w.frame(seats.map(()=>empty));assert(p.stockLift.ready);
    const next=frame(17);assert(Math.abs(next.x-first.x)<55);
    let shot;for(let n=2;n<58;n++)shot=frame(n*16.67);
    for(const r of w.dogs.slice(1))assert(Math.abs(r.x-shot.x)*shot.z<500);
    return Math.abs(p.x-shot.x)*shot.z;
  }
  assert(run(1)<480);assert(run(2)>500);
});
test('four rollback clients agree on two return lanes, early jump, late drop, and expired protection',()=>{
  const baseline=new PackBattle(seats,'signal',514),mail=[];
  const clients=seats.map((_,i)=>new PackRollback(seats,'signal',514,i,(frame,v)=>{
    for(let j=0;j<4;j++)if(i!==j)mail.push({at:frame+1+(i+j)%4,j,i,frame,v});
  }));
  for(const w of [baseline,...clients.flatMap(c=>[c.world,c.known])]){
    const [a,b,c]=w.dogs;c.x=a.x;
    for(const f of [a,b])Object.assign(f,{y:1000,ground:-1});
  }
  const deliver=m=>assert(clients[m.j].receive(m.i,m.frame,m.v));
  const releases=[];baseline.emit=(type,e)=>{if(type==='stockLeave')releases.push([e.f.index,e.option,e.frames]);};
  for(let frame=0;frame<187;frame++){
    mail.filter(m=>m.at===frame).forEach(deliver);
    const inputs=seats.map((_,i)=>({...empty,jump:i===0 && frame===22,y:i===1 && frame===82?1:0}));
    baseline.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    if(frame===2)assert(baseline.dogs[0].stockLift.x!==baseline.dogs[1].stockLift.x);
    clients.forEach((c,i)=>assert(c.tick(inputs[i])));
  }
  mail.filter(m=>m.at>=187).forEach(deliver);
  assert.deepEqual(releases.map(e=>e.slice(0,2)),[[0,'jump'],[1,'drop']]);assert(releases[0][2]>releases[1][2]);
  assert.equal(baseline.dogs[0].stockGuard,0);assert.equal(baseline.dogs[1].stockGuard,0);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,187);assert.deepEqual(c.world.dogs,baseline.dogs);assert.deepEqual(c.known.dogs,baseline.dogs);}
});

test('flat dash lanes, a split furnace and a reachable upper signal crossing support different routes',()=>{
  const [span,westBasket,eastBasket]=stages.viaduct.terrain;
  assert(stages.viaduct.terrain.filter(p=>!p.thin).length===1 && span.x2-span.x1>1200);
  assert(westBasket.x2<span.x1 && eastBasket.x1>span.x2 && westBasket.y>span.y && eastBasket.y>span.y);
  const [west,east,grate,bay]=stages.foundry.terrain;
  assert(west.x2<east.x1 && grate.x1<west.x2 && grate.x2>east.x1);
  assert(bay.thin && bay.x2<west.x2 && bay.y<west.y);
  for(const dog of Object.keys(roster))for(const side of [1,2]){
    const w=new PackBattle([{dog},{dog:'pip'}],'signal',83),f=w.dogs[0];
    w.time=side===1?5.4:1.8;w.frame([empty,empty]);
    const lift=w.terrain[side],dir=side===1?1:-1,bridge=w.terrain[3];
    Object.assign(f,{x:(dir===1?lift.x2:lift.x1)-dir*24,ground:side,y:lift.y});
    let landed=false;
    for(let i=0;i<90;i++){
      w.frame([{...empty,jump:i===0,x:i<24?dir:0},empty]);
      assert.deepEqual(w.terrain[3],bridge);
      if(f.ground===3){landed=true;break;}
    }
    assert(landed,dog+' from lift '+side);
  }
});

test('ordinary hops hold the horizon; shared sprints leave space ahead and launch zoom settles',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  for(const [width,height,inset] of [[1100,700,70],[390,844,205],[844,390,85]]){
    const w=new PackBattle(seats,'viaduct',22),frame=t=>({...DogPack.cameraFrame(w,width,height,t,0,inset)});
    for(const [i,f] of w.dogs.entries())f.x=630+90*i;
    const start=frame(0);
    for(let n=1;n<=65;n++){
      const offset=90*Math.abs(Math.sin(n/12));
      for(const f of w.dogs){f.y=w.terrain[0].y-offset;f.ground=-1;}
      const shot=frame(n*16);assert.equal(shot.y,start.y);assert.equal(shot.z,start.z);
      assert(height/2+(w.terrain[0].y-shot.y)*shot.z<height-inset);
    }
    for(const f of w.dogs)f.vx=410;
    for(let n=66;n<150;n++)frame(n*16);
    assert(frame(2400).x>start.x+25);
    const runner=w.dogs[3];runner.x=1500;
    const chase=frame(2416);runner.x=900;
    assert.equal(frame(2432).z,chase.z);
  }
});

test('stock history credits the last recent opponent, clears on a return and shares simultaneous places',()=>{
  const w=new PackBattle(seats,'foundry',28,2),[a,b,c,d]=w.dogs;
  for(const f of w.dogs)f.invuln=0;
  const strike=(target,source)=>w.hit(target,source,8,190,4,0,'disc',1,{x:target.x,y:target.y-24});
  assert(strike(d,a));assert(strike(d,b));w.matchFrames+=600;w.knockouts([d]);
  assert.equal(w.stockLosses[0].by,b.index);assert.equal(d.lastContact,null);
  w.knockouts([d]);assert.equal(w.stockLosses[1].by,null);
  a.stocks=b.stocks=1;w.creditContact(b,c);w.matchFrames+=601;w.creditContact(a,d);w.knockouts([a,b]);
  assert.deepEqual(w.standings().map(r=>[r.seat,r.place,r.kos,r.selfKOs]),[[2,1,0,0],[0,2,0,0],[1,2,1,1],[3,4,1,1]]);
  const draw=new PackBattle(seats,'viaduct',1,1);draw.knockouts([...draw.dogs].reverse());
  assert.equal(draw.end,-1);assert(draw.standings().every(r=>r.place===1 && r.selfKOs===1));
  const net=new PackBattle(seats,'foundry',4);net.copyFightFrom(w);
  assert.deepEqual(net.standings(),w.standings());assert.notEqual(net.stockLosses,w.stockLosses);
});

test('CPUs board either lift and fight an opponent holding the Signal footbridge',()=>{
  for(const dog of Object.keys(roster))for(const side of [0,1]){
    const w=new PackBattle([{dog},{dog:'pip'}],'signal',82);
    const [f,foe]=w.dogs,bridge=w.terrain[3];
    f.x=side?1150:520;
    Object.assign(foe,{x:side?945:705,y:bridge.y,ground:3});
    let rode=false,landed=false;
    for(let n=0;n<650 && !foe.damage;n++){
      w.frame([w.cpuSeat(0),empty]);rode ||=f.ground===side+1;landed ||=f.ground===3;
    }
    assert(rode && landed && foe.damage>0,dog+' from '+side);assert.equal(f.stocks,3);
  }
});

require('../docs/controls.js');require('../docs/pack-input.js');require('../docs/pack-spacing.js');
const {PackInput,PackKeys,packPreferences,RopeIntercept}=DogPack;
const padMap=FightControls.load(null).pad[0];
test('one digital hold walks every dog to either ledge; a second tap launches its dash attack',()=>{
  for(const dog of Object.keys(roster))for(const dir of [-1,1]){
    const w=new PackBattle([{dog},{dog:'pip'}],'picnic',16),[f,other]=w.dogs;
    const floor=w.terrain[0],lip=dir>0?floor.x2:floor.x1,action=dir>0?'right':'left',back=dir>0?'left':'right';
    Object.assign(f,{ground:0,x:lip-3*dir,y:floor.y,face:dir});other.x=(floor.x1+floor.x2)/2;
    const reader=new PackInput(),keys=new PackKeys(),opts=packPreferences(null,[[true,false,false,true]])[0];
    function tick(){
      const cmd=reader.read(f,null,keys,padMap,opts);keys.consume();
      w.frame([DogOnline.unpack(DogOnline.pack(cmd,true)),empty]);return cmd;
    }
    keys.press(action);
    for(let i=0;i<60;i++){assert.equal(tick().x,dir*64/127);assert(!f.run);}
    assert.equal(f.teeter,dir);assert.equal(f.x,lip);assert.equal(f.ground,0);
    keys.held.clear();tick();keys.press(back);assert.equal(tick().x,-dir*64/127);
    // Release and repress in one sim tick. The new key edge must survive.
    keys.held.clear();keys.press(back);assert.equal(tick().x,-dir);assert.equal(f.run.face,-dir);
    keys.press('attack');tick();assert.equal(f.attack.moveId,f.kit.dashAttack);
  }
});
test('dash gesture times out and resets across stations while defensive and analog inputs keep their range',()=>{
  const h=new FightControls.HorizontalInput(),f={ground:0},soft=64/127;
  function sample(x,pressed,at,patch={},source='keys'){
    const state={x,...patch};h.digitalPace(state,f,x,pressed,source,at);return state.x;
  }
  assert.equal(sample(1,true,0),soft);assert.equal(sample(1,false,140),soft);sample(0,false,215);
  assert.equal(sample(1,true,220),soft);sample(0,false,235);
  assert.equal(sample(1,true,250,{},'dpad'),soft);sample(0,false,265,{},'dpad');
  assert.equal(sample(1,true,280,{},'dpad'),1);h.clear();
  assert.equal(sample(1,true,290),soft);assert.equal(sample(1,false,310,{shield:true}),1);
  f.ground=-1;assert.equal(sample(1,false,330),1);f.ground=0;f.grip={};assert.equal(sample(1,false,350),1);
  const port=new PackInput(),pad={id:'D-pad',index:0,axes:[.9,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
  const prefs=packPreferences(null,[[true,false,false,true]]);
  assert.equal(port.read({ground:0},pad,null,padMap,prefs[0]).x,FightControls.movementAxis(.9));
  pad.buttons[15].pressed=true;const walk=port.read({ground:0},pad,null,padMap,prefs[0]);
  assert.equal(walk.x,soft);assert.equal(walk.grabX,1);assert.equal(walk.smashX,1);assert.equal(walk.airDodgeX,1);
  pad.buttons[15].pressed=false;port.read({ground:0},pad,null,padMap,prefs[0]);pad.buttons[15].pressed=true;
  // Using the analog stick between D-pad taps starts a fresh gesture.
  assert.equal(port.read({ground:0},pad,null,padMap,prefs[0]).x,soft);
  assert.equal(new PackInput().read({ground:0},pad,null,padMap,prefs[1]).x,1);
});
test('late digital walks, double-tap runs and reversals agree on every rollback seat',()=>{
  for(const count of [2,4]){
    const cast=seats.slice(0,count),stage=count===2?'picnic':'viaduct',base=new PackBattle(cast,stage,48),mail=[];
    const peers=cast.map((_,i)=>new PackRollback(cast,stage,48,i,(frame,v)=>mail.push({frame,i,v})));
    const keys=cast.map(()=>new PackKeys()),ports=cast.map(()=>new PackInput());
    const opts={...packPreferences(null)[0],tapDash:true};
    function deliver(m){peers.forEach((p,j)=>{if(j!==m.i)assert(p.receive(m.i,m.frame,m.v));});}
    for(let n=0;n<60;n++){
      for(const m of mail.filter(m=>m.frame===n-5))deliver(m);
      const rows=cast.map((_,i)=>{
        const k=keys[i],dir=i%2?'left':'right',other=i%2?'right':'left';
        if(n===1 || n===5)k.press(dir);
        if(n===4 || n===16)k.held.clear();
        if(n===17)k.press(other);
        const row=ports[i].read(base.dogs[i],null,k,padMap,opts);k.consume();return row;
      });
      if(n===1)assert(rows.every(r=>Math.abs(r.x)===64/127));
      if(n===5)assert(rows.every(r=>Math.abs(r.x)===1));
      peers.forEach((p,i)=>assert(p.tick(rows[i])));
      base.frame(rows.map(row=>DogOnline.unpack(DogOnline.pack(row,true))));
    }
    for(const m of mail.filter(m=>m.frame>=55))deliver(m);
    for(const p of peers){p.confirm();assert.equal(p.confirmed,60);for(const w of [p.known,p.world])assert.deepEqual(w.dogs,base.dogs);}
  }
});
test('between-tick directions survive the drop and dodge on every seat through rollback',()=>{
  for(const count of [2,4]){
    const cast=seats.slice(0,count),stage=count===2?'picnic':'signal',seed=689;
    const base=new PackBattle(cast,stage,seed),mail=[];
    const peers=cast.map((_,i)=>new PackRollback(cast,stage,seed,i,(frame,value)=>mail.push({i,frame,value})));
    for(const world of [base,...peers.flatMap(p=>[p.world,p.known])]){
      const p=world.terrain[1];
      world.dogs.forEach((f,i)=>Object.assign(f,{ground:1,x:p.x1+(p.x2-p.x1)*(i+.5)/count,y:p.y,invuln:0}));
    }
    const ports=cast.map(()=>new PackInput()),keys=cast.map(()=>new PackKeys()),opts=packPreferences(null)[0];
    for(let n=0;n<25;n++){
      const pair=cast.map((_,i)=>{
        const key=keys[i],touch=!!(i%2);
        const chord=n===0?['down','jump']:n===4?[i%2?'right':'left','shield']:[];
        for(const a of chord)key.press(a,touch);
        (touch?key.touch:key.held).clear();
        const cmd=ports[i].read(base.dogs[i],null,key,padMap,opts);key.consume();return cmd;
      });
      if(n===1)assert(pair.every(input=>!input.y && !input.jump));
      if(n===5)assert(pair.every(input=>!input.x && !input.shield));
      for(const m of mail.filter(m=>m.frame===n-4))for(const [j,p] of peers.entries())
        if(j!==m.i)assert(p.receive(m.i,m.frame,m.value));
      peers.forEach((p,i)=>assert(p.tick(pair[i])));
      base.frame(pair.map(input=>DogOnline.unpack(DogOnline.pack(input,true))));
      if(n===0)assert(base.dogs.every(f=>f.ground<0 && f.dropPlatform===1 && f.vy>0));
      if(n===4)assert(base.dogs.every(f=>f.airDodge?.type==='directionalAirDodge'));
      if(n===8)assert(base.dogs.every((f,i)=>Math.sign(f.vx)===(i%2?1:-1)));
    }
    for(const m of mail.filter(m=>m.frame>=21))for(const [j,p] of peers.entries())
      if(j!==m.i)assert(p.receive(m.i,m.frame,m.value));
    for(const p of peers){
      p.confirm();assert.equal(p.confirmed,25);
      for(const world of [p.known,p.world])assert.deepEqual(world.dogs,base.dogs);
    }
  }
});
test('all six dogs keep their duel jump height and falling aerial in the room simulation',()=>{
  for(const kind of Object.keys(roster))for(const hold of [1,4,6,12]){
    const duel=new DogFight.Battle({mode:'local',stage:'nightmail',p1:kind,p2:'brisket',fetch:false});
    const room=new PackBattle([{dog:kind},{dog:'brisket'}],'nightmail',5);
    const keys=new PackKeys(),port=new PackInput(),opts=packPreferences(null)[0];
    for(const w of [duel,room]){w.dogs[0].x=480;w.dogs[1].x=900;}
    let sawAerial=false;
    for(let n=0;n<65;n++){
      if(n===0)keys.press('jump');
      if(n===hold)keys.held.delete('jump');
      if(n===22){keys.press('right');keys.press('attack');keys.held.clear();}
      const cmd=port.read(room.dogs[0],null,keys,padMap,opts);keys.consume();
      room.frame([DogOnline.unpack(DogOnline.pack(cmd,true)),empty]);
      duel.step(1/60,{...empty,jump:n<hold,x:n===22?1:0,attack:n===22,quickAttack:true},empty);
      const [p,q]=[duel.dogs[0],room.dogs[0]];
      assert.deepEqual([q.y,q.vy,q.shortHopFlight,q.attack?.moveId],[p.y,p.vy,p.shortHopFlight,p.attack?.moveId],kind+' @'+n);
      if(n===10)assert.equal(q.shortHopFlight,hold<=6);
      if(q.attack?.moveId===q.kit.air.forward){sawAerial=true;assert.equal(!!q.attack.shortHop,hold<=6);}
    }
    assert(sawAerial,kind);
  }
});
test('the last horizontal tap wins for one tick, opposing vertical inputs cancel and Walk keeps its pace',()=>{
  const f=new PackBattle(seats,'signal',14).dogs[0],keys=new PackKeys(),port=new PackInput();
  const read=()=>port.read(f,null,keys,padMap,packPreferences(null)[0]);
  keys.press('right');keys.consume();keys.press('left',true);keys.press('walk',true);
  keys.press('down');keys.press('up',true);keys.touch.clear();keys.held.delete('down');
  const tap=read();assert.equal(tap.x,-64/127);assert.equal(tap.y,0);
  keys.consume();assert.equal(read().x,1);assert.equal(read().y,0);
  keys.clear();assert.equal(read().x,0);
});
test('a quick forward Attack starts Noodle’s tilt on press, and a released touch chord keeps its aim',()=>{
  function swing(options,shortTouch){
    const w=new PackBattle([{dog:'noodle'},{dog:'pip'}],'viaduct',40),[f,foe]=w.dogs;
    f.x=600;foe.x=736;const keys=new PackKeys(),port=new PackInput();let started,hit;
    keys.press('right',shortTouch);keys.press('attack',shortTouch);
    if(shortTouch)keys.touch.clear();
    for(let n=1;n<=35;n++){
      if(n===2)keys.held.delete('right');if(n===13)keys.held.delete('attack');
      w.frame([port.read(f,null,keys,padMap,options),empty]);keys.consume();
      if(f.attack && !started)started=[n,f.attack.moveId];if(foe.damage && !hit)hit=[n,foe.damage];
    }
    return [started,hit];
  }
  const enabled=packPreferences(null)[0],legacy=packPreferences({quickAttack2:false})[1];
  assert.deepEqual(swing(enabled,false),[[1,'noodleKnotPoke'],[5,7]]);
  assert.deepEqual(swing(enabled,true),swing(enabled,false));
  assert.deepEqual(swing(legacy,false),[[13,'noodleKnotPoke'],[13,7]]);
});
test('controller seats keep independent strike edges, calibrated axes, flick jumps and analog guard across the wire',()=>{
  const w=new PackBattle(seats,'signal',12),[f,r]=w.dogs,ports=[new PackInput(),new PackInput()];
  const calibration=[[-1,.36,1],[-1,0,1],[-1,.22,1],[-1,0,1]];
  const raw={index:1,id:'Test',mapping:'standard',connected:true,axes:[.36,0,.22,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))};
  FightControls.sticks.save(raw,calibration);
  const options=packPreferences({tiltStick:true,tiltStick2:false,flickJump1:true});
  function read(i){return ports[i].read(i?r:f,FightControls.sticks.apply(raw),null,padMap,options[i]);}
  try{
    let state=read(0);assert.equal(state.x,0);assert.equal(state.aimStick,false);
    raw.axes[2]=1;state=read(0);assert(state.tiltMode && state.tapped.aimStick);
    assert(!read(0).tapped.aimStick);
    const second=read(1);assert(second.tapped.aimStick && !second.tiltMode);
    raw.axes[2]=-1;assert(read(0).tapped.aimStick);
    raw.axes[2]=.22;raw.buttons[padMap.shield].value=.4;state=read(0);
    assert(state.shield && state.lightShield);assert(DogOnline.unpack(DogOnline.pack(state,true)).lightShield);
    raw.buttons[padMap.shield].value=0;read(0);raw.axes[1]=-.95;state=read(0);assert(state.jump && state.tapped.jump);assert(!read(1).jump);
    f.ground=-1;raw.buttons[padMap.shield].value=.4;state=read(0);assert(!state.shield && !state.lightShield);
  }finally{FightControls.sticks.save(raw,null);}
});
test('the rush drill grades real knot hits, close jabs, wrong moves, and a rival landing a punish',()=>{
  function run(inside,delay,aim,button='attack'){
    const w=new PackBattle([{dog:'noodle'},{dog:'pip'}],'viaduct',581,1),trial=new RopeIntercept(w,inside);
    const keys=new PackKeys(),port=new PackInput();let cue=null;
    for(let tick=0;tick<470;tick++){
      if(cue===null && trial.cue.startsWith(inside?'Center':'Tap Right'))cue=tick;
      if(cue!==null && tick===cue+delay){if(aim)keys.press('right');keys.press(button);}
      const result=trial.step(w,port.read(w.dogs[0],null,keys,padMap,packPreferences(null)[0]));
      keys.consume();keys.held.clear();
      if(result)return [result,...w.dogs.map(f=>f.damage)];
    }
  }
  assert.deepEqual(run(false,5,true),['clear',0,7]);assert.deepEqual(run(true,6,false),['clear',0,4]);
  assert.deepEqual(run(false,42,true),['body',0,5]);assert.equal(run(true,4,true)[0],'other');
  for(const inside of [false,true])assert.equal(run(inside,999,false)[0],'caught');
});

test('Noodle’s CPU intercepts a closing rival on either side and yields to shields, retreats and the furnace gap',()=>{
  for(const face of [-1,1]){
    const w=new PackBattle([{dog:'noodle'},{dog:'pip'}],'viaduct',63),[f,r]=w.dogs;
    const deck=w.terrain[0];
    Object.assign(f,{x:805,y:deck.y,face,invuln:0});
    Object.assign(r,{x:f.x+face*151,y:deck.y,face:-face,vx:-face*310,invuln:0});
    const step={...empty,x:-face};
    const intercept=w.cpuSeat(0);assert(intercept.aimStick && intercept.tiltMode);assert.equal(intercept.smashX,face);
    for(let n=0;n<12;n++)w.frame([n?empty:intercept,step]);
    assert.equal(r.damage,7);
    const ordinary={...empty,x:face*.5};
    Object.assign(f,{attack:null,command:null,ground:0,x:805,face});Object.assign(r,{ground:0,x:f.x+face*151,vx:-face*310,shield:true});
    assert.equal(w.ropeApproach(f,r,ordinary),ordinary);
    r.shield=false;r.vx=face*200;assert.equal(w.ropeApproach(f,r,ordinary),ordinary);
    r.vx=-face*310;r.ground=1;assert.equal(w.ropeApproach(f,r,ordinary),ordinary);
    r.ground=0;r.x=f.x+face*64;r.stun=0;assert(w.ropeApproach(f,r,ordinary).quickAttack);
  }
});

function resultRoom(ids=[0,1,2,3]){
  const starts=[],lobbies=[],sent=[],inputs=[];
  const r=new PackRoom({start:(...args)=>starts.push(args),lobby:(_,note)=>lobbies.push(note),
    input:(...args)=>{inputs.push(args);return true;},status(){}},seats[0]);
  r.host=true;r.phase='lobby';r.broadcast=m=>sent.push(structuredClone(m));
  const lineup=ids.map(id=>({...seats[id],vote:'random'}));r.begin(lineup,'foundry',19);
  return {r,starts,lobbies,sent,inputs};
}
test('the same stage runs back only after all connected seats confirm the finish and choose rematch',t=>{
  t.mock.timers.enable({apis:['setTimeout','Date']});
  for(const ids of [[0,3],[0,1,3],[0,1,2,3]]){
    const {r,starts,sent,inputs}=resultRoom(ids);
    const guest=ids.at(-1);r.message(guest,['finish',19,1]);r.message(guest,['rematch',19,true,0]);
    r.message(guest,['frame',19,12,DogOnline.pack({x:1},true)]);assert.equal(inputs.length,1);
    r.reportFinish(1);for(const id of ids.slice(1,-1))r.message(id,['finish',19,1]);
    assert.equal(r.phase,'results');assert.equal(r.rematchMask,0);
    for(const id of ids.slice(0,-1))r.message(id,['rematch',19,true,0]);
    const before=sent.length;r.message(0,['rematch',19,true,0]);assert.equal(sent.length,before);
    r.toggleRematch();assert(!(r.rematchMask&1));r.message(guest,['rematch',19,true,0]);
    r.message(0,['rematch',19,'yes',0]);r.message(0,['rematch',17,true,0]);
    t.mock.timers.tick(15000);assert.equal(starts.length,1);
    r.toggleRematch();assert.equal(starts.length,2);
    const [old,next]=starts;assert.deepEqual(next[0],old[0]);assert.equal(next[1],'foundry');assert.notEqual(next[2],old[2]);
    assert.equal(r.game,2);assert.equal(r.localFinish,null);assert.equal(r.rematchMask,0);
    r.message(guest,['select',19]);r.message(guest,['rematch',19,true,0]);r.message(guest,['frame',19,1,DogOnline.pack({})]);
    assert.equal(starts.length,2);assert.equal(inputs.length,1);assert.equal(r.phase,'fight');
  }
});
test('a guest can take the same room back to fighter select even when its result arrives ahead of the host',()=>{
  for(const early of [true,false]){
    const {r,starts,lobbies}=resultRoom([0,2,3]);
    r.message(2,['select',19]);assert.equal(r.phase,'fight');
    r.message(3,['finish',19,-1]);r.message(2,['finish',19,-1]);
    if(!early){r.reportFinish(-1);r.message(0,['rematch',19,true,0]);r.message(2,['rematch',19,true,0]);}
    r.message(3,['select',19]);if(early){assert.equal(r.phase,'fight');r.reportFinish(-1);}
    assert.equal(starts.length,1);assert.equal(r.phase,'lobby');assert.equal(r.round,null);
    assert.match(lobbies.at(-1),/Dog 3 returned/);assert.deepEqual(r.seats.map(s=>s.id),[0,2,3]);
    assert(r.seats.every(s=>!s.ready && s.vote===null));assert.equal(r.rematchMask,0);
    r.message(2,['rematch',19,true,0]);assert.equal(starts.length,1);
  }
  const {r,lobbies}=resultRoom([0,3]);r.reportFinish(0);r.message(3,['finish',19,1]);
  assert.equal(r.phase,'lobby');assert.match(lobbies[0],/results differed/);
});
test('the guest accepts votes and a new seed only for its own confirmed round and roster',()=>{
  const {EventEmitter}=require('node:events');const c=new EventEmitter(),sent=[],starts=[];
  c.open=true;c.send=m=>sent.push(m);
  const peer={connect:()=>c},r=new PackRoom({status(){},lobby(){},start:(...args)=>starts.push(args),results(){}},seats[3]);
  r.peer=peer;r.id=3;r.host=false;r.phase='lobby';r.dial(peer,()=>{});
  const list=[seats[0],seats[3]];
  c.emit('data',['start',list,'canal',43,'scorecard-stages-1']);assert.equal(r.stage,'canal');assert.equal(r.seats.length,2);
  c.emit('data',['results',43,1,[null,null,null,null],0]);assert.equal(r.phase,'fight');r.reportFinish(0);
  assert.deepEqual(sent.at(-1),['finish',43,0]);c.emit('data',['results',43,2,[null,null,null,null],0]);assert.equal(r.phase,'fight');
  c.emit('data',['results',43,0,[null,null,null,null],0]);r.toggleRematch();assert.deepEqual(sent.at(-1),['rematch',43,true,0]);
  c.emit('data',['results',43,1,[null,null,null,null],0]);assert.equal(r.pendingRematch,true);c.emit('data',['results',43,8,[null,null,null,null],0]);assert.equal(r.pendingRematch,null);
  r.toggleRematch();assert.deepEqual(sent.at(-1),['rematch',43,false,0]);
  c.emit('data',['runback',44,45,'canal']);assert.equal(starts.length,1);
  c.emit('data',['results',43,0,[null,null,null,null],0]);r.toggleRematch();c.emit('data',['runback',43,45,'canal']);assert.equal(starts.length,2);
  assert.equal(starts[1][3],1);assert.equal(starts[1][1],'canal');assert.equal(r.game,2);
  c.emit('data',['results',43,9,[null,null,null,null],0]);c.emit('data',['runback',43,45,'canal']);assert.equal(r.phase,'fight');assert.equal(starts.length,2);
});
test('a delayed peer holds every dog at spawn until the opening is confirmed and early attacks do not carry over',()=>{
  const keys={...empty,attack:true,x:1,quickAttack:true,tapped:{attack:true}};
  const cast=seats.slice(0,2),sent=[],c=new PackRollback(cast,'viaduct',713,0,(n,v)=>sent.push(v),8);
  const start=c.world.dogs.map(f=>[f.x,f.y]);
  for(let n=0;n<8;n++)assert(c.tick(keys));
  assert(c.waiting);assert(!c.tick(keys));assert.equal(c.world.matchFrames,0);
  assert.deepEqual(c.world.dogs.map(f=>[f.x,f.y]),start);assert(sent.every(v=>v.every(x=>x===0)));
  for(let n=0;n<7;n++)c.receive(1,n,DogOnline.pack(keys,true));c.confirm();assert(c.waiting);
  assert(!c.tick(empty));c.receive(1,7,DogOnline.pack({},true));c.confirm();assert(!c.waiting);
  assert(c.tick(empty));c.receive(1,8,DogOnline.pack({},true));c.confirm();
  assert.equal(c.known.matchFrames,1);assert(c.known.dogs.every(f=>!f.attack && f.damage===0));
  assert.deepEqual(c.world.dogs,c.known.dogs);
});

test('wide camera holds the same composition through launches, stock returns and moving platforms',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  for(const stage of DogPack.onlineStageIds(2))for(const [width,height,inset] of [[390,844,210],[1100,700,72],[844,390,110]]){
    const w=new PackBattle(stages[stage]?seats:seats.slice(0,2),stage,14);
    const shot=()=>DogPack.cameraFrame(w,width,height,0,1,inset,true),first=shot();
    for(let i=0;i<24;i++){
      w.frame(w.dogs.map(()=>empty));
      for(const platform of w.terrain){
        assert(width/2+(platform.x1-first.x)*first.z>=0);
        assert(width/2+(platform.x2-first.x)*first.z<=width);
        assert(height/2+(platform.y-first.y)*first.z<height-inset);
      }
      if(i===1)Object.assign(w.dogs[0],{x:50,y:590,ground:-1,vx:-420});
      if(i===12)w.knockouts([w.dogs[0]]);
      assert.deepEqual(shot(),first);
    }
  }
});

test('a held stage confirmation is released separately from every fighter action mapped to A',()=>{
  const w=new PackBattle(seats,'viaduct',1),f=w.dogs[0],options=packPreferences(null)[0];
  for(const action of ['attack','jump','special','grab','shield','smash']){
    const reader=new PackInput(true),map={...padMap,[action]:0};
    const pad={index:1,id:'Test',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
    const sample=(down)=>{pad.buttons[0]={value:Number(down),pressed:down};return reader.read(f,pad,null,map,options);};
    assert.equal(sample(true)[action],false,action);assert.equal(sample(true)[action],false,action);
    sample(false);assert.equal(sample(true)[action],true,action);
  }
});

test('resuming masks held controller inputs separately and accepts new buttons immediately',()=>{
  const f=new PackBattle(seats,'viaduct',1).dogs[0],reader=new PackInput(),options=packPreferences(null)[0];
  const pad={index:1,id:'Resume pad',axes:[.8,0,-.9,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
  const button=(i,v)=>pad.buttons[i]={value:v,pressed:v===1},map={...padMap,attack:1,jump:0,shield:4,shieldAlt:5};
  const sample=()=>reader.read(f,pad,null,map,options);
  button(1,1);button(4,.35);reader.suppressHeld(pad);button(0,1);
  let input=sample();assert(input.jump);assert(!input.attack && !input.shield && !input.aimStick);assert.equal(input.x,0);
  button(1,0);pad.axes[0]=0;sample();button(1,1);pad.axes[0]=-.7;
  input=sample();assert(input.attack && input.x<-.6 && !input.aimStick && !input.shield);
  button(4,0);pad.axes[2]=0;sample();button(4,.35);pad.axes[2]=.9;
  input=sample();assert(input.shield && input.aimStick);
  reader.suppressHeld(pad);pad.id='Replacement pad';assert(sample().attack);
});

test('four rollback clients agree on Fern’s clean launch and Otis’s second beat after delayed inputs',()=>{
  const cast=['fern','pip','otis','clover'].map(dog=>({dog})),mail=[],reference=new PackBattle(cast,'viaduct',493);
  const clients=cast.map((_,i)=>new PackRollback(cast,'viaduct',493,i,(n,v)=>{
    for(let j=0;j<4;j++)if(i!==j)mail.push({at:n+1+(i+j)%5,j,i,n,v});
  }));
  for(const w of [reference,...clients.flatMap(c=>[c.known,c.world])]){
    for(const [i,f] of w.dogs.entries())Object.assign(f,{x:[350,535,920,1072][i],invuln:0,respawning:0});
  }
  const ids=[];reference.emit=(name,e)=>{if(name==='hit')ids.push(e.moveId);};
  const deliver=m=>assert(clients[m.j].receive(m.i,m.n,m.v));
  for(let n=0;n<100;n++){
    mail.filter(m=>m.at===n).forEach(deliver);
    const inputs=cast.map((_,i)=>({...empty,x:i%2===0&&n<=18?1:0,attack:i%2===0&&n===18}));
    reference.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    clients.forEach((c,i)=>assert(c.tick(inputs[i])));
  }
  mail.filter(m=>m.at>=100).forEach(deliver);
  assert(ids.includes('fernHurdle'));assert.equal(ids.filter(id=>id==='otisHeelBrake').length,2);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,100);for(const w of [c.known,c.world])assert.deepEqual(w.dogs,reference.dogs);}
});
test('running attack lessons grade actual contacts and reject a missed follow-up',()=>{
  for(const kind of ['fern','otis'])for(const follow of [true,false]){
    const cast=(kind==='fern'?[kind,'brisket']:[kind,'pip','clover']).map(dog=>({dog}));
    const w=new PackBattle(cast,'viaduct',581,1),[f]=w.dogs,drill=new DogPack.RunningAttackDrill(w);
    let swung=false,jumped=false,aired=false,outcome;
    for(let n=0;n<460 && !outcome;n++){
      const attack=!swung && drill.cue==='Tap Attack now.' && (kind==='fern'||follow);
      const hop=follow && !jumped && drill.first && !w.hitStop && !f.contactTime && kind==='fern';
      const air=follow && !aired && f.ground<0 && kind==='fern';
      outcome=drill.step(w,{...empty,x:!drill.first||air?1:0,attack:attack||air,jump:hop,shortHop:hop});
      swung||=attack;jumped||=hop;aired||=air;
    }
    assert.equal(outcome,follow?'clear':kind==='fern'?'late':'miss');
  }
});

test('duel-only random draws all five duel maps and clears stale votes when a third player arrives',()=>{
  const r=new PackRoom({lobby(){},status(){}},seats[0]);r.host=true;r.phase='lobby';r.seats=structuredClone(seats.slice(0,2));
  r.voteStage('random-duel');r.message(1,['vote','random-duel']);
  const ids=Object.keys(DogFight.arenas);
  assert.deepEqual(ids.map((_,i)=>DogPack.resolveStage(r.seats,()=>(i+.5)/ids.length)),ids);
  r.seats.push({...seats[2]});r.publish();
  assert(r.seats.every(s=>s.vote===null));r.voteStage('random-duel');assert.equal(r.seats[0].vote,null);
});

test('players and CPUs can fight their way back from either lantern basket and either side of the catch cage',()=>{
  for(const [stage,start,end,dir] of [['foundry',4,0,-1],['foundry',4,1,1],['viaduct',1,0,1],['viaduct',2,0,-1]]){
    for(const dog of Object.keys(roster))for(const cpu of [false,true]){
      const w=new PackBattle([{dog},{dog:'brisket'}],stage,178),[f,rival]=w.dogs,p=w.terrain[start],q=w.terrain[end];
      Object.assign(f,{x:(p.x1+p.x2)/2,y:p.y-13,ground:-1,vy:180,face:dir});
      Object.assign(rival,{x:dir===1?q.x1+180:q.x2-180,y:q.y,ground:end});
      for(let n=0;n<15 && f.ground<0;n++)w.frame([empty,empty]);
      assert.equal(f.ground,start);
      for(let n=0;n<150 && f.ground!==end;n++){
        w.frame([cpu?w.cpuSeat(0):{...empty,x:dir,jump:n<15 || n>=20 && n<33},empty]);
        assert.equal(f.stocks,3);
      }
      assert.equal(f.ground,end,[stage,dog,start,dir,cpu]);
    }
  }
});

test('the group camera holds the remaining fight through an imminent launch and picks up a playable recovery',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  for(const [width,height] of [[1200,680],[390,844],[1440,390]])for(const side of [-1,1]){
    const w=new PackBattle(seats,'viaduct',23),out=w.dogs[3],center=side>0?570:1040;
    for(const f of w.dogs)f.x=center+f.index*12;
    const frame=t=>({...DogPack.cameraFrame(w,width,height,t)});
    const initial=frame(0);
    Object.assign(out,{x:side>0?w.stageWidth+12:-12,y:420,vx:side*970,ground:-1,stun:.4,tumble:{pending:false}});
    let shot;for(let i=1;i<=32;i++)shot=frame(i*16);
    assert(Math.abs(shot.x-initial.x)<32);assert(shot.z>=initial.z*.98);
    Object.assign(out,{vx:-side*220,stun:0,y:512});
    shot=frame(544);assert(Math.abs(out.x-shot.x)*shot.z<width*.5);
    assert(w.dogs.every(f=>Math.abs(f.x-shot.x)*shot.z<width*.5));
    if((Math.abs(out.x-center)+80)*initial.z>width)assert(shot.z<initial.z);
    const tower=new PackBattle(seats,'signal',23),survivor=tower.dogs[0],bounds=tower.blastBounds();
    for(const f of tower.dogs)f.x=center;
    Object.assign(survivor,{x:side>0?bounds.right-5:bounds.left+5,y:630,ground:-1,vx:-side*280});
    const outside=DogPack.cameraFrame(tower,width,height,0);
    assert(Math.abs(survivor.x-outside.x)*outside.z<width*.5,'recoverable dog beyond the shortened track');
  }
});

test('a fight on the signal cabin is framed around the cabin and its landing',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  const w=new PackBattle(seats,'signal',38),bridge=w.terrain[3],frame=t=>({...DogPack.cameraFrame(w,1280,680,t)});
  for(const [i,f] of w.dogs.entries())Object.assign(f,{x:bridge.x1+32*i,y:w.terrain[0].y,ground:0});
  const base=frame(0);for(const f of w.dogs)Object.assign(f,{y:bridge.y,ground:3});
  let shot;for(let i=1;i<140;i++)shot=frame(i*16);
  assert(base.y-shot.y>170);assert(shot.z>=base.z*.95);
  assert(340+(bridge.y-shot.y)*shot.z<600);
});

test('each CPU can board either Signal lift and reach a rival on the cabin in a full lift cycle plus approach',()=>{
  for(const dog of Object.keys(roster))for(const lane of [425,1225]){
    const w=new PackBattle([{dog},{dog:'pip'}],'signal',83),[f,rival]=w.dogs,bridge=w.terrain[3];
    f.x=lane;Object.assign(rival,{x:(bridge.x1+bridge.x2)/2,ground:3,y:bridge.y});
    for(let i=0;i<610 && f.ground!==3;i++)w.frame([w.cpuSeat(0),empty]);
    assert.equal(f.ground,3,[dog,lane]);assert.equal(f.stocks,3);
  }
});

function setLowerRival(w,slot,target,from,to,dir){
  const upper=w.terrain[from],lower=w.terrain[to],f=w.dogs[slot],r=w.dogs[target];
  Object.assign(f,{x:(dir>0?upper.x2:upper.x1)-dir*140,y:upper.y,ground:from,face:dir});
  Object.assign(r,{x:(lower.x1+lower.x2)/2,y:lower.y,ground:to,face:-dir});
}

test('every CPU contests a lower cage, basket and signal track with real movement and contact',()=>{
  for(const [stage,from,to,dir] of [['foundry',0,4,1],['foundry',1,4,-1],['foundry',2,4,1],
      ['viaduct',0,1,-1],['viaduct',0,2,1],['signal',3,0,-1],['signal',1,0,-1],['signal',2,0,1]]){
    for(const dog of Object.keys(roster))for(const seed of [7,43,91]){
      const line=[{dog},{dog:'brisket'}],w=new PackBattle(line,stage,seed),[f,foe]=w.dogs;
      setLowerRival(w,0,1,from,to,dir);
      let left=false;const events=[];
      w.emit=(name,e)=>{if(e.f===f && name==='platformDrop')events.push(name);};
      for(let n=0;n<150 && foe.damage===0;n++){
        w.frame([w.cpuSeat(0),empty]);left||=f.ground<0;assert.equal(f.stocks,3);
      }
      assert(left && foe.damage>0,[stage,from,to,dog,seed]);
      if(from===3 && stage==='signal')assert(events.includes('platformDrop'));
    }
  }
});

test('a lower route releases a contested roof and commits to safe ground if the airborne target leaves',()=>{
  const w=new PackBattle(seats,'foundry',34),[a,b,c,d]=w.dogs;
  a.x=250;b.x=1350;setLowerRival(w,2,3,0,4,1);
  assert(w.cpuSeat(2));assert.equal(w.brains[2].lowerLanding.target,3);
  a.x=c.x-30;w.cpuSeat(2);assert.equal(w.brains[2].lowerLanding,null);
  a.x=250;
  for(let i=0;i<100 && c.ground>=0;i++)w.frame([empty,empty,w.cpuSeat(2),empty]);
  assert.equal(c.ground,-1);Object.assign(d,{ground:1,x:1250,y:w.terrain[1].y});
  let landed=false;
  for(let i=0;i<90&&!landed;i++){w.frame([empty,empty,w.cpuSeat(2),empty]);landed=c.ground===4;}
  assert(landed);assert.equal(c.stocks,3);
});

test('Hold the cage grades the hit, the block and punish, and an unanswered fall for each dog from each roof',()=>{
  require('../docs/pack-ledge.js');
  for(const dog of Object.keys(roster))for(const roof of [0,1])for(const plan of ['intercept','counter','hit']){
    const w=new PackBattle([{dog},{dog:'brisket'}],'foundry',581,1),d=new DogPack.FoundryCage(w,roof);
    let result='',blockedAt=null;
    for(let n=0;n<140&&!result;n++){
      if(d.blocked && blockedAt===null)blockedAt=n;
      let input=empty;
      if(plan==='intercept' && n>=29 && n<35)input={...empty,y:-1,attack:n===32,tapped:n===32?{attack:true}:{}};
      if(plan==='counter' && blockedAt===null && w.dogs[1].attack)input={...empty,shield:true};
      if(plan==='counter' && n===blockedAt+16 && blockedAt!==null)input={...empty,attack:true,quickAttack:true,tapped:{attack:true}};
      result=d.step(w,input);
    }
    assert.equal(result,plan,[dog,roof,plan]);assert.equal(d.blocked,plan==='counter');
    if(plan!=='hit')assert.equal(w.dogs[0].damage,0);
  }
});

test('four delayed peers agree on a drop attack and platform landing when the third seat pursues the cage',()=>{
  const cast=['fern','clover','brisket','noodle'].map(dog=>({dog})),base=new PackBattle(cast,'foundry',143),mail=[];
  const clients=cast.map((_,i)=>new PackRollback(cast,'foundry',143,i,(frame,v)=>{
    for(let j=0;j<4;j++)if(j!==i)mail.push({at:frame+1+(j+frame)%4,j,i,frame,v});
  }));
  for(const w of [base,...clients.flatMap(c=>[c.world,c.known])]){
    w.dogs[0].x=250;w.dogs[1].x=1350;setLowerRival(w,2,3,1,4,-1);
  }
  let landed=false,hit=false;const moves=[];
  base.emit=(name,e)=>{if(name==='hit' && e.owner===base.dogs[2] && e.f===base.dogs[3])moves.push(e.moveId);};
  for(let n=0;n<100;n++){
    for(const m of mail.filter(m=>m.at===n))clients[m.j].receive(m.i,m.frame,m.v);
    const inputs=[empty,empty,hit?empty:base.cpuSeat(2),empty];
    base.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));hit||=base.dogs[3].damage>0;landed||=base.dogs[2].ground===4;
    clients.forEach((c,i)=>assert(c.tick(inputs[i])));
  }
  assert(hit && landed);assert(moves.includes('brisketDrop'));
  for(const m of mail.filter(m=>m.at>=100))clients[m.j].receive(m.i,m.frame,m.v);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,100);assert.deepEqual(c.known.dogs,base.dogs);assert.deepEqual(c.world.dogs,base.dogs);}
});

test('a scorecard vote keeps the lineup and reopens ready checks only when the leading choices change',()=>{
  const {r,starts,sent}=resultRoom([0,2,3]);
  r.reportFinish(0);for(const i of [2,3])r.message(i,['finish',19,0]);
  r.toggleRematch();assert.equal(r.rematchMask,1);
  r.message(2,['next-vote',18,'viaduct']);r.message(2,['next-vote',19,'canal']);assert.equal(r.voteRevision,0);
  r.message(2,['next-vote',19,'viaduct']);assert.equal(r.rematchMask,0);assert.equal(r.voteRevision,1);
  r.message(0,['rematch',19,true,0]);assert.equal(r.rematchMask,0);
  r.toggleRematch();assert.equal(r.rematchMask,1);
  r.message(3,['next-vote',19,'viaduct']);assert.equal(r.rematchMask,1);
  r.message(0,['next-vote',19,'signal']);assert.equal(r.nextVotes[0],null);
  r.message(2,['next-vote',19,'signal']);assert.equal(r.rematchMask,0);assert.equal(r.voteRevision,2);
  assert.deepEqual(new Set(r.nextLeaders()),new Set(['viaduct','signal']));
  r.message(3,['next-vote',19,'signal']);assert.equal(r.voteRevision,3);
  const earlier=r.round;r.toggleRematch();r.message(2,['rematch',19,true,3]);
  r.message(3,['rematch',19,true,1]);assert.equal(r.phase,'results');
  r.message(3,['rematch',19,true,3]);assert.equal(r.phase,'fight');assert.notEqual(r.round,earlier);
  assert.equal(r.stage,'signal');assert.deepEqual(starts[1][0],starts[0][0]);assert.equal(r.game,2);
  assert.deepEqual(sent.at(-1),['runback',earlier,r.round,'signal']);assert(r.nextVotes.every(v=>v===null));
});

test('same-stage rematches and random draws have distinct results on every eligible pool',()=>{
  const {resolveStage,stageIdsForPlayers}=DogPack;
  for(const count of [2,3,4])for(const previous of stageIdsForPlayers(count)){
    const cast=seats.slice(0,count);
    assert.equal(resolveStage(cast,()=>0,previous),previous);
    for(const vote of count===2?['random','random-duel']:['random']){
      const choices=vote==='random'?stageIdsForPlayers(count):Object.keys(DogFight.arenas);
      const eligible=choices.filter(id=>id!==previous),votes=cast.map(s=>({...s,vote}));
      assert.deepEqual(eligible.map((_,i)=>resolveStage(votes,()=>(i+.5)/eligible.length,previous)),eligible);
    }
  }
});

test('guests wait for their vote acknowledgment and discard ready input for superseded map choices',()=>{
  const {EventEmitter}=require('node:events'),c=new EventEmitter(),sent=[],starts=[];
  c.open=true;c.send=m=>sent.push(m);
  const peer={connect:()=>c},r=new PackRoom({status(){},lobby(){},start:(...args)=>starts.push(args),results(){}},seats[3]);
  r.peer=peer;r.id=3;r.phase='lobby';r.dial(peer,()=>{});
  c.emit('data',['start',[seats[0],seats[3]],'canal',43,'scorecard-stages-1']);r.reportFinish(1);
  const blank=[null,null,null,null],ours=[null,null,null,'nightmail'];
  c.emit('data',['results',43,0,blank,0,null]);r.voteNext('nightmail');assert(r.sendingVote);
  r.toggleRematch();assert.deepEqual(sent.at(-1),['next-vote',43,'nightmail']);
  c.emit('data',['results',43,0,['picnic',null,null,null],1,0]);assert(r.sendingVote);
  c.emit('data',['results',43,0,ours,2,3]);assert(!r.sendingVote);
  r.toggleRematch();assert.deepEqual(sent.at(-1),['rematch',43,true,2]);assert.equal(r.pendingRematch,true);
  c.emit('data',['results',43,0,['picnic',null,null,'nightmail'],3,0]);assert.equal(r.pendingRematch,null);
  c.emit('data',['results',43,8,ours,2,null]);assert.equal(r.rematchMask,0);
  c.emit('data',['results',43,0,['picnic','bogus',null,null],4,null]);assert.equal(r.voteRevision,3);
  c.emit('data',['runback',43,47,'bad-map']);assert.equal(starts.length,1);
  c.emit('data',['runback',43,47,'picnic']);assert.equal(starts.length,2);assert.equal(starts[1][1],'picnic');
  assert.equal(starts[1][3],1);assert.equal(r.game,2);
});

test('rooms keep the previous release’s same-stage rematch when one browser lacks the stage ballot',()=>{
  const {EventEmitter}=require('node:events'),c=new EventEmitter(),sent=[],starts=[];
  c.open=true;c.send=m=>sent.push(m);
  const peer={connect:()=>c},guest=new PackRoom({status(){},lobby(){},start:(...a)=>starts.push(a),results(){}},seats[3]);
  guest.peer=peer;guest.phase='lobby';guest.id=3;guest.dial(peer,()=>{});
  c.emit('data',['start',[seats[0],seats[3]],'canal',43]);assert.equal(guest.canVoteNext,false);assert.equal(guest.crowdHits,false);
  guest.reportFinish(0);c.emit('data',['results',43,0]);assert.equal(guest.phase,'results');
  const before=sent.length;guest.voteNext('signal');assert.equal(sent.length,before);
  guest.toggleRematch();assert.deepEqual(sent.at(-1),['rematch',43,true]);
  c.emit('data',['results',43,8]);assert.equal(guest.pendingRematch,null);
  c.emit('data',['runback',43,44]);assert.equal(guest.game,2);assert.equal(starts[1][1],'canal');

  const {r,starts:games}=resultRoom([0,3]);r.phase='lobby';
  r.peers.set(3,{open:true,send(){}});r.publish();assert.equal(r.canVoteNext,false);
  r.begin(r.seats,'signal',51);r.reportFinish(1);r.message(3,['finish',51,1]);
  r.message(3,['next-vote',51,'canal']);assert(r.nextVotes.every(v=>v===null));
  r.message(3,['rematch',51,true]);r.toggleRematch();
  assert.equal(r.phase,'fight');assert.equal(games.at(-1)[1],'signal');
  r.back();r.peers.get(3).scorecardStages=true;r.publish();assert.equal(r.canVoteNext,true);
});

test('four recovery portraits stay separated along shared edges and inside the unobstructed arena',()=>{
  global.DogArt={draw(){}};global.matchMedia=()=>({matches:false});
  require('../docs/render.js');require('../docs/pack-art.js');
  for(const [width,height,top,bottom] of [[320,640,94,445],[390,844,82,650],[844,390,84,224],[356,286,83,175],[1920,750,54,660]]){
    const w=new PackBattle(seats,'foundry',77),cam={x:width/2,y:height/2,z:1};
    for(const f of w.dogs)Object.assign(f,{respawning:0,stockLift:null,ground:-1});
    for(const [x,y] of [[-44,top-17],[width+37,bottom+22],[width/2,top-3],[width/2,bottom+23]]){
      for(const f of w.dogs)Object.assign(f,{x,y:y+f.stats.height/2});
      const state=JSON.stringify(w.dogs);
      const markers=DogPack.groupInsets(w,cam,width,height,top,bottom,3);
      assert.deepEqual(markers.map(m=>m.f.index),[3,0,1,2]);assert.equal(JSON.stringify(w.dogs),state);
      const boxes=markers.map(m=>({x:m.px,y:m.py,w:90*m.scale,h:62*m.scale}));
      for(const [i,a] of boxes.entries()){
        assert(a.x-a.w/2>=0 && a.x+a.w/2<=width && a.y-a.h/2>=top && a.y+a.h/2<=bottom);
        for(const b of boxes.slice(i+1))assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2 || Math.abs(a.y-b.y)>=(a.h+b.h)/2);
      }
    }
    for(const [i,f] of w.dogs.entries()){
      f.x=[width*.082,-3,width*.83,width*.046][i];
      f.y=(i?bottom+110:top-110)+f.stats.height/2;
    }
    const shallow=DogPack.groupInsets(w,cam,width,height,top,bottom,0);
    for(const [i,a] of shallow.entries())for(const b of shallow.slice(i+1))
      assert(Math.abs(a.px-b.px)>=90*a.scale || Math.abs(a.py-b.py)>=62*a.scale);
    const [off,guard,lift,out]=w.dogs;
    Object.assign(off,{x:-5,y:top+69+off.stats.height/2});
    Object.assign(guard,{x:16,y:top+94,ground:0});
    lift.stockLift={ready:true};out.stocks=0;
    const [m,...extra]=DogPack.groupInsets(w,cam,width,height,top,bottom,0);
    assert.equal(m.f,off);assert.equal(extra.length,0);
    assert(m.px-45*m.scale>guard.x+guard.stats.width || m.py+31*m.scale<=guard.y-guard.stats.height-22 || m.py-31*m.scale>=guard.y+5);
    off.x=width/2;assert.equal(DogPack.groupInsets(w,cam,width,height,top,bottom,0).length,0);
    off.x=-5;off.respawning=1;assert.equal(DogPack.groupInsets(w,cam,width,height,top,bottom,0).length,0);
  }
});

test('the seat portrait uses the same mirror coat on every frame of a rollback match',()=>{
  const lineup=[0,1,2,3].map(i=>({slot:i,dog:'fern',source:i===1?'off':'cpu'}));
  assert.equal(DogPack.seatCoat(lineup,3),2);assert.equal(DogPack.seatCoat(lineup,3,'otis'),0);
  lineup[1].source='keys0';
  const match=new PackRollback(lineup,'signal',615,2,()=>{});
  match.slowRoom=true;
  for(const w of [match.world,match.known])assert.deepEqual(w.dogs.map(f=>w.coatFor(f.index)),[0,1,2,3]);
  for(let n=0;n<12;n++){
    assert(match.tick(empty));
    assert.deepEqual(match.world.dogs.map(f=>match.world.coatFor(f.index)),[0,1,2,3]);
  }
  assert(match.waiting);assert(!match.tick(empty));
  for(let n=0;n<14;n++)for(const i of [0,1,3])match.receive(i,n,DogOnline.pack({...empty,x:n<5?.7:0},true));
  for(let n=12;n<14;n++)assert(match.tick(empty));match.confirm();assert.equal(match.confirmed,14);
  for(const w of [match.world,match.known]){w.knockouts([w.dogs[2]]);assert.equal(w.coatFor(2),2);}
});
test('four close fighters retain separate tags at both edges and through the online player’s return',()=>{
  require('../docs/pack-art.js');
  const cast=seats.map(s=>({...s,name:'Railway Champion'})),w=new PackBattle(cast,'viaduct',4,3,2);
  const ctx={measureText:label=>({width:9*label.length})};w.matchFrames=120;
  for(const [width,height,zoom,top,bottom] of [[320,620,.25,49,480],[844,390,1.12,60,310],[1280,720,1.6,55,620]]){
    for(const x of [2,width/2,width-2])for(const y of [top+24,(top+bottom)/2,bottom-14]){
      const camera={x:805,y:430,z:zoom};
      w.dogs.forEach(f=>Object.assign(f,{x:(x-width/2)/zoom+805,y:(y-height/2)/zoom+430+f.stats.height/2}));
      const tags=DogPack.fighterTags(ctx,w,cast,camera,width,height,top,bottom,2);
      assert.equal(tags.length,4);assert.equal(tags[0].seat,2);assert(tags[0].yours && !tags[0].label.includes('YOU'));
      tags.forEach((t,i)=>{
        assert(t.label.includes('P'+(t.seat+1)));
        assert(t.x>=0 && t.x+t.width<=width && t.y>=top && t.y+t.height<=bottom);
        for(const q of tags.slice(i+1))assert(t.x+t.width<=q.x || q.x+q.width<=t.x || t.y+t.height<=q.y || q.y+q.height<=t.y,JSON.stringify([t,q]));
      });
    }
  }
  w.dogs[2].stockGuard=1;w.dogs[1].absent=true;w.dogs[3].x=-5000;
  const tags=DogPack.fighterTags(ctx,w,cast,{x:805,y:430,z:1.6},1280,720,55,620,2);
  assert.equal(tags.length,2);assert.match(tags[0].label,/^YOU/);
});

test('staggered platform heights leave room for every tag beside the phone HUD',()=>{
  require('../docs/pack-art.js');
  const cast=seats.map(s=>({...s,name:'Railway Champion'})),w=new PackBattle(cast,'signal',91,3,2);
  const rng=DogFight.seededRandom(30),ctx={measureText:s=>({width:s.length*9})};
  for(const [width,height,top,bottom] of [[320,700,49,480],[390,844,50,620],[844,390,55,249],[1280,720,55,630]]){
    for(let n=0;n<2000;n++){
      const z=.22+rng()*1.4,x=rng()*width,y=top+rng()*(bottom-top);
      w.matchFrames=n%120;
      for(const f of w.dogs){
        const px=Math.min(width-1,Math.max(1,x+(rng()-.5)*145));
        const py=Math.min(bottom-1,Math.max(top+1,y+(rng()-.5)*100));
        f.x=(px-width/2)/z;f.y=(py-height/2)/z+f.stats.height/2;
      }
      const tags=DogPack.fighterTags(ctx,w,cast,{x:0,y:0,z},width,height,top,bottom,2);
      // Include fighters partly outside the playable frame, even if they have no tag of their own.
      for(const t of tags)for(const f of w.dogs){
        const cx=width/2+f.x*z,cy=height/2+(f.y-f.stats.height/2)*z;
        const hw=f.stats.width*z*.6,hh=f.stats.height*z*.36;
        assert(t.x>=cx+hw || t.x+t.width<=cx-hw || t.y>=cy+hh || t.y+t.height<=cy-hh,
          'P'+(t.seat+1)+' covered P'+(f.index+1)+' at '+width+' frame '+n);
      }
      for(const [i,t] of tags.entries())for(const q of tags.slice(i+1))
        assert(t.x+t.width<=q.x+.01 || q.x+q.width<=t.x+.01 || t.y+t.height<=q.y+.01 || q.y+q.height<=t.y+.01);
    }
  }
});

test('offscreen portraits use the live action pose, fighter skin and mirror-match coat',()=>{
  global.matchMedia=()=>({matches:false});require('../docs/render.js');
  const w=new PackBattle([{dog:'fern'},{dog:'otis'},{dog:'fern'},{dog:'otis'}],'viaduct',91),calls=[];
  global.DogArt={draw(ctx,skin,x,y,options){calls.push([skin,options.coat,options.pose,options.face]);}};
  for(const [i,f] of w.dogs.entries()){
    Object.assign(f,{ground:-1,face:i%2?-1:1,vy:180});
    DogFightView.FightView.prototype.drawEdgePortrait({},f,0,0,1,w);
  }
  assert.deepEqual(calls.map(([skin,coat])=>[skin,coat]),[['fern',0],['otis',0],['fern',1],['otis',1]]);
  assert(calls.every(([, ,pose,face],i)=>pose===DogFightView.thumbnailTools.pose(w.dogs[i],null)[0] && pose!=='idle' && face===w.dogs[i].face));
});

function arrangeCrossfire(w){
  for(const f of w.dogs){
    const x={noodle:800,brisket:715,pip:848,fern:1340}[f.skin];
    Object.assign(f,{x,y:w.terrain[0].y,face:f.skin==='pip'?-1:1,ground:0,invuln:0,respawning:0,damage:f.skin==='noodle'?80:0});
  }
}
function crossfireInputs(w,n){
  return w.dogs.map(f=>f.skin==='brisket' && n===0?{...empty,jump:true}:
    f.skin==='brisket' && n===12?{...empty,x:.8,attack:true}:f.skin==='pip' && n===17?{...empty,attack:true}:empty);
}
test('simultaneous body hits share damage, preserve one launch and award its KO across all seat orders',()=>{
  function permutations(list){return list.length?list.flatMap((id,i)=>permutations(list.filter((_,j)=>j!==i)).map(order=>[id,...order])):[[]];}
  let reference;
  for(const dogs of permutations(['noodle','brisket','pip','fern'])){
    const w=new PackBattle(dogs.map(dog=>({dog})),'viaduct',581),hits=[];
    arrangeCrossfire(w);const target=w.dogs.find(f=>f.skin==='noodle');
    w.emit=(type,e)=>{if(type==='hit' && e.f===target)hits.push([w.matchFrames,e.owner.skin,e.damage,!!e.supporting]);};
    for(let n=0;n<20;n++)w.frame(crossfireInputs(w,n));
    assert.deepEqual(hits,[[20,'pip',4,true],[20,'brisket',11,false]]);
    assert.equal(target.damage,95);assert.equal(w.dogs[target.lastContact.by].skin,'brisket');
    const state=[target.vx,target.vy,target.stun,target.hitShift.remaining];reference??=state;
    assert.deepEqual(state,reference);assert(target.vx>0 && target.tumble.pending);
    for(const id of ['brisket','pip']){const f=w.dogs.find(f=>f.skin===id);assert(f.contactTime>0);assert.equal(f.moveHistory.length,1);}
    const credit=w.dogs.find(f=>f.skin==='brisket');w.knockouts([target]);assert.equal(w.standings().find(r=>r.seat===credit.index).kos,1);
  }
});
test('equal clean launches use the match seed and triple contacts land just once per fighter',()=>{
  function twin(seed,third){
    const dogs=third?['brisket','brisket','noodle','pip']:['brisket','brisket','noodle'];
    const w=new PackBattle(dogs.map(dog=>({dog})),'viaduct',seed),target=w.dogs[2],hits=[];
    for(const [i,f] of w.dogs.entries()){
      Object.assign(f,{x:[744,856,800,800][i],y:i===3?455:480,ground:-1,invuln:0,respawning:0,face:i===1?-1:1});
      if(i===2)continue;
      const id=i===3?'pipJab':'brisketRam',m=DogFight.moves[id];
      f.attack={...m,moveId:id,name:i===3?'jab':'aerial',aim:0,time:m.start};
    }
    target.damage=80;
    w.emit=(type,e)=>{if(type==='hit' && e.f===target)hits.push(e);};
    w.resolveMelee();const winner=target.lastContact.by;
    w.resolveMelee();assert.equal(hits.length,third?3:2);assert.equal(target.damage,third?110:106);
    assert.equal(hits.filter(e=>!e.supporting).length,1);assert([0,1].includes(winner));return winner;
  }
  const winners=new Set();
  for(let seed=1;seed<=64;seed++){const trialSeed=Math.imul(seed,2654435761)>>>0,a=twin(trialSeed,false);assert.equal(a,twin(trialSeed,false));winners.add(a);}
  assert.equal(winners.size,2);twin(581,true);
});
test('delayed four-player inputs and mixed-version rules reproduce the corresponding local crossfire',()=>{
  const cast=['brisket','pip','noodle','fern'].map(dog=>({dog}));
  for(const enabled of [true,false])for(const parry of [true,false]){
    const w=new PackBattle(cast,'viaduct',581),mail=[],clients=cast.map((_,i)=>new PackRollback(cast,'viaduct',581,i,(n,v)=>{
      for(let j=0;j<4;j++)if(i!==j)mail.push({at:n+1+(i+j)%5,i,j,n,v});
    },0,enabled));
    w.crowdHits=enabled;
    for(const world of [w,...clients.flatMap(c=>[c.world,c.known])])arrangeCrossfire(world);
    const deliver=m=>assert(clients[m.j].receive(m.i,m.n,m.v));
    for(let n=0;n<40;n++){mail.filter(m=>m.at===n).forEach(deliver);const row=crossfireInputs(w,n);
      if(parry)row[2]={...empty,shield:n<18};
      w.frame(row.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));clients.forEach((c,i)=>assert(c.tick(row[i])));}
    mail.filter(m=>m.at>=40).forEach(deliver);assert.equal(w.dogs[2].lastContact?.by,enabled?(parry?undefined:0):1);
    for(const c of clients){c.confirm();assert.equal(c.confirmed,40);assert.deepEqual(c.known.dogs,w.dogs);assert.deepEqual(c.world.dogs,w.dogs);}
  }
});
test('Cover both sides grades a real double block and explains a simultaneous launch on all six dogs',()=>{
  require('../docs/pack-spacing.js');
  for(const dog of Object.keys(roster))for(const guard of [false,true]){
    const w=new PackBattle([dog,'brisket','pip'].map(dog=>({dog})),'viaduct',581),trial=new DogPack.CrossfireDrill(w);
    let result='';while(!result && trial.frames<100)result=trial.step(w,guard?{...empty,shield:true}:empty);
    assert.equal(result,guard?'clear':'hit');assert.equal(w.dogs[0].damage,guard?55:70);
    assert.equal(trial.feedback(result)[0],guard?'Both sides covered':'Caught between them');
  }
});

test('one release parries attacks on the same frame and leaves a later jab free to land',()=>{
  for(const enabled of [true,false])for(const stagger of [0,1])for(const reverse of [true,false]){
    const cast=(reverse?['pip','brisket','noodle','fern']:['brisket','pip','noodle','fern']).map(dog=>({dog}));
    const w=new PackBattle(cast,'viaduct',581),out=[];
    arrangeCrossfire(w);w.crowdHits=enabled;const f=w.dogs[2],face=f.face;
    w.emit=(type,e)=>{if((type==='hit' || type==='parry') && e.f===f)out.push([w.matchFrames,type,e.owner.skin]);};
    for(let n=0;n<24;n++){
      const row=crossfireInputs(w,n);row[2]={...empty,shield:n<18};
      row[cast.findIndex(s=>s.dog==='pip')]={...empty,attack:n===17+stagger};w.frame(row);
    }
    assert.equal(out.length,2);
    if(enabled && !stagger){
      assert(out.every(([tick,type])=>tick===20 && type==='parry'));assert.equal(f.damage,80);
      assert.equal(f.parryFace,face);assert(w.dogs.filter(a=>['pip','brisket'].includes(a.skin)).every(a=>a.stun>0));
    }else{
      assert.equal(out[0][1],'parry');assert.equal(out[1][1],'hit');assert(f.damage>80);
      if(stagger)assert.deepEqual(out[1],[21,'hit','pip']);
    }
  }
  for(const dog of Object.keys(roster)){
    const w=new PackBattle([dog,'brisket','pip'].map(dog=>({dog})),'viaduct',581),trial=new DogPack.CrossfireDrill(w);
    let result;for(let n=0;n<100 && !result;n++)result=trial.step(w,{...empty,shield:n<48});
    assert.equal(result,'parried');assert.equal(trial.feedback(result)[0],'Double parry');
  }
});

test('group countdown shows the entire stage and flows into a shot clear of the actual top and bottom HUD',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  for(const id of Object.keys(stages))for(const [width,height,top,bottom] of [[1280,720,45,71],[844,390,85,95],[390,844,65,110]]){
    const w=new PackBattle(seats,id,53);
    const view=(now,opening)=>({...DogPack.cameraFrame(w,width,height,now,0,bottom,false,top,opening)});
    const start=view(0,true),project=(c,x,y)=>[width/2+(x-c.x)*c.z,height/2+(y-c.y)*c.z];
    for(const p of w.terrain){
      assert(project(start,p.x1,p.y)[0]>=0);assert(project(start,p.x2,p.y)[0]<=width);
      assert(project(start,p.x1,p.y)[1]<=height-bottom);
    }
    const first=view(16,false);assert(Math.abs(first.z/start.z-1)<.06);
    for(let n=2;n<180;n++)view(n*16,false);
    const shot=view(3000,false);
    for(const f of w.dogs){assert(project(shot,f.x,f.y-f.stats.height-33)[1]>=top-1);assert(project(shot,f.x,f.y)[1]<=height-bottom+1);}
  }
});

test('all team pairings spawn on opposing sides of safe decks and aim at the other side',()=>{
  for(const stage of Object.keys(stages))for(const partner of [1,2,3]){
    const w=new PackBattle(seats,stage,74,3,partner);
    for(const f of w.dogs){
      const red=f.index===0 || f.index===partner;
      assert.equal(w.team(f),red?'Red':'Blue');assert.equal(f.face,red?1:-1);
      assert.equal(f.y,w.terrain[f.ground].y);
      const rivals=w.opponents(f);assert.equal(rivals.length,2);
      assert(rivals.every(r=>red?r.x>f.x:r.x<f.x));
    }
  }
  const w=new PackBattle(seats,'viaduct',74,3,1);
  grabPairs(w,[500,505,700,1170]);let target;
  w.cpu=(dt,f,r)=>{target=r;return empty;};w.cpuSeat(0);assert.equal(target,w.dogs[2]);
  assert.equal(new PackBattle(seats.slice(0,3),'signal',3,3,1).teamPartner,0);
});

test('a jab or standing grab reaches through an ally to the opposing fighter',()=>{
  const cast=seats.map(()=>({dog:'pip'}));
  for(const action of ['attack','grab']){
    const w=new PackBattle(cast,'viaduct',23,3,1);
    grabPairs(w,[600,620,648,1150]);
    // Airborne ally overlaps the swing without pushing either grounded fighter away.
    Object.assign(w.dogs[1],{ground:-1,y:w.dogs[1].y-7});
    for(let n=0;n<18;n++)w.frame(cast.map((_,i)=>({...empty,[action]:i===0 && n===0})));
    assert.equal(w.dogs[1].damage,0);assert.equal(w.dogs[1].grip,null);
    if(action==='grab')assert.equal(w.dogs[0].grip?.target,2);else assert(w.dogs[2].damage>0);
  }
});

test('stock sharing requires a fresh chord, transfers exactly one spare stock, and preserves the team finish',()=>{
  const w=new PackBattle(seats,'foundry',31,3,2),[first,blue,ally,other]=w.dogs,shares=[];
  const step=v=>w.frame([v,empty,empty,empty]),chord={...empty,attack:true,special:true};
  w.emit=(type,e)=>{if(type==='shareStock')shares.push([e.f.index,e.donor.index]);};
  first.stocks=1;w.knockouts([first]);step(chord);assert(first.absent);
  step(empty);step({...empty,attack:true});assert(first.absent);
  step(chord);assert(first.stockLift && !first.absent);assert.equal(first.damage,0);assert.equal(ally.stocks,2);
  step(chord);assert.deepEqual(shares,[[0,2]]);assert.equal(w.stockLosses.length,1);
  w.knockouts([first]);ally.stocks=1;step(empty);step(chord);assert(first.absent);
  blue.stocks=other.stocks=1;w.knockouts([blue,other]);assert.equal(w.end,2);
  assert.deepEqual(w.standings().map(r=>[r.seat,r.place]),[[0,1],[2,1],[1,2],[3,2]]);
  const draw=new PackBattle(seats,'signal',52,1,1);draw.knockouts(draw.dogs);
  assert.equal(draw.end,-1);assert(draw.standings().every(r=>r.place===1));
});

test('a CPU uses a spare team stock and all four rollback clients agree on a late human transfer',()=>{
  const w=new PackBattle(seats,'viaduct',12,3,2);
  w.dogs[0].stocks=1;w.knockouts([w.dogs[0]]);
  for(let i=0;i<65;i++)w.frame([w.cpuSeat(0),empty,empty,empty]);assert.equal(w.dogs[2].stocks,2);assert(!w.dogs[0].absent);
  const ref=new PackBattle(seats,'signal',13,3,2),mail=[];
  const clients=seats.map((_,i)=>new PackRollback(seats,'signal',13,i,(frame,v)=>{
    for(let j=0;j<4;j++)if(i!==j)mail.push({at:frame+1+(i+j)%4,j,i,frame,v});
  },0,true,2));
  for(const sim of [ref,...clients.flatMap(c=>[c.world,c.known])]){sim.dogs[0].stocks=1;sim.knockouts([sim.dogs[0]]);}
  const deliver=m=>assert(clients[m.j].receive(m.i,m.frame,m.v));
  for(let n=0;n<50;n++){
    mail.filter(m=>m.at===n).forEach(deliver);
    const inputs=seats.map((_,i)=>({...empty,attack:i===0&&n===6,special:i===0&&n===6}));
    ref.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    clients.forEach((c,i)=>assert(c.tick(inputs[i])));
  }
  mail.filter(m=>m.at>=50).forEach(deliver);
  assert.equal(ref.dogs[2].stocks,2);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,50);for(const sim of [c.world,c.known]){
    assert.deepEqual(sim.dogs,ref.dogs);assert.deepEqual(sim.stockLosses,ref.stockLosses);
  }}
});

test('only four compatible seats can select teams and changing partners invalidates earlier ready messages',t=>{
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const sent=[],starts=[],r=new PackRoom({status(){},lobby(){},start:()=>starts.push(r.teamPartner)},seats[0]);
  r.host=true;r.phase='lobby';r.seats=structuredClone(seats);
  for(let i=1;i<4;i++)r.peers.set(i,{open:true,teamStock:true,scorecardStages:true,crowdHits:true,send:m=>sent.push(m)});
  r.publish();assert(r.canTeams);r.setTeams(1);const prior=r.teamRevision;
  r.ready();r.message(1,['ready',true,prior]);assert(r.deadline);
  r.setTeams(3);assert.equal(r.deadline,0);r.message(1,['ready',true,prior]);assert(r.seats.every(s=>!s.ready));
  for(let i=0;i<4;i++)r.message(i,['ready',true,r.teamRevision]);assert.deepEqual(starts,[3]);
  assert.equal(sent.filter(m=>m[0]==='start').at(-1)[6],3);r.back();
  r.peers.get(3).teamStock=false;r.publish();assert.equal(r.canTeams,false);assert.equal(r.teamPartner,0);
  r.setTeams(2);assert.equal(r.teamPartner,0);r.message(1,['ready',true]);assert(r.seats[1].ready);
});

test('couch teams fill open seats, preserve human bindings and return to free-for-all when a seat closes',()=>{
  require('../docs/pack-couch.js');const table=new DogPack.CouchTable(['One','Two']);
  table.setSource(1,'pad0');table.seats[0].ready=true;table.setTeams(3);
  assert.deepEqual(table.seats.map(s=>s.source),['keys0','pad0','cpu','cpu']);
  assert.equal(table.seats[1].name,'Two');assert(table.seats.every(s=>!s.ready));
  table.setSource(3,'off');assert.equal(table.teamPartner,0);assert.equal(table.lineup().length,3);
});

function startOnFoundryCage(w,index=0){
  const f=w.dogs[index],cage=w.terrain[4];
  Object.assign(f,{ground:4,x:(cage.x1+cage.x2)/2,y:cage.y,face:-1});
}
function standAtFoundryLip(w,seat,roof,gap){
  const dir=roof?1:-1,p=w.terrain[roof],f=w.dogs[seat];
  Object.assign(f,{ground:roof,x:(roof?p.x1:p.x2)+dir*gap,y:p.y,face:-dir});
}
test('all six CPUs leave the cage by the open roof in singles, free-for-all and doubles',()=>{
  for(const dog of Object.keys(roster))for(const guarded of [0,1])for(const count of [2,3,4]){
    const cast=[dog,'brisket','fern','clover'].slice(0,count).map(dog=>({dog}));
    const w=new PackBattle(cast,'foundry',81,3,count===4?1:0),f=w.dogs[0];
    startOnFoundryCage(w);
    for(const r of w.dogs.slice(1))standAtFoundryLip(w,r.index,guarded,55);
    if(count===4)standAtFoundryLip(w,1,1-guarded,0); // A teammate standing on the escape lip is safe.
    let landed=null;
    for(let n=0;n<130 && landed===null;n++){
      const cmd=w.cpuSeat(0);if(n===0)assert.equal(w.brains[0].cageExit.roof,1-guarded);
      w.frame(cast.map((_,i)=>i===0?cmd:empty));
      if(f.ground===0 || f.ground===1)landed=f.ground;
    }
    assert.equal(landed,1-guarded,[dog,guarded,count]);assert.equal(f.stocks,3);
  }
});
test('a clear cage exit follows the rival, a crowded lip loses to light cover, and a nearby cage fight takes priority',()=>{
  const w=new PackBattle(seats,'foundry',42,3),f=w.dogs[0];
  for(const roof of [0,1]){
    startOnFoundryCage(w);
    for(const r of w.dogs.slice(1))standAtFoundryLip(w,r.index,roof,180+35*r.index);
    w.cpuSeat(0);assert.equal(w.brains[0].cageExit.roof,roof);w.brains[0].cageExit=null;
    standAtFoundryLip(w,1,roof,25);standAtFoundryLip(w,2,roof,57);standAtFoundryLip(w,3,1-roof,42);
    w.cpuSeat(0);assert.equal(w.brains[0].cageExit.roof,1-roof);
    Object.assign(f,{stun:.25,ground:-1});w.cpuSeat(0);assert.equal(w.brains[0].cageExit,null);f.stun=0;
  }
  startOnFoundryCage(w);startOnFoundryCage(w,2);w.dogs[2].x+=21;
  w.cpuSeat(0);assert.equal(w.brains[0].cageExit,null);
});
test('the cage route survives a mid-jump save and late steering reproduces the same landing on all four peers',()=>{
  const ref=new PackBattle(seats,'foundry',228,3,2),copy=new PackBattle(seats,'foundry',7,3,2),mail=[];
  const clients=seats.map((_,i)=>new PackRollback(seats,'foundry',228,i,(n,v)=>{
    for(let j=0;j<4;j++)if(i!==j)mail.push({at:n+1+(i+j)%4,j,i,n,v});
  },0,true,2));
  for(const w of [ref,...clients.flatMap(c=>[c.known,c.world])]){
    startOnFoundryCage(w);standAtFoundryLip(w,1,0,32);standAtFoundryLip(w,2,1,4);standAtFoundryLip(w,3,1,220);
  }
  const deliver=m=>assert(clients[m.j].receive(m.i,m.n,m.v));let saved=false,landed=false;
  for(let n=0;n<100;n++){
    mail.filter(m=>m.at===n).forEach(deliver);
    const local=ref.cpuSeat(0),inputs=[local,empty,empty,empty],actual=inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true)));
    if(saved){assert.deepEqual(copy.cpuSeat(0),local);copy.frame(actual);}
    ref.frame(actual);clients.forEach((c,i)=>assert(c.tick(inputs[i])));
    if(saved){assert.deepEqual(copy.dogs,ref.dogs);assert.deepEqual(copy.brains,ref.brains);}
    else if(ref.dogs[0].ground<0 && ref.brains[0].cageExit){copy.copyFightFrom(ref);saved=true;}
    landed ||= ref.dogs[0].ground===1;
  }
  assert(saved && landed);mail.filter(m=>m.at>=100).forEach(deliver);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,100);for(const w of [c.known,c.world])assert.deepEqual(w.dogs,ref.dogs);}
});
test('each dog can land on the cage and escape either guard, and taking the covered roof earns a different result',()=>{
  require('../docs/pack-ledge.js');
  for(const dog of Object.keys(roster))for(const guard of [0,1])for(const choice of ['open','guard','wait']){
    const w=new PackBattle([{dog},{dog:'brisket'}],'foundry',581,1),drill=new DogPack.FoundryExit(w,guard);
    let result='',jumpFrame=null;
    while(!result && drill.frames<=360){
      if(drill.onCage)jumpFrame??=drill.frames+3;
      const ready=choice!=='wait' && jumpFrame!==null && drill.frames>=jumpFrame;
      result=drill.step(w,ready?{...empty,x:(guard?1:-1)*(choice==='open'?-1:1),jump:true}:empty);
    }
    assert(drill.onCage);
    if(choice==='open'){assert.equal(result,'clear');assert.equal(w.dogs[0].ground,1-guard);assert.match(drill.feedback(result)[1],guard?/left/:/right/);}
    else if(choice==='guard')assert(['caught','covered'].includes(result),result);else assert.equal(result,'timeout');
  }
});

test('stock clocks rank every seat at the buzzer, settle the last frame first and honor the untimed rule',()=>{
  for(const stage of Object.keys(stages))for(const count of [2,3,4]){
    const cast=seats.slice(0,count),w=new PackBattle(cast,stage,115,3,0,3);
    assert.equal(w.clockFrames,10800);const leader=w.dogs.at(-1);
    w.dogs.forEach(f=>f.stocks=f===leader?3:1);
    w.clockFrames=301;const beats=[];w.emit=(name,e)=>{if(name==='clockBeat')beats.push(e.seconds);};
    for(let i=0;i<301;i++)w.frame(cast.map(()=>empty));
    assert.deepEqual(beats,[5,4,3,2,1]);assert.equal(w.end,leader.index);assert.equal(w.endReason,'time');
    assert.deepEqual(w.standings().map(r=>r.place),[1,...Array(count-1).fill(2)]);
  }
  const w=new PackBattle(seats,'viaduct',114,2,0,5),f=w.dogs[3];w.clockFrames=1;
  w.dogs[0].stocks=3;f.stocks=3;Object.assign(f,{ground:-1,x:w.blastBounds().right+80});
  w.frame(seats.map(()=>empty));assert.equal(f.stocks,2);assert.equal(w.end,0);assert.equal(w.suddenDeath,null);
  const off=new PackBattle(seats,'signal',8,1,0,0);off.frame(seats.map(()=>empty));assert.equal(off.clockFrames,null);
  off.knockouts(off.dogs);assert.equal(off.end,-1);
});
test('only tied leaders restart at 300 percent and keep regulation placings while the lines close in',()=>{
  for(const stage of Object.keys(stages)){
    const w=new PackBattle(seats,stage,11,3,0,7),[,second,third,fourth]=w.dogs;
    w.dogs[0].stocks=1;w.knockouts([w.dogs[0]]);second.stocks=2;third.stocks=fourth.stocks=3;
    w.clockFrames=1;w.frame(seats.map(()=>empty));
    assert.deepEqual(w.dogs.map(f=>f.absent),[true,true,false,false]);
    assert(w.dogs.slice(2).every(f=>f.damage===300 && f.stocks===1));
    assert(third.x<fourth.x && third.face===1 && fourth.face===-1);
    assert.equal(w.stockLosses.length,1);assert.equal(w.suddenDeath.cause,'time');
    const initial=w.blastBounds();const inputs=seats.map((_,i)=>({...empty,x:i%2?1:-1}));
    w.frame(inputs);assert.deepEqual(w.dogs.map(f=>f.prev.x),[-1,1,-1,1]);
    for(let i=0;i<90;i++)w.frame(seats.map(()=>empty));
    w.suddenDeath.frames=1400;const close=w.blastBounds();
    assert(close.left>initial.left && close.right<initial.right && close.bottom<initial.bottom && close.top>initial.top);
    w.creditContact(fourth,third);w.knockouts([fourth]);assert.equal(w.end,2);assert.equal(w.endReason,'sudden');
    assert.deepEqual(w.standings().map(r=>[r.seat,r.place,r.kos]),[[2,1,1],[3,2,0],[1,3,0],[0,4,0]]);
  }
});
test('team timeouts use total stocks and a simultaneous final KO replays only the fighters still in contention',()=>{
  const w=new PackBattle(seats,'foundry',91,3,2,3);
  [1,3,1,1].forEach((n,i)=>w.dogs[i].stocks=n);w.clockFrames=1;w.frame(seats.map(()=>empty));
  assert.equal(w.team(w.dogs[w.end]),'Blue');assert.equal(w.endReason,'time');
  const tied=new PackBattle(seats,'signal',13,1,2,3);
  tied.knockouts([tied.dogs[0]]);tied.dogs[2].stocks=2;tied.clockFrames=1;tied.frame(seats.map(()=>empty));
  assert.deepEqual(tied.dogs.map(f=>f.stocks),[0,1,1,1]);assert.equal(tied.suddenDeath.round,1);
  tied.knockouts([tied.dogs[1]]);tied.knockouts([tied.dogs[2],tied.dogs[3]]);
  assert.equal(tied.end,null);assert.equal(tied.suddenDeath.round,2);
  assert.deepEqual(tied.dogs.map(f=>f.stocks),[0,0,1,1]);tied.knockouts([tied.dogs[2]]);assert.equal(tied.end,3);
  assert.deepEqual(tied.standings().map(r=>[r.seat,r.place]),[[1,1],[3,1],[0,2],[2,2]]);
});
test('late stock sharing at the buzzer corrects the Sudden Death roster on four rollback peers',()=>{
  const opening=6,reference=new PackBattle(seats,'viaduct',88,3,2,5),mail=[];
  const clients=seats.map((_,i)=>new PackRollback(seats,'viaduct',88,i,(n,v)=>{
    for(let j=0;j<4;j++)if(i!==j)mail.push({at:n+1+(i+j)%5,j,i,n,v});
  },opening,true,2,5));
  for(const w of [reference,...clients.flatMap(c=>[c.known,c.world])]){
    w.dogs[0].stocks=1;w.knockouts([w.dogs[0]]);w.dogs[2].stocks=2;w.dogs[1].stocks=w.dogs[3].stocks=1;w.clockFrames=3;
  }
  const deliver=m=>assert(clients[m.j].receive(m.i,m.n,m.v));
  let wrongPrediction=false;
  for(let n=0;n<122;n++){
    // The opening bell waits for all peers before advancing the simulation.
    const held=n===opening+2;
    const inputs=seats.map((_,i)=>({...empty,attack:i===0 && held,special:i===0 && held}));
    const send=mail.filter(m=>m.at===n);send.forEach(deliver);
    if(n>=opening)reference.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    clients.forEach((c,i)=>assert(c.tick(inputs[i])));
    if(n===opening-1){
      for(const packet of mail.filter(m=>m.n<opening && m.at>=opening)){packet.at=-1;deliver(packet);}
      clients.forEach(c=>{c.confirm();assert.equal(c.known.clockFrames,3);});
    }
    for(const c of clients)if(c.world.suddenDeath && c.world.dogs[0].absent){
      wrongPrediction=true;assert.equal(c.displayWorld,c.known);
    }
  }
  mail.filter(m=>m.at>=122).forEach(deliver);assert(wrongPrediction);
  assert(reference.suddenDeath && reference.dogs.every(f=>!f.absent && f.stocks===1));
  for(const c of clients){c.confirm();assert.equal(c.confirmed,122);for(const w of [c.known,c.world]){
    assert.deepEqual(w.dogs,reference.dogs);assert.deepEqual(w.suddenDeath,reference.suddenDeath);assert.deepEqual(w.stockLosses,reference.stockLosses);
  }}
});
test('a room clock change clears stale ready votes for two through four seats and negotiates an older client',t=>{
  t.mock.timers.enable({apis:['setTimeout','Date']});
  for(const count of [2,3,4]){
    const sent=[],r=new PackRoom({status(){},lobby(){},start(){}},seats[0]);
    r.host=true;r.phase='lobby';r.seats=structuredClone(seats.slice(0,count));
    for(let i=1;i<count;i++)r.peers.set(i,{open:true,teamStock:true,stockClock:true,scorecardStages:true,crowdHits:true,send:m=>sent.push(m)});
    r.publish();assert(r.canClock);r.ready();const stale=r.teamRevision;
    r.setMinutes(3);assert.equal(r.deadline,0);assert(r.seats.every(s=>!s.ready));r.message(1,['ready',true,stale]);assert(!r.seats[1].ready);
    for(let i=0;i<count;i++)r.message(i,['ready',true,r.teamRevision]);assert.equal(sent.findLast(m=>m[0]==='start')[7],3);
    r.back();r.peers.get(1).stockClock=false;r.publish();assert(!r.canClock);assert.equal(sent.at(-1)[8],null);
    r.setMinutes(5);assert.equal(r.minutes,3);r.peers.get(1).stockClock=true;r.publish();assert(r.canClock);assert.equal(sent.at(-1)[8],3);
  }
});

test('stock choices reach both rollback worlds, reset a ready countdown and fall back for an older guest',()=>{
  for(const count of [2,3,4]){
    const sent=[],r=new PackRoom({start(){},status(){},lobby(){}},seats[0]);
    r.host=true;r.phase='lobby';r.seats=structuredClone(seats.slice(0,count));r.stage=count===2?'picnic':'viaduct';
    for(let i=1;i<count;i++)r.peers.set(i,{open:true,stockClock:true,stockChoice:true,send:m=>sent.push(m)});
    r.publish();assert.equal(r.stocks,3);assert(r.canStocks);
    r.ready();const stale=r.teamRevision;assert(r.deadline>0);
    r.setStocks(4);assert.equal(r.stocks,3);r.setStocks(1);assert.equal(r.deadline,0);
    r.message(1,['ready',true,stale]);assert(!r.seats[1].ready);assert.equal(sent.at(-1)[11],1);
    for(let i=0;i<count;i++)r.message(i,['ready',true,r.teamRevision]);
    const start=sent.findLast(m=>m[0]==='start');assert.equal(start[10],1);
    for(const n of [1,2,3,5]){
      const net=new PackRollback(r.seats,r.stage,73,0,()=>{},0,true,0,7,true,2,n);
      for(const w of [net.world,net.known])assert.deepEqual(w.dogs.map(f=>f.stocks),Array(count).fill(n));
    }
    r.back();r.peers.get(1).stockChoice=false;r.publish();assert(!r.canStocks);assert.equal(r.stocks,3);
    r.setStocks(5);assert.equal(r.stocks,3);assert.equal(sent.at(-1)[11],null);
    r.peers.get(1).stockChoice=true;r.publish();assert(r.canStocks);assert.equal(r.stocks,3);
  }
});
test('in the last ten seconds the dog chases the stock leader, answers a nearby rival, and holds a safe roof when ahead',()=>{
  const w=new PackBattle(seats,'viaduct',37,1,0,3),[f,near,leader,other]=w.dogs;
  [f.x,near.x,leader.x,other.x]=[650,420,1080,1390];
  leader.stocks=2;
  const base=w.cpu.bind(w);let opponent;
  w.cpu=(dt,d,r)=>{opponent=r;return base(dt,d,r);};
  w.clockFrames=601;w.cpuSeat(0);assert.equal(opponent,near);assert(!w.brains[0].chasedLead);
  w.clockFrames=600;assert.equal(w.cpuSeat(0).x,1);assert(w.brains[0].chasedLead);
  near.x=f.x-45;w.cpuSeat(0);assert.equal(opponent,near);
  near.x=420;leader.stockGuard=.4;w.cpuSeat(0);assert.equal(opponent,near);
  leader.stockGuard=0;near.stocks=3;assert.equal(w.cpuSeat(0).x,-1);
  const roof=new PackBattle(seats,'foundry',73,1,0,3),dog=roof.dogs[0];
  roof.clockFrames=580;dog.stocks=2;
  const floor=roof.terrain[0];dog.ground=0;dog.x=floor.x1+40;dog.y=floor.y;
  for(const r of roof.dogs.slice(1)){r.ground=1;r.y=roof.terrain[1].y;r.x=1220;}
  for(let i=0;i<230;i++){
    roof.frame([roof.cpuSeat(0),empty,empty,empty]);
    assert.equal(dog.ground,0);assert(dog.x<floor.x2-25);
  }
  assert(roof.brains[0].heldCenter && dog.x>floor.x2-135);
});
test('doubles choose the vulnerable opponent by team stocks and change plans after a KO',()=>{
  const w=new PackBattle(seats,'viaduct',19,1,2,3),[f,near,mate,hurt]=w.dogs;
  [f.x,near.x,mate.x,hurt.x]=[800,545,1000,1100];w.clockFrames=500;
  near.stocks=3;hurt.damage=148;mate.stocks=1;
  assert.equal(w.teamStockLead(f),-2);assert.equal(w.cpuSeat(0).x,1);
  hurt.damage=0;assert.equal(w.cpuSeat(0).x,-1);
  mate.stocks=4;assert.equal(w.teamStockLead(f),1);w.cpuSeat(0);assert(w.brains[0].heldCenter);
  w.knockouts([mate]);assert.equal(w.teamStockLead(f),0);
  w.brains[0].heldCenter=false;w.brains[0].chasedLead=false;w.cpuSeat(0);
  assert(!w.brains[0].heldCenter && !w.brains[0].chasedLead);
});
test('Beat the bell plays a full regulation finish or earns overtime with a player KO',()=>{
  require('../docs/pack-spacing.js');
  const cast=['pip','brisket','clover','noodle'].map(dog=>({dog}));
  for(const task of ['idle','chase','hold']){
    const w=new PackBattle(cast,'viaduct',581,1,0,3);
    DogPack.setBellFinish(w,task==='hold');
    let overtime=false;
    for(let n=0;n<4500 && w.end===null;n++){
      const human=task==='idle'?empty:task==='hold'?{...empty,x:n<14?1:0,shield:n>=14 && n%105<87}:
        {...empty,x:n<4?1:0,smash:n>=4 && (n-4)%70<28,smashX:1};
      w.frame([human,...w.dogs.slice(1).map(f=>w.cpuSeat(f.index))]);
      if(w.suddenDeath)overtime=true;
    }
    assert.notEqual(w.end,null);
    if(task==='chase'){
      assert(w.stockLosses.some(l=>l.seat===1 && l.by===0 && l.frame<600));assert(overtime);
    }else{assert.equal(w.end,task==='hold'?0:1);assert.equal(w.endReason,'time');}
  }
});
test('four rollback peers reproduce a CPU chase and agree on the time winner',()=>{
  const mail=[],ref=new PackBattle(seats,'viaduct',64,1,0,3);
  const peers=seats.map((_,i)=>new PackRollback(seats,'viaduct',64,i,(n,v)=>{
    for(let j=0;j<4;j++)if(j!==i)mail.push({at:n+1+(i+j)%4,i,j,n,v});
  },0,true,0,3));
  for(const w of [ref,...peers.flatMap(c=>[c.known,c.world])]){
    w.clockFrames=35;
    w.dogs.forEach((f,i)=>{f.x=[440,185,1220,1410][i];f.stocks=i===2?2:1;});
  }
  const deliver=m=>assert(peers[m.j].receive(m.i,m.n,m.v));
  for(let n=0;n<35;n++){
    mail.filter(m=>m.at===n).forEach(deliver);
    const local=ref.cpuSeat(0);assert.equal(local.x,1);
    const inputs=[local,empty,empty,empty];
    ref.frame(inputs.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    peers.forEach((peer,i)=>assert(peer.tick(inputs[i])));
  }
  mail.filter(m=>m.at>=35).forEach(deliver);assert.equal(ref.end,2);
  for(const peer of peers){
    peer.confirm();assert.equal(peer.confirmed,35);
    for(const w of [peer.world,peer.known]){assert.deepEqual(w.dogs,ref.dogs);assert.equal(w.endReason,'time');assert.equal(w.end,2);}
  }
});

test('each dog can use either lantern to return in a four-player exchange',()=>{
  require('../docs/pack-ledge.js');
  for(const dog of Object.keys(roster))for(const right of [false,true])for(const recover of [true,false]){
    const cast=[dog,...Object.keys(roster).filter(k=>k!==dog).slice(0,3)].map(dog=>({dog}));
    const w=new PackBattle(cast,'viaduct',93,1),drill=new DogPack.LanternReturn(w,right),f=w.dogs[0];
    const mark=right?1520:90,dir=right?-1:1;
    let result='',landed=null;
    for(let n=0;n<480 && !result;n++){
      const jump=n>=12 && n<25 || landed!==null && n>=landed+4 && n<landed+20;
      const x=landed!==null?dir:Math.max(-1,Math.min(1,(mark-f.x-f.vx*.1)/20));
      result=drill.step(w,recover?{...empty,x,jump}:empty);
      if(drill.landed)landed??=n;
    }
    assert.equal(result,recover?'basket':'fall',dog+' '+right);if(recover)assert.equal(f.ground,0);
  }
});
test('the group radar stays hidden onstage, follows both launch boundaries and excludes fighters on return lifts',()=>{
  global.matchMedia??=()=>({matches:false});require('../docs/render.js');
  const w=new PackBattle(seats,'signal',34),[a,b,c,d]=w.dogs,bounds=w.blastBounds();
  const paint=[],ctx={};
  for(const name of ['clearRect','fillRect','strokeRect','save','beginPath','rect','clip','restore','moveTo','lineTo','stroke'])
    ctx[name]=(...args)=>paint.push([name,...args]);
  const radar={width:160,height:88,hidden:true,getContext:()=>ctx,getAttribute(){return this.label;},setAttribute(k,v){this.label=v;}};
  let dots;
  const view={radar,group:{labels:['P1 Fern','P2 Otis','You, P3 Noodle','P4 Clover'],key:'Numbers mark the player seats.',
    drawMarkers(ctx,active){dots=active.map(f=>f.index);}}};
  const draw=()=>DogFightView.drawRadar(view,w,0,0,1650,650);
  draw();assert(radar.hidden);assert(!paint.length);
  Object.assign(a,{ground:-1,x:bounds.left+15});Object.assign(b,{ground:-1,x:bounds.right-10});
  c.stockLift={ready:true};d.absent=true;d.stocks=0;
  draw();assert(!radar.hidden);assert.deepEqual(dots,[0,1]);assert.match(radar.label,/P1 Fern near the left boundary.*P2 Otis near the right boundary/);
  a.ground=b.ground=0;a.x=600;b.x=900;draw();assert(radar.hidden);
  w.tiebreak([a,b],'time');draw();const first=paint.filter(v=>v[0]==='strokeRect').at(-1);
  w.suddenDeath.frames=1250;draw();const late=paint.filter(v=>v[0]==='strokeRect').at(-1);
  assert(late[3]<first[3] && late[4]<first[4]);w.finishMatch(0,'sudden');draw();assert(radar.hidden);
});
test('overlapping radar numbers separate, and the map moves out of the way of a recovery card',()=>{
  const w=new PackBattle(seats,'viaduct',31),printed=[],ctx={};
  for(const name of ['beginPath','moveTo','lineTo','stroke'])ctx[name]=()=>{};
  ctx.fillRect=(x,y,width,height)=>{if(width===11 && height===15)printed.push({x,y,color:ctx.fillStyle});};
  const g={mine:2,numbers:[1,2,3,4],colors:['red','blue','red','blue']};
  DogPack.radarMarkers(ctx,w.dogs,()=>16,()=>8,{left:5,top:6,right:155,bottom:82},g);
  assert.equal(printed.length,4);assert.equal(printed[0].color,'#fff4cd');
  for(const [i,a] of printed.entries())for(const b of printed.slice(i+1))assert(Math.abs(a.x-b.x)>=11 || Math.abs(a.y-b.y)>=15);
  for(const [width,height] of [[320,640],[390,844],[844,390],[1280,720]]){
    const cam=DogPack.cameraFrame(w,width,height,0,1,85,true,50);
    const first=DogPack.radarSpot(w,cam,width,height,50,height-85,[]);assert(first);
    const marker={f:w.dogs[0],px:first.x+first.width/2,py:first.y+first.height/2,scale:.85};
    const next=DogPack.radarSpot(w,cam,width,height,50,height-85,[marker],first.slot);
    assert(next && next.slot!==first.slot);assert(next.y>=50 && next.y+next.height<=height-85);
    assert.equal(DogPack.radarSpot(w,cam,width,height,50,height-85,[],next.slot).slot,next.slot);
  }
});

test('a high jump above the signal cabin keeps its landing through a rollback display switch',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  for(const [w,h] of [[1280,720],[844,390],[390,844]]){
    const net=new PackRollback(seats,'signal',317,0,()=>{}),roof=net.world.terrain[3];
    for(const view of [net.world,net.known])for(const dog of view.dogs){
      Object.assign(dog,{ground:3,x:roof.x1+65+dog.index*25,y:roof.y});
    }
    const frame=(view,n)=>DogPack.cameraFrame(view,w,h,n*1000/60,1,80,false,55,false,net);
    const first=frame(net.world,0),startZoom=first.z;
    for(let n=1;n<=90;n++){
      const view=n<45?net.world:net.known;
      for(const dog of view.dogs){dog.ground=-1;dog.y=roof.y-165;}
      const camera=frame(view,n);
      assert.strictEqual(camera,first);
      assert(camera.z>startZoom*.82,'camera opened to include the empty rail deck');
      const feet=h/2+(roof.y-camera.y)*camera.z,head=h/2+(view.dogs[0].y-65-camera.y)*camera.z;
      assert(feet<=h-80 && head>=55);
    }
  }
});

test('Noodle waits for a low cast and lifts a reeled target before shield in duels and crowds',()=>{
  for(const dir of [-1,1])for(const extra of [[],['brisket','fern']]){
    const cast=['noodle','pip',...extra].map(dog=>({dog}));
    const w=new PackBattle(cast,'viaduct',581),[f,r]=w.dogs,deck=w.terrain[0],log=[];
    Object.assign(f,{x:800,y:deck.y,face:dir,ground:0,invuln:0});
    Object.assign(r,{x:800+99*dir,y:deck.y,face:-dir,ground:0,invuln:0});
    for(const dog of w.dogs.slice(2))dog.x=dir>0?300:1300;
    w.emit=(type,e)=>{if(type==='hit' || type==='block')log.push([type,e.moveId,e.f.index]);};
    for(let n=0;n<52;n++){
      const own=n===0?{...empty,jump:true,shortHop:true}:n<20?empty:w.cpuSeat(0);
      w.frame([own,{...empty,shield:log.length>0},...extra.map(()=>empty)]);
    }
    assert.deepEqual(log,[['hit','noodleCast',1],['hit','noodleLoopLift',1]]);
    Object.assign(f,{x:deck.x1+2,y:deck.y-36,ground:-1,vx:-90,vy:180,attack:null,command:null});
    Object.assign(r,{x:deck.x1+88,y:deck.y,ground:0,stun:0});
    assert.equal(w.cpuSlipLead(f,r,1/60),null,'unsafe landing at the lip');
  }
});
test('the normal solo CPU recognizes the clean falling rope on either side, at Arcade and Rival levels',()=>{
  for(const cpuLevel of ['arcade','rival'])for(const dir of [-1,1]){
    const log=[],w=new DogFight.Battle({mode:'solo',stage:'nightmail',p1:'pip',p2:'noodle',cpuLevel},
      (type,e)=>{if(type==='hit' || type==='block')log.push([type,e.moveId]);},DogFight.seededRandom(581));
    const [r,f]=w.dogs,deck=w.terrain[0];
    Object.assign(r,{x:600+99*dir,y:deck.y,ground:0,face:-dir,invuln:0});
    Object.assign(f,{x:600,y:deck.y-50,vy:17,ground:-1,face:dir,invuln:0});
    for(let n=0;n<36;n++)w.step(1/60,{...empty,shield:log.length>0});
    assert.deepEqual(log,[['hit','noodleCast'],['hit','noodleLoopLift']]);
  }
});
test('guided rope practice waits for each real attack, and Pip can defend only an open gap',()=>{
  require('../docs/pack-spacing.js');
  function attempt(mode,early=false,shield=true){
    const defend=mode==='defend',w=new PackBattle((defend?['pip','noodle']:['noodle','pip']).map(dog=>({dog})),'viaduct',581);
    const drill=new DogPack.SlipLeadDrill(w,mode);
    let cast=false,lift=false,paused=[0,0],result;
    for(let n=0;n<250 && !result;n++){
      let input=n===2 && !defend?{...empty,jump:true,shortHop:true}:empty;
      if(defend)input={...empty,shield:shield && (early || drill.first)};
      else if(!cast && (mode==='guide'?drill.cue.startsWith('Aim Right') && paused[0]>=23:n===(early?24:29))){
        input={...empty,x:1,quickAttack:true,attack:true,tapped:{attack:true}};cast=true;
      }else if(!lift && drill.first && (mode==='guide'?drill.cue.startsWith('Aim Up') && paused[1]>=23:
          w.dogs[0].ground>=0 && w.dogs[0].landingLag<=3/60)){
        input={...empty,y:-1,quickAttack:true,attack:true,tapped:{attack:true}};lift=true;
      }
      const frame=w.matchFrames;result=drill.step(w,input);
      if(w.matchFrames===frame)paused[Number(drill.first)]++;
    }
    if(mode==='guide')assert(paused.every(n=>n>=23));
    return result;
  }
  assert.equal(attempt('guide'),'clear');assert.equal(attempt('speed'),'clear');
  assert.equal(attempt('speed',true),'blocked');
  assert.equal(attempt('defend'),'defended');assert.equal(attempt('defend',false,false),'caught');
  assert.equal(attempt('defend',true),'guarded');
});
test('late inputs in four-player rollback preserve both the landing combo and a shieldable early cast',()=>{
  const cast=['noodle','pip','clover','fern'].map(dog=>({dog}));
  for(const early of [false,true]){
    const base=new PackBattle(cast,'viaduct',581),mail=[],log=[];
    const clients=cast.map((_,i)=>new PackRollback(cast,'viaduct',581,i,(n,v)=>{
      clients.forEach((_,j)=>{if(i!==j)mail.push({j,i,n,v,at:n+1+(i+j)%4});});
    }));
    for(const w of [base,...clients.flatMap(c=>[c.known,c.world])]){
      w.dogs.forEach((f,i)=>Object.assign(f,{x:[800,899,350,1300][i],y:w.terrain[0].y,ground:0,face:i===1?-1:1,invuln:0}));
    }
    base.emit=(type,e)=>{if(type==='hit'||type==='block')log.push([type,e.moveId]);};
    function deliver(now){for(let k=mail.length-1;k>=0;k--)if(mail[k].at<=now){
      const {i,j,n,v}=mail.splice(k,1)[0];assert(clients[j].receive(i,n,v));
    }}
    let lifted=false;
    for(let n=0;n<68;n++){
      deliver(n);
      const f=base.dogs[0],swing=early?22:27;
      let own=empty;
      if(!n)own={...empty,jump:true,shortHop:true};
      else if(n===swing)own={...empty,x:1,attack:true,quickAttack:true,tapped:{attack:true}};
      else if(!lifted && log.length && f.ground===0 && f.landingLag<=3/60){
        own={...empty,y:-1,attack:true,quickAttack:true,tapped:{attack:true}};lifted=true;
      }
      const inputs=[own,{...empty,shield:log.length>0},empty,empty];
      base.frame(inputs.map(i=>DogOnline.unpack(DogOnline.pack(i,true))));
      clients.forEach((c,i)=>assert(c.tick(inputs[i])));
    }
    deliver(Infinity);
    assert.deepEqual(log,[['hit','noodleCast'],[early?'block':'hit','noodleLoopLift']]);
    for(const c of clients){c.confirm();assert.equal(c.confirmed,68);assert.deepEqual(c.known.dogs,base.dogs);assert.deepEqual(c.world.dogs,base.dogs);}
  }
});

test('every dog can contest the far terrace uphill and downhill and reach either potting bench',()=>{
  for(const dog of Object.keys(roster))for(const [from,to] of [[2,0],[0,2],[0,3],[2,4]]){
    const w=new PackBattle([{dog},{dog:'brisket'}],'garden',983),[f,rival]=w.dogs;
    for(const [i,ground] of [from,to].entries()){
      const deck=w.terrain[ground];
      Object.assign(w.dogs[i],{ground,x:(deck.x1+deck.x2)/2,y:deck.y,face:i?-1:1});
    }
    for(let i=0;i<600 && !rival.damage && f.stocks===3;i++)w.frame([w.cpuSeat(0),empty]);
    assert(rival.damage>0 && f.stocks===3,dog+' '+from+' to '+to);
  }
});
test('separate pairs follow the local fight, regroup without a cut and use the shared shot with two humans',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  for(const [width,height] of [[390,844],[1280,720],[844,390]]){
    const w=new PackBattle(seats,'garden',56),keys=[{},{},{}];
    w.dogs.forEach((f,i)=>{const p=w.terrain[i<2?0:2];Object.assign(f,{ground:i<2?0:2,y:p.y,x:p.x1+110+70*(i%2)});});
    const cam=(n,mask,key)=>({...DogPack.cameraFrame(w,width,height,n*1000/60,mask,65,false,45,false,key)});
    let local,other,shared,previous;
    for(let i=0;i<190;i++){
      previous=local;local=cam(i,1,keys[0]);other=cam(i,8,keys[1]);shared=cam(i,9,keys[2]);
      if(i===15)assert(Math.abs(local.x-shared.x)<1);
      if(previous)assert(Math.abs(local.x-previous.x)*local.z<width*.07);
    }
    assert(local.x<480 && other.x>1100 && shared.x>600 && shared.x<950);
    for(const f of w.dogs)assert(Math.abs(f.x-shared.x)*shared.z<width/2);
    assert(Math.abs(w.dogs[0].x-local.x)*local.z<width/2 && Math.abs(w.dogs[1].x-local.x)*local.z<width/2);
    for(let n=190;n<380;n++){w.dogs[2].x=Math.max(570,w.dogs[2].x-5);w.dogs[3].x=Math.max(650,w.dogs[3].x-5);
      local=cam(n,1,keys[0]);}
    assert(!local.pairWeight);for(const f of w.dogs)assert(Math.abs(f.x-local.x)*local.z<width/2);
  }
});
test('a mixed room drops unsupported garden votes from the lobby and all random draws',()=>{
  const r=new PackRoom({lobby(){},start(){},status(){}},seats[0]);r.host=true;r.phase='lobby';r.seats=structuredClone(seats);
  for(let n=1;n<4;n++)r.peers.set(n,{open:true,garden:true,wharf:true,send(){}});
  r.publish();r.message(1,['vote','garden']);assert.equal(r.seats[1].vote,'garden');
  r.peers.get(2).garden=false;r.publish();assert.equal(r.seats[1].vote,null);
  const pool=r.stagePool();assert(!pool.includes('garden') && pool.includes('wharf'));
  for(let n=0;n<pool.length;n++)assert.notEqual(DogPack.resolveStage(r.seats,()=>(n+.5)/pool.length,undefined,pool),'garden');
});
test('late releases, Fern’s and Otis’s tilts and a charged smash converge on all four garden clients',()=>{
  const cast=['fern','otis','pip','brisket'].map(dog=>({dog})),base=new PackBattle(cast,'garden',41),mail=[];
  const clients=cast.map((_,mine)=>new PackRollback(cast,'garden',41,mine,(n,v)=>{
    for(let i=0;i<4;i++)if(i!==mine)mail.push({i,n,mine,v,at:n+1+(mine+i)%4});
  }));
  const observed=new Set();base.emit=(event,e)=>{if(event==='hit')observed.add(e.moveId);};
  for(const w of [base,...clients.flatMap(c=>[c.known,c.world])]){
    w.dogs.forEach((f,i)=>Object.assign(f,{x:[180,418,249,348][i],face:i===1?-1:1,y:w.terrain[0].y,ground:0,damage:i===3?110:0}));
  }
  for(let n=0;n<145;n++){
    for(const m of mail.filter(m=>m.at===n))assert(clients[m.i].receive(m.mine,m.n,m.v));
    const row=cast.map((_,i)=>({...empty,quickAttack:true,attack:i<2 && n===0,y:i<2 && n===0?1:0,
      jump:i===2 && n>=32 && n<38,smash:i===1 && n>=38 && n<99}));
    base.frame(row.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    if(n===38)assert(base.dogs[2].shortHopFlight);
    clients.forEach((c,i)=>assert(c.tick(row[i])));
  }
  for(const m of mail.filter(m=>m.at>=145))assert(clients[m.i].receive(m.mine,m.n,m.v));
  assert(observed.has('fernHook') && observed.has('otisCinderSweep'));
  for(const c of clients){c.confirm();assert.equal(c.confirmed,145);
    assert.deepEqual(c.known.dogs,base.dogs);assert.deepEqual(c.world.dogs,base.dogs);}
});
test('all four rollback seats agree on the eight signature aerials with delayed directional attacks',()=>{
  const cast=['fern','otis','fern','otis'].map(dog=>({dog})),base=new PackBattle(cast,'viaduct',13),mail=[],seen=new Set();
  const clients=cast.map((_,mine)=>new PackRollback(cast,'viaduct',13,mine,(n,value)=>{
    for(let i=0;i<4;i++)if(i!==mine)mail.push({i,mine,n,value,at:n+1+(mine+i)%4});
  }));
  for(let n=0;n<400;n++){
    for(const m of mail.filter(m=>m.at===n))assert(clients[m.i].receive(m.mine,m.n,m.value));
    const at=n%100,direction=Math.floor(n/100),row=base.dogs.map(f=>({...empty,jump:at<11,attack:at===12,
      x:at===12 && direction===1?-f.face:0,y:at===12?(direction===2?-1:direction===3?1:0):0}));
    base.frame(row.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    if(at===12)for(const f of base.dogs)if(f.attack?.airSide)seen.add(f.attack.moveId);
    clients.forEach((c,i)=>assert(c.tick(row[i])));
  }
  for(const m of mail.filter(m=>m.at>=400))assert(clients[m.i].receive(m.mine,m.n,m.value));
  const expected=['fern','otis'].flatMap(k=>['neutral','back','up','down'].map(side=>DogFight.kits[k].air[side]));
  assert.deepEqual([...seen].sort(),expected.sort());
  for(const client of clients){client.confirm();assert.equal(client.confirmed,400);
    assert.deepEqual(client.known.dogs,base.dogs);assert.deepEqual(client.world.dogs,base.dogs);}
});
test('all eighteen tilt studies land the selected attack, including the high heel and the second bell swing',()=>{
  require('../docs/fighter-lessons.js');
  for(const dog of Object.keys(roster))for(const side of ['forward','up','down']){
    const hits=[],demo=new FighterSchool.Demonstration(dog,'tilt-'+side,0,(event,e)=>{if(event==='hit')hits.push(e.moveId);});
    for(let i=0;i<220 && !demo.ended;i++)demo.step();
    assert(demo.trial.done && !demo.trial.missed,dog+' '+side);
    assert(hits.includes(DogFight.kits[dog].tilts[side]));
    if(dog==='fern' && side==='up')assert.match(demo.trial.info.success,/heel tip.*8%/i);
    if(dog==='otis' && side==='up')assert.match(demo.trial.info.success,/front swing.*9%/i);
  }
});
test('a fresh Bolt Kick finishes Brisket at 120 percent without increasing its zero-percent launch',()=>{
  function hit(percent,charge,revision){
    const w=new DogFight.Battle({mode:'local',stage:'nightmail',p1:'pip',p2:'brisket',fetch:false,combatRevision:revision});
    const [f,r]=w.dogs;w.dogs.forEach((dog,i)=>Object.assign(dog,{x:720+62*i,ground:0,y:w.terrain[0].y,face:i?-1:1}));
    let speed,damage;r.damage=percent;w.emit=(type,e)=>{if(type==='hit' && e.f===r){speed=e.speed;damage=e.damage;}};
    for(let n=0;n<260 && r.stocks===3;n++)w.step(1/60,{...empty,smash:n<charge},empty);
    return {ko:r.stocks<3,speed,damage};
  }
  for(const hold of [1,61])assert.deepEqual(hit(0,hold,2),hit(0,hold,1));
  const old=hit(120,1,1),fresh=hit(120,1,2);assert(!old.ko && fresh.ko && fresh.speed>old.speed*1.14);
  assert.equal(fresh.damage,old.damage);assert(hit(120,61,2).speed>fresh.speed);
});

test('four couch seats can short hop and full hop while a clash resolves at the other end of the stage',()=>{
  const cast=['fern','clover','pip','brisket'].map(dog=>({dog}));
  for(const jab of [0,2]){
    const w=new PackBattle(cast,'viaduct',23),winners=[];
    w.emit=(name,e)=>{if(name==='attackClash')winners.push(e.winner);};
    for(const [i,f] of w.dogs.entries())Object.assign(f,{x:[300,400,850,915][i],face:i%2?-1:1,y:w.terrain[0].y,ground:0,invuln:0});
    for(let frame=0;frame<55;frame++){
      w.frame([{...empty,jump:frame<4,attack:frame===8},{...empty,jump:frame<10,attack:frame===8},
        {...empty,smash:frame===0},{...empty,attack:frame===jab,quickAttack:true}]);
      if(frame===8){
        assert.equal(w.dogs[0].attack.airSide,'neutral');assert(w.dogs[0].attack.shortHop);
        assert.equal(w.dogs[1].attack.airSide,'neutral');assert(!w.dogs[1].attack.shortHop);
      }
    }
    assert.deepEqual(winners,jab===2?[2]:[]);
    assert.deepEqual(w.dogs.map(f=>f.damage),jab===2?[0,0,0,12]:[0,0,7,0]);
  }
});
test('the timing of Brisket’s jab decides whether it interrupts or loses to a quick Bolt Kick',()=>{
  function exchange(revision,jabFrame){
    const clashes=[];
    const w=new DogFight.Battle({mode:'local',stage:'nightmail',p1:'pip',p2:'brisket',combatRevision:revision},(event,hit)=>{
      if(event==='attackClash')clashes.push(hit.winner);
    });
    w.dogs.forEach((f,i)=>Object.assign(f,{x:600+i*65,ground:0,y:w.terrain[0].y,face:i?-1:1}));
    for(let n=0;n<55;n++)w.step(1/60,{...empty,smash:n===0},{...empty,attack:n===jabFrame,quickAttack:true});
    return [clashes,w.dogs.map(f=>f.damage)];
  }
  assert.deepEqual(exchange(2,0),[[],[7,0]]);
  assert.deepEqual(exchange(1,2),[[null],[0,0]]);
  assert.deepEqual(exchange(2,2),[[0],[0,12]]);
});
test('all six fighters can tap ordinary Jump for up to six frames and follow it with an aerial',()=>{
  for(const dog of Object.keys(roster)){
    const heights=[];
    for(let hold=1;hold<=7;hold++){
      const w=new DogFight.Battle({mode:'local',stage:'nightmail',p1:dog,p2:'pip'}),f=w.dogs[0];
      const floor=f.y;
      let height=0;
      for(let n=0;n<60;n++){
        w.step(1/60,{...empty,jump:n<hold,attack:n===8,quickAttack:true},empty);
        if(n===8){
          assert.equal(f.attack?.airSide,'neutral',dog);
          assert.equal(!!f.attack?.shortHop,hold<=6,dog+' '+hold);
        }
        height=Math.max(height,floor-f.y);
      }
      heights.push(height);
    }
    assert(Math.max(...heights.slice(0,6))-Math.min(...heights.slice(0,6))<3,dog+' tap height');
    assert(heights[6]>heights[0]*2,dog+' full jump');
  }
});

test('Noodle commits to a falling cast from neutral and leaves room for shield, retreat or an anti-air',()=>{
  for(const mode of ['arcade','rival','couch'])for(const dir of [-1,1])for(const answer of ['stay','shield','retreat','antiAir']){
    const cast=['pip','noodle','fern','clover'].map((dog,i)=>({dog,source:i===1?'cpu':'keys'}));
    const w=mode==='couch'?new PackBattle(cast,'viaduct',42):
      new DogFight.Battle({mode:'solo',cpuLevel:mode,p1:'pip',p2:'noodle',stage:'nightmail',form:'flat',ropeOpening:true,fetch:false},undefined,DogFight.seededRandom(42));
    const floor=w.terrain[0],mid=(floor.x1+floor.x2)/2,[p,f]=w.dogs;
    for(const [i,d] of w.dogs.entries())Object.assign(d,{x:mid+[93,-93,530,-530][i]*dir,y:floor.y,ground:0,face:i===1?dir:-dir,invuln:0});
    const hits=[];let hopped=false,swung=false;
    w.emit=(name,e)=>{if(name==='hit' || name==='block')hits.push([name,e.moveId,e.owner.index]);};
    for(let n=0;n<49;n++){
      const input={...empty};
      if(answer==='shield' && n>=12)input.shield=true;
      if(answer==='retreat' && n>=8)input.x=dir;
      if(answer==='antiAir' && n>=9 && n<22)input.x=-dir;
      if(answer==='antiAir' && n===22)Object.assign(input,{smash:true,y:-1});
      if(mode==='couch')w.frame([input,w.cpuSeat(1),empty,empty]);else w.step(1/60,input);
      hopped ||= f.ground<0 && f.shortHopFlight;
      swung ||= f.attack?.moveId==='noodleCast';
    }
    const msg=[mode,dir,answer].join(' ');
    assert(hopped,msg);
    if(answer==='antiAir'){assert.deepEqual(hits[0],['hit','pipScissors',0],msg);continue;}
    assert(swung,msg);
    const expected=answer==='stay'?[['hit','noodleCast',1],['hit','noodleLoopLift',1]]:
      answer==='shield'?[['block','noodleCast',1]]:[];
    assert.deepEqual(hits,expected,msg);
    if(answer==='stay')assert.equal(p.damage,11.1,msg);
  }
});
test('a Noodle stock replay keeps its committed landing mark and older recordings keep their original CPU',()=>{
  for(const legacy of [false,true]){
    const w=new DogFight.Battle({mode:'solo',cpuLevel:'rival',p1:'pip',p2:'noodle',stage:'nightmail',form:'flat',ropeOpening:true,fetch:false},undefined,DogFight.seededRandom(42));
    if(legacy)delete w.bot.castApproach;
    const tape=new DogFight.FinishTape(true);
    for(let n=0;n<60;n++){tape.record(w,empty,empty);w.step(1/60,empty);if(n===8)assert.equal(!!w.bot.castHop,!legacy);}
    for(const frame of [0,15,36]){
      const replay=tape.playback(frame);while(replay.step()){}
      assert.deepEqual(replay.battle.dogs,w.dogs);assert.equal(replay.battle.random.state,w.random.state);
      replay.battle.resetCpu();assert.equal(!!replay.battle.bot.castApproach,!legacy);
    }
  }
});

test('every smash guide measures real tap and full-charge hits at zero and 120 percent',()=>{
  require('../docs/fighter-lessons.js');
  for(const dog of Object.keys(roster))for(const side of ['side','up','down']){
    const outcomes=[];
    for(const percent of [0,120])for(const full of [false,true]){
      const hits=[],kos=[];
      const demo=new FighterSchool.Demonstration(dog,'smash-'+side,0,(name,e)=>{
        if(name==='hit')hits.push({id:e.moveId,damage:e.damage,speed:e.speed});
        if(name==='ko')kos.push(e.f.index);
      },false,false,{full,percent});
      assert.equal(demo.battle.dogs[1].damage,percent);
      while(!demo.ended)demo.step();
      const t=demo.trial;
      assert(t.done && !t.missed,dog+' '+side+' '+percent+'% '+full);
      assert(hits.length && hits.every(hit=>hit.id===DogFight.kits[dog].smashes[side]));
      assert.equal(t.power,Number(full));assert.equal(t.damage,hits.reduce((sum,h)=>sum+h.damage,0));
      assert.equal(t.speed,Math.max(...hits.map(h=>h.speed)));assert.equal(!!t.ko,kos.includes(1));
      assert.equal(t.info.success.includes('KO'),!!t.ko);
      outcomes.push(t);
    }
    const [tap,charged,late,finisher]=outcomes;
    assert(charged.speed>tap.speed && late.speed>tap.speed && finisher.speed>late.speed);
    assert(charged.damage>tap.damage && finisher.damage>late.damage);
    if(dog==='pip' && side==='side'){assert(!charged.ko);assert(!late.ko);assert(finisher.ko);}
    if(dog==='noodle' && side==='side'){assert(!late.ko);assert(finisher.ko);}
  }
});
test('a long fall off the roof keeps the launch study running through the actual stock loss',()=>{
  require('../docs/fighter-lessons.js');
  const demo=new FighterSchool.Demonstration('noodle','smash-side',0,null,false,false,{percent:120});
  for(const dog of demo.battle.dogs)dog.x+=130;
  let falling=false;
  while(!demo.ended){
    demo.step();
    const t=demo.trial;
    if(t.ticks-t.lastHit>110 && !t.ko){assert(!t.done);falling=true;}
  }
  assert(falling);assert(demo.trial.done && demo.trial.ko);assert.match(demo.trial.info.success,/KO/);
});
test('smash practice waits for input and rejects a different swing',()=>{
  require('../docs/fighter-lessons.js');
  const world=new DogFight.Battle({stage:'nightmail',mode:'local',p1:'pip',p2:'brisket',lesson:16},(name,e)=>trial.contact(name,e));
  const trial=FighterSchool.makeTrial(16,world,null,false,{percent:120});
  assert.equal(trial.canStep(empty),false);
  for(let frame=0;frame<40;frame++){
    const input={...empty,smash:frame<3,smashX:1};
    if(trial.canStep(input)){world.step(1/60,input,empty);trial.afterStep(world);}
  }
  assert(trial.missed && !trial.done);
});

test('Fern and Otis can hold all three smashes with visible charge marks and no held item',t=>{
  require('../docs/fighter-lessons.js');
  global.matchMedia??=()=>({matches:false});require('../docs/render.js');
  const art=global.DogArt;
  t.after(()=>{global.DogArt=art;});
  const painted=new Set(),colors=new Set();
  global.DogArt={draw(ctx,kind){painted.add(kind);},itemPoint(){return null;}};
  const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,v)=>{
    if(key==='fillStyle')colors.add(v);
    target[key]=v;return true;
  }});
  for(const kind of ['fern','otis'])for(const side of ['side','up','down']){
    const demo=new FighterSchool.Demonstration(kind,'smash-'+side,0,null,false,false,{full:true});
    for(let i=0;i<62;i++)demo.step();
    const f=demo.battle.dogs[0];assert(f.smashCharge && f.charge>=.99);
    painted.clear();colors.clear();
    DogFightView.drawFighter(ctx,f,demo.battle,demo.battle.time);
    assert(painted.has(kind));assert(colors.has(f.stats.color));
  }
});

test('position changes the actual sweet spot, late swing or second stamp for the new smashes',()=>{
  require('../docs/fighter-lessons.js');
  for(const [kind,side,front,other,label] of [
    ['fern','side',9,13,'Lead heel'],['fern','up',12,8],['fern','down',9,13,'Back heel'],
    ['otis','side',13,18,'Shoulder'],['otis','down',12,16]
  ])for(const alternate of [false,true])for(const full of [false,true]){
    const hits=[],demo=new FighterSchool.Demonstration(kind,'smash-'+side,0,(type,e)=>{
      if(type==='hit')hits.push(e.moveId);
    },false,false,{percent:0,full,alternate});
    while(!demo.ended)demo.step();
    assert(demo.trial.done);assert.deepEqual(hits,[DogFight.kits[kind].smashes[side]]);
    assert(Math.abs(demo.trial.damage-(alternate?other:front)*(full?1.4:1))<1e-5);
    if(label)assert.equal(demo.trial.info.success.includes(label),alternate);
  }
  for(const [side,limit,dmg] of [['side',112,13],['down',-85,13],['side',130,0],['down',-105,0]]){
    const edge=new FighterSchool.Demonstration('fern','smash-'+side,0);
    edge.battle.dogs[1].x=edge.battle.dogs[0].x+limit;
    while(!edge.ended)edge.step();
    assert.equal(edge.trial.damage,dmg,'Outer heel contact '+side+' '+limit);
  }
  const hits=[],bell=new FighterSchool.Demonstration('otis','smash-up',0,(type,e)=>{if(type==='hit')hits.push(e.damage);});
  while(!bell.ended)bell.step();assert.deepEqual(hits,[4,12]);
});
test('mixed rooms keep donor smashes on every stock while modern rooms enable all six finishers',()=>{
  const cast=['fern','otis','fern','otis'].map(dog=>({dog}));
  const ids=new Set();
  for(const enabled of [false,true]){
    const duel=new DogFight.Battle({mode:'local',stage:'picnic',p1:'fern',p2:'otis',fighterSmashes:enabled});
    const pack=new PackBattle(cast,'viaduct',21,3,0,0,true,2,true,enabled);
    for(const world of [duel,pack])for(const f of world.dogs)for(const respawn of [false,true]){
      if(respawn)world.spawn(f,true);
      const kind=f.skin||f.kind;
      for(const side of ['side','up','down']){
        assert.equal(f.kit.smashes[side],DogFight.kits[enabled?kind:f.stats.base].smashes[side]);
        if(enabled)ids.add(f.kit.smashes[side]);
      }
    }
  }
  assert.equal(ids.size,6);
});
test('four rollback clients agree on the new side, up and down smash releases',()=>{
  const cast=['fern','otis','fern','otis'].map(dog=>({dog})),base=new PackBattle(cast,'viaduct',71),mail=[],seen=new Set();
  const clients=cast.map((_,mine)=>new PackRollback(cast,'viaduct',71,mine,(n,v)=>{
    for(let i=0;i<4;i++)if(i!==mine)mail.push({i,mine,n,v,at:n+1+(mine+i)%5});
  }));
  for(let n=0;n<360;n++){
    for(const m of mail.filter(m=>m.at===n))assert(clients[m.i].receive(m.mine,m.n,m.v));
    const at=n%120,dir=[0,-1,1][Math.floor(n/120)];
    const row=cast.map((_,i)=>({...empty,smash:at>=8 && at<12+12*i,smashY:dir}));
    base.frame(row.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    for(const f of base.dogs)if(f.attack?.smashSide)seen.add(f.attack.moveId);
    clients.forEach((c,i)=>assert(c.tick(row[i])));
  }
  for(const m of mail.filter(m=>m.at>=360))assert(clients[m.i].receive(m.mine,m.n,m.v));
  assert.equal(seen.size,6);
  for(const c of clients){c.confirm();assert.equal(c.confirmed,360);assert.deepEqual(c.known.dogs,base.dogs);}
});

test('Otis can reach the shoulder of every fighter on level ground, with the old contact rule preserved',()=>{
  for(const kind of Object.keys(DogFight.fighters))for(const dir of [-1,1])for(const shoulderContact of [false,true]){
    const hits=[],w=new DogFight.Battle({mode:'local',stage:'nightmail',p1:'otis',p2:kind,fetch:false,shoulderContact},(n,e)=>{
      if(n==='hit')hits.push(e.damage);
    });
    const [f,r]=w.dogs,feet=w.terrain[0].y;const gap=f.stats.width+r.stats.width;
    Object.assign(f,{x:550,y:feet,face:dir,ground:0});Object.assign(r,{x:550+dir*gap,y:feet,face:-dir,ground:0});
    for(let t=0;t<32;t++)w.step(1/60,{...empty,smash:t===0,smashX:dir},empty);
    assert.deepEqual(hits,[shoulderContact || gap<=58?18:13],kind+' '+dir);
  }
});
test('a visible Haymaker miss makes Rival Fern back up and Otis close in for different finishers',()=>{
  for(const kind of ['fern','otis'])for(const dir of [-1,1]){
    let frame=0,hit;const steps=[],w=new DogFight.Battle({mode:'solo',p1:'brisket',p2:kind,stage:'nightmail',cpuLevel:'rival',fetch:false},
      (name,e)=>{if(name==='hit' && !hit)hit=[frame,e.moveId,e.damage];},DogFight.seededRandom(1));
    const [p,r]=w.dogs;
    Object.assign(p,{x:590,face:-dir,y:w.terrain[0].y,ground:0});Object.assign(r,{x:590+92*dir,face:-dir,y:p.y,ground:0});
    const choose=w.spacedSmashInput.bind(w);
    w.spacedSmashInput=(a,b)=>{const input=choose(a,b);if(input?.x)steps.push(input.x*dir);return input;};
    for(;frame<45;frame++)w.step(1/60,{...empty,smash:frame===0,smashX:-dir},empty);
    assert(steps.some(x=>kind==='fern'?x>0:x<0),kind+' must adjust spacing');
    assert.deepEqual(hit?.slice(1),[r.kit.smashes.side,kind==='fern'?13:18]);
  }
});
test('the playable missed-grab opener can be shielded against both Rivals in a standard stock fight',()=>{
  for(const kind of ['fern','otis'])for(const shield of [false,true]){
    const events=[],w=new DogFight.Battle({mode:'solo',p1:'brisket',p2:kind,stage:'nightmail',form:'flat',cpuLevel:'rival',whiffOpening:true,fetch:false},
      (n,e)=>{if(n==='hit' || n==='block')events.push([n,e.moveId]);},DogFight.seededRandom(42));
    assert.equal(w.dogs[0].attack.grabStyle,'standing');assert.deepEqual(w.dogs.map(f=>f.stocks),[3,3]);
    for(let t=0;t<26;t++)w.step(1/60,{...empty,shield},empty);
    assert.deepEqual(events[0],[shield?'block':'hit',DogFight.kits[kind].smashes.side]);
    assert.equal(w.dogs[0].damage,shield?0:kind==='fern'?13:18);assert.equal(w.end,null);
  }
});
test('four-seat CPUs consider the nearest opponent and respect ledges, windups and short recovery',()=>{
  for(const kind of ['otis','fern']){
    const cast=[{dog:kind},{dog:'brisket'},{dog:'fern'},{dog:'pip'}];
    const w=new PackBattle(cast,'viaduct',37,3,2),[f,foe,ally,other]=w.dogs,floor=w.terrain[0];
    const mid=(floor.x1+floor.x2)/2,dir=-1;
    for(const [i,d] of w.dogs.entries())Object.assign(d,{x:mid+[0,-69,6,320][i],y:floor.y,ground:0,face:dir,invuln:0});
    foe.attack={...DogFight.smashes.brisketHaymaker,smashSide:'side',time:.34,connected:false};
    const input=w.cpuSeat(0);assert(input.x || input.tapped?.smash);
    foe.face=1;foe.attack.time=foe.attack.start;assert.equal(w.spacedSmashInput(f,foe),null);
    foe.attack.time=foe.attack.end-1/60;assert.equal(w.spacedSmashInput(f,foe),null);
    foe.attack.time=.30;foe.shield=true;assert.equal(w.spacedSmashInput(f,foe),null);
    foe.shield=false;f.x=floor.x2-3;foe.x=f.x-58;
    if(kind==='fern')assert.equal(w.spacedSmashInput(f,foe),null);
  }
});

test('four rollback seats confirm the same heavy shoulder contact under either negotiated rule',()=>{
  const cast=['otis','brisket','pip','fern'].map(dog=>({dog}));
  for(const shoulder of [false,true]){
    const base=new PackBattle(cast,'viaduct',71,3,0,0,true,2,true,true,shoulder),mail=[];
    const peers=cast.map((_,mine)=>new PackRollback(cast,'viaduct',71,mine,(n,v)=>{
      for(let i=0;i<4;i++)if(i!==mine)mail.push({i,mine,n,v,at:n+1+(i+mine)%4});
    },0,true,0,0,true,2,3,true,true,shoulder));
    for(const w of [base,...peers.flatMap(c=>[c.world,c.known])]){
      const floor=w.terrain[0],mid=(floor.x1+floor.x2)/2;
      w.dogs.forEach((f,i)=>Object.assign(f,{x:mid+[0,62,-230,280][i],y:floor.y,face:i?-1:1,ground:0,invuln:0}));
    }
    for(let n=0;n<56;n++){
      for(const m of mail.filter(m=>m.at===n))assert(peers[m.i].receive(m.mine,m.n,m.v));
      const row=cast.map((_,i)=>({...empty,smash:i===0 && n===3,smashX:i===0?1:0}));
      base.frame(row.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
      peers.forEach((c,i)=>assert(c.tick(row[i])));
    }
    for(const m of mail.filter(m=>m.at>=56))assert(peers[m.i].receive(m.mine,m.n,m.v));
    assert.equal(base.dogs[1].damage,shoulder?18:13);
    for(const c of peers){c.confirm();assert.equal(c.confirmed,56);assert.deepEqual(c.known.dogs,base.dogs);}
  }
});
test('Otis practice tapes retain shoulder contact rules and a pre-update tape stays playable',()=>{
  require('../docs/combo-lab.js');
  for(const shoulderContact of [true,false]){
    const world=new DogFight.Battle({mode:'training',stage:'nightmail',p1:'otis',p2:'brisket',shoulderContact});
    const card=ComboLab.capture(world);card.takes=[[{...empty,smash:true}],null];
    const read=ComboLab.decode(ComboLab.encode(card));
    assert(read);assert.equal(!!read.config.shoulderContact,shoulderContact);assert.equal(read.config.fighterSmashes,true);
  }
});

test('each dog cuts its dash or plants to brake at its own frame on either side',()=>{
  require('../docs/practice-feedback.js');
  const windows={pip:7,brisket:4,noodle:5,clover:6,fern:9,otis:3};
  for(const [kind,limit] of Object.entries(windows))for(const dir of [-1,1]){
    for(const [frames,early] of [[limit-1,true],[limit,false],[15,false]]){
      const dust=[];
      const world=new DogFight.Battle({mode:'training',stage:'nightmail',form:'flat',p1:kind,p2:'brisket',fetch:false},
        (name,e)=>{if(name==='skid')dust.push(e.face);if(name==='practiceTurn')PracticeFeedback.event(world,name,e);});
      PracticeFeedback.turnPanel(world);
      const f=world.dogs[0], floor=world.terrain[0];
      Object.assign(f,{x:(floor.x1+floor.x2)/2,y:floor.y,ground:0});world.dogs[1].x=floor.x2-15;
      const step=(x,extra)=>world.step(1/60,{...empty,x,...extra});
      for(let i=0;i<frames;i++)step(dir);
      const x=f.x;let distance=0,ticks=0;
      do{step(-dir);distance=Math.max(distance,(f.x-x)*dir);ticks++;}while(ticks<24 && f.vx*dir>=0);
      assert(f.vx*dir<0);assert.equal(f.run.face,-dir);assert.equal(ticks===1,early,kind+' after '+frames);
      assert.deepEqual(dust,early?[]:[dir]);
      assert.equal(f.lastMove,early?'Dash reversal · 1 frame · 0 px':
        'Run turnaround · '+ticks+' frames · '+Math.round(distance)+' px');
      if(kind==='otis' && frames===15){assert.equal(ticks,12);assert.equal(Math.round(distance),23);}
      world.resetTraining();assert.equal(world.turnPractice,undefined);
    }
  }
});
test('a stick crossing neutral during a skid keeps the complete stopping distance',()=>{
  require('../docs/practice-feedback.js');
  const world=new DogFight.Battle({mode:'training',stage:'nightmail',p1:'otis',p2:'pip'},
    (n,e)=>{if(n==='practiceTurn')PracticeFeedback.event(world,n,e);});
  PracticeFeedback.turnPanel(world);
  const runner=world.dogs[0], step=x=>world.step(1/60,{...empty,x});
  for(let i=0;i<15;i++)step(-1);
  const start=runner.x;let distance=0,frames=0;
  do{step(frames===5?0:1);frames++;distance=Math.max(distance,start-runner.x);}while(runner.vx<=0 && frames<25);
  assert.equal(frames,12);
  assert.equal(runner.lastMove,'Run turnaround · 12 frames · '+Math.round(distance)+' px');
});
test('all four rollback seats keep dash reversal timing when a remote direction arrives late',()=>{
  const cast=['fern','otis','clover','noodle'].map(dog=>({dog}));
  for(const modern of [true,false]){
    const base=new PackBattle(cast,'viaduct',71,3,0,0,true,2,true,true,true,modern),mail=[];
    const peers=cast.map((_,mine)=>new PackRollback(cast,'viaduct',71,mine,(n,v)=>{
      cast.forEach((_,i)=>{if(i!==mine)mail.push({at:n+2+(i+mine)%5,i,mine,n,v});});
    },0,true,0,0,true,2,3,true,true,true,modern));
    const worlds=[base,...peers.flatMap(p=>[p.world,p.known])];
    for(const w of worlds){
      assert.deepEqual(w.dogs.slice(0,2).map(f=>f.kit.footwork.reverseFrames),modern?[9,3]:[7,4]);
      for(const [i,f] of w.dogs.entries())Object.assign(f,{x:w.terrain[0].x1+150+i*200,y:w.terrain[0].y,ground:0});
    }
    for(let n=0;n<64;n++){
      for(const m of mail.filter(m=>m.at===n))assert(peers[m.i].receive(m.mine,m.n,m.v));
      const row=cast.map((_,i)=>({...empty,x:(i%2?-1:1)*(n%18<8?1:-1)}));
      base.frame(row.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
      peers.forEach((c,i)=>assert(c.tick(row[i])));
    }
    for(const m of mail.filter(m=>m.at>=64))assert(peers[m.i].receive(m.mine,m.n,m.v));
    for(const peer of peers){peer.confirm();assert.equal(peer.confirmed,64);assert.deepEqual(peer.known.dogs,base.dogs);}
  }
});
test('practice tape links preserve the recorded movement rules',()=>{
  require('../docs/combo-lab.js');
  for(const fighterFootwork of [true,false]){
    const world=new DogFight.Battle({mode:'training',stage:'nightmail',p1:'fern',p2:'otis',fighterFootwork});
    const card=ComboLab.capture(world);card.takes=[[{...empty,x:1}],null];
    const config=ComboLab.decode(ComboLab.encode(card)).config;
    const replay=new DogFight.Battle({...config,fighterFootwork:!!config.fighterFootwork});
    assert.deepEqual(replay.dogs.map(f=>f.kit.footwork.reverseFrames),fighterFootwork?[9,3]:[7,4]);
  }
});

require('../docs/pack-review.js');
function reviewPeer(lineup,stage,mine,configure,opening=0,minutes=0){
  const rollback=new PackRollback(lineup,stage,42,mine,()=>{},opening,true,0,minutes,true,2,1);
  rollback.review=new DogPack.StockReview(mine);
  for(const w of [rollback.world,rollback.known])configure(w);
  return rollback;
}
function confirmReviewFrame(peer,inputs){
  for(const [i,input] of inputs.entries())if(i!==peer.mine)
    assert(peer.receive(i,peer.head,DogOnline.pack(input,true)));
  assert(peer.tick(inputs[peer.mine]));
}
function endState(w){
  return {dogs:w.dogs,losses:w.stockLosses,frame:w.matchFrames,clock:w.clockFrames,rng:w.random.state,
    stage:w.terrain,end:w.end,reason:w.endReason};
}
test('a delayed air jump overturns a predicted last stock without recording a false online finish',()=>{
  const peer=reviewPeer(seats.slice(0,2),'nightmail',1,w=>{
    Object.assign(w.dogs[0],{x:-30,y:w.blastBounds().bottom-5,ground:-1,vy:200,jumps:1,invuln:0,respawning:0});
  },3);
  for(let n=0;n<3;n++)confirmReviewFrame(peer,[empty,empty]);
  assert.equal(peer.review.count,0);
  for(let n=0;n<6;n++)assert(peer.tick(empty));
  assert.equal(peer.world.end,1);assert.equal(peer.displayWorld.end,null);
  assert.equal(peer.review.count,0);assert.equal(peer.review.deciding,null);
  for(let n=0;n<6;n++)assert(peer.receive(0,n+3,DogOnline.pack({...empty,jump:n===0,tapped:{jump:n===0}},true)));
  peer.confirm();assert.equal(peer.review.count,6);assert.equal(peer.known.end,null);
  assert.deepEqual(endState(peer.world),endState(peer.known));assert.equal(peer.review.latest,null);
});
test('both sides replay the confirmed Haymaker and can change only their own input in a private retry',()=>{
  const lineup=[{id:0,dog:'pip',name:'Pip'},{id:3,dog:'brisket',name:'Brisket'}];
  const peers=lineup.map((_,i)=>reviewPeer(lineup,'nightmail',i,w=>{
    const [p,r]=w.dogs,floor=w.terrain[0],x=floor.x2-44;
    Object.assign(p,{x,y:floor.y,ground:0,face:-1,damage:130});
    Object.assign(r,{x:x-65,y:floor.y,ground:0,face:1});
  }));
  for(let n=0;n<180 && peers[0].known.end===null;n++)for(const peer of peers)
    confirmReviewFrame(peer,[empty,{...empty,smash:n===0,tapped:{smash:n===0},smashX:1}]);
  const original=structuredClone(endState(peers[0].known));assert.equal(original.end,1);
  for(const peer of peers){
    const tape=peer.review;assert.equal(tape.deciding,tape.latest);assert.equal(tape.deciding.pilot,peer.mine);
    assert.equal(tape.deciding.loss.contact.move,'brisketHaymaker');assert.equal(tape.deciding.loss.contact.percent,130);
    const watch=tape.playback();while(watch.step()){}assert.deepEqual(endState(watch.world),original);
    const launch=tape.playback('launch');
    if(peer.mine===0){
      assert(launch.world.dogs[0].tumble.pending);
      while(launch.step(empty)){}
      assert.equal(launch.result,'ko');assert.deepEqual(endState(peer.known),original);
    }else assert.equal(launch,null);
    const retry=tape.playback(true);
    while(retry.step(peer.mine===0?{...empty,shield:true}:empty)){}
    assert(!retry.lost());assert.equal(retry.world.end,null);
    assert.deepEqual(endState(peer.known),original);assert.deepEqual(endState(peer.world),original);
  }
});
test('a clock finish with no KO uses the real clock and stays identical for a sparse two-seat room',()=>{
  const lineup=[seats[0],seats[3]];
  for(const mine of [0,1]){
    const peer=reviewPeer(lineup,'wharf',mine,w=>{w.dogs[1].stocks=2;w.clockFrames=210;},0,3);
    for(let n=0;n<210;n++)confirmReviewFrame(peer,[{...empty,shield:n<12,lightShield:n<12},empty]);
    const tape=peer.review;assert.equal(tape.latest,null);assert.equal(tape.deciding.loss,null);
    assert.equal(tape.deciding.winner,1);assert.equal(tape.deciding.reason,'time');
    const watch=tape.playback();assert.equal(watch.length,180);while(watch.step()){}
    assert.deepEqual(endState(watch.world),endState(peer.known));
    const retry=tape.playback(true),f=retry.world.dogs[mine],x=f.x;
    for(let n=0;n<10;n++)assert(retry.step({...empty,x:.71}));
    assert(f.x>x);assert.equal(peer.known.clockFrames,0);assert.equal(peer.known.end,1);
  }
});
test('an eliminated seat keeps its own last exchange across the remaining four-player match',()=>{
  const peers=seats.map((_,i)=>reviewPeer(seats,'viaduct',i,w=>{
    Object.assign(w.dogs[0],{x:w.blastBounds().right+40,y:360,ground:-1});
  }));
  for(let n=0;n<1200 && peers[0].known.end===null;n++){
    const row=seats.map((_,i)=>({...empty,x:i===1 && n>180 || i===3 && n>360?1:0}));
    for(const p of peers)confirmReviewFrame(p,row);
  }
  const original=structuredClone(endState(peers[0].known));assert.equal(original.end,2);
  for(const p of peers){
    const tape=p.review;assert.equal(tape.deciding.loss.seat,original.losses.at(-1).seat);assert.equal(tape.deciding.pilot,p.mine);
    const watch=tape.playback();while(watch.step()){}assert.deepEqual(endState(watch.world),original);
    assert(tape.blocks.length<=3);
  }
  const tape=peers[0].review;assert(tape.playback().world.dogs[0].absent);
  assert.equal(tape.latest.loss.seat,0);assert(!tape.playback(true,tape.latest).world.dogs[0].absent);
  assert.equal(peers[2].review.latest,null);
});

test('Rim Rattle carries neutral opponents through high percent and still allows an outward hitstop shift',()=>{
  for(const [dog,dist] of [['fern',80],['pip',80],['noodle',86],['brisket',88],['clover',80],['otis',88]]){
    for(const dir of [-1,1])for(const percent of [0,60,150,250])for(const charge of [3,40]){
      const w=new DogFight.Battle({mode:'local',p1:'clover',p2:dog,stage:'nightmail',form:'flat',fetch:false});
      const [caster,target]=w.dogs,deck=w.terrain[0];
      Object.assign(caster,{ground:0,x:480,y:deck.y,face:dir});
      Object.assign(target,{ground:0,x:480+dist*dir,y:deck.y,face:-dir,damage:percent});
      const hits=[];w.emit=(n,e)=>{if(n==='hit' && e.owner===caster)hits.push(e.speed);};
      for(let n=0;n<charge+60;n++)w.step(1/60,{...empty,smash:n<charge,smashY:1},empty);
      assert.equal(hits.length,2,[dog,dir,percent,charge]);assert(hits[1]>hits[0]);
    }
  }
  for(const mode of ['attack','guide','speed'])for(const respond of [false,true]){
    const defend=mode!=='attack',cast=(defend?['fern','clover']:['clover','fern']).map(dog=>({dog}));
    const w=new PackBattle(cast,'viaduct',581),drill=new DogPack.RimRattleDrill(w,mode);
    let result,frozen=false;
    for(let frame=0;frame<230 && !result;frame++){
      let row=empty;
      if(!defend && frame<3)row={...empty,smash:true,smashY:1};
      if(defend && drill.hits){
        if(drill.waitForShift && !frozen){
          const at=w.matchFrames;
          for(let j=0;j<20;j++)assert.equal(drill.step(w,empty),null);
          assert.equal(at,w.matchFrames);frozen=true;
        }
        row={...empty,x:respond?1:0,attack:!respond && drill.waitForShift};
      }
      result=drill.step(w,row);
    }
    assert.equal(result,defend && respond?'escaped':'finish');
    assert.equal(frozen,mode==='guide');
    assert.equal(drill.hits,result==='escaped'?1:2);
  }
});
test('late four-seat rim hits replay the agreed rules and keep the other fighters independent',()=>{
  const cast=['clover','fern','brisket','pip'].map(dog=>({dog})),msg=[];
  for(const rimSetup of [true,false]){
    msg.length=0;
    const base=new PackBattle(cast,'viaduct',42,3,0,0,true,2,true,true,true,true,rimSetup);
    const peers=cast.map((_,i)=>new PackRollback(cast,'viaduct',42,i,(n,v)=>msg.push({i,n,v}),0,true,0,0,true,2,3,true,true,true,true,rimSetup));
    for(const w of [base,...peers.flatMap(p=>[p.known,p.world])]){
      w.dogs.forEach((f,i)=>Object.assign(f,{x:750+[0,80,480,-480][i],y:w.terrain[0].y,ground:0,face:i?-1:1,damage:i===1?150:0}));
    }
    function deliver(m){peers.forEach((p,i)=>{if(i!==m.i)assert(p.receive(m.i,m.n,m.v));});}
    for(let n=0;n<54;n++){
      msg.filter(m=>m.n===n-5).forEach(deliver);
      const rows=cast.map((_,i)=>i===0?{...empty,smash:n<3,smashY:1}:empty);
      peers.forEach((p,i)=>assert(p.tick(rows[i])));
      base.frame(rows.map(r=>DogOnline.unpack(DogOnline.pack(r,true))));
    }
    msg.filter(m=>m.n>=49).forEach(deliver);
    assert.equal(base.dogs[1].damage>160,rimSetup);
    for(const p of peers){p.confirm();for(const w of [p.known,p.world])assert.deepEqual(w.dogs,base.dogs);}
  }
});

test('Fern can shift, shield or lose the opening stock on Night Mail before playing the rest of the fight',()=>{
  for(const action of ['still','shift','shield']){
    const events=[],w=new DogFight.Battle({mode:'solo',p1:'fern',p2:'clover',stage:'nightmail',form:'flat',fetch:false,cpuLevel:'rival',stockCount:3,rimOpening:true},
      (type,e)=>{if(e.moveId==='cloverRimRattle')events.push(type);},DogFight.seededRandom(42));
    const [fern,clover]=w.dogs;
    assert.deepEqual(w.dogs.map(f=>f.stocks),[3,3]);assert.equal(fern.damage,150);
    for(let n=0;n<100;n++){
      const shifting=action==='shift' && fern.hitShift?.remaining;
      w.step(1/60,{...empty,x:shifting?1:0,shield:action==='shield'});
      if(!clover.attack && events.length && action!=='still' || fern.stocks===2)break;
    }
    assert.equal(events.filter(e=>e==='hit').length,action==='still'?2:action==='shift'?1:0);
    if(action==='shield')assert(events.includes('block'));
    assert.equal(fern.stocks,action==='still'?2:3);assert.equal(w.end,null);
  }
});

test('widescreen couch Follow holds for two sustained rival pairs, then eases back after a KO or reunion',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  const cast=['pip','brisket','fern','otis'].map((dog,i)=>({dog,source:i<2?'keys'+i:'cpu'}));
  for(const stage of Object.keys(stages)){
    for(const partner of [0,1,2,3]){
      const world=new PackBattle(cast,stage,42,3,partner);
      assert(world.openPairFights());
      const advance=(n,mask=3,w=1280,h=720,enabled=true)=>{
        const now=n*1000/60,shared=DogPack.cameraFrame(world,w,h,now,mask,90,!enabled,55);
        const split=DogPack.couchViews(world,shared,w,h,now,mask,90,55,enabled);
        return {shared,split};
      };
      const original=world.dogs.map(f=>[f.x,f.y,f.face,f.stocks]);
      for(let n=0;n<30;n++)assert.equal(advance(n).split,null);
      const ramp=advance(32).split;assert(ramp && ramp.weight>0 && ramp.weight<.1);
      for(let n=33;n<68;n++)advance(n);
      const {shared,split}=advance(68);
      assert.equal(split.weight,1);
      const [left,right]=split.panes;
      assert.equal(left.mask & right.mask,0);assert.equal(left.mask|right.mask,15);
      for(const pane of split.panes){
        const dogs=world.dogs.filter(f=>pane.mask&(1<<f.index));
        assert(dogs.some(f=>f.index<2));
        if(partner)assert.notEqual(world.team(dogs[0]),world.team(dogs[1]));
        assert(pane.camera.z>shared.z*1.22);
        for(const f of dogs){
          const p=world.terrain[f.ground];assert(f.x>=p.x1 && f.x<=p.x2 && f.y===p.y);
          const x=pane.width/2+(f.x-pane.camera.x)*pane.camera.z;
          const feet=360+(f.y-pane.camera.y)*pane.camera.z;
          assert(x>45 && x<pane.width-45 && feet<630 && feet-f.stats.height*pane.camera.z>55);
        }
      }
      assert.deepEqual(world.dogs.map(f=>[f.x,f.y,f.face,f.stocks]),original);
      if(partner)world.dogs[2].stockLift={ready:false};
      else for(const f of world.dogs)f.x=world.stageWidth/2+f.index*30;
      const returning=advance(69).split;assert(returning.weight>0 && returning.weight<1);
      for(let n=70;n<90;n++)advance(n);
      assert.equal(advance(90).split,null);
    }
  }
});
test('one station, teammates alone, narrow screens, Wide, and sudden death stay in a single couch view',()=>{
  global.DogArt={draw(){}};require('../docs/pack-art.js');
  const cast=seats.map((s,i)=>({...s,source:i<2?'keys'+i:'cpu'}));
  const world=new PackBattle(cast,'wharf',23);world.openPairFights();
  function frames(mask,w,h,enabled=true){
    const key={};let split;
    for(let n=0;n<90;n++){
      const time=n*1000/60,shared=DogPack.cameraFrame(world,w,h,time,mask,72,!enabled,52,false,key);
      split=DogPack.couchViews(world,shared,w,h,time,mask,72,52,enabled,key);if(split)return split;
    }
    return split;
  }
  assert.equal(frames(1,1280,720),null);assert.equal(frames(5,1280,720),null);
  assert.equal(frames(3,520,850),null);assert.equal(frames(3,1280,720,false),null);
  assert(frames(15,1280,720));
  world.teamPartner=2;assert.equal(frames(15,1280,720),null);
  world.teamPartner=0;world.suddenDeath={frames:0};assert.equal(frames(15,1280,720),null);
  const solo=new PackBattle(cast.map((s,i)=>({...s,source:i?'cpu':'keys0'})),'garden',99);
  assert.equal(solo.openPairFights(),false);
});

test('all six dogs can carry their run into a short-hop aerial and spend their air jump to cross either bench',()=>{
  require('../docs/pack-spacing.js');
  for(const dog of Object.keys(roster))for(const dir of [-1,1])for(const guided of [false,true]){
    const w=new PackBattle([{dog},{dog:'brisket'}],'picnic',581);
    const d=new DogPack.BenchCrossing(w,guided,dir<0),f=w.dogs[0],deck=w.terrain[d.target],middle=(deck.x1+deck.x2)/2;
    let pressed=false,second=false,result;
    for(let n=0;n<180 && !result;n++){
      const input={...empty,x:dir};
      if(d.leftBench && !pressed){
        if(guided){const t=w.time,x=f.x;for(let i=0;i<16;i++)assert.equal(d.step(w,empty),null);assert.equal(w.time,t);assert.equal(f.x,x);}
        assert(f.vx*dir>150);Object.assign(input,{jump:true,attack:true,y:dog==='otis'?-1:0});pressed=true;
      }else if(d.swing && !f.attack)second=true;
      if(second){input.jump=true;input.x=Math.max(-1,Math.min(1,(middle-f.x-f.vx*.14)/35));}
      result=d.step(w,input);
      if(pressed && d.airFrames===2){assert(f.attack?.shortHop);assert.equal(f.jumps,1);}
    }
    assert.equal(result,'clear',dog+' '+dir);assert.equal(d.jumps,2);assert.equal(f.ground,d.target);
  }
});
test('a late ledge hop keeps ordinary tap timing, dedicated hop and air-jump limits',()=>{
  for(const dog of Object.keys(roster)){
    function jump(hold,attack=false,delay=1,short=false,rules=true){
      const w=new DogFight.Battle({mode:'local',p1:dog,p2:'brisket',stage:'picnic',edgeHops:rules});
      const [f,r]=w.dogs,deck=w.terrain[1];
      Object.assign(f,{x:deck.x2-40,y:deck.y,ground:1,face:1});r.x=85;
      const step=i=>w.step(1/60,{...empty,...i},empty);
      for(let n=0;n<90 && f.ground>=0;n++)step({x:1});
      assert(f.ground<0 && f.vx>150);
      for(let n=1;n<delay;n++)step({x:1});
      const base=f.y;let peak=0,low,remaining;
      for(let n=0;n<72;n++){
        step({jump:!short && n<hold,shortHop:short && n<hold,attack:attack?n===0:n===8});
        if(n===0)remaining=f.jumps;
        if(n===(attack?0:8))low=!!f.attack?.shortHop;
        peak=Math.max(peak,base-f.y);
      }
      return {low,peak,remaining};
    }
    const full=jump(24),chord=jump(24,true);
    assert(!full.low && full.peak>chord.peak*2);
    assert(chord.low && chord.remaining===1);
    assert.equal(jump(24,true,1,false,false).low,false);
    for(const frames of [1,3,6])assert(jump(frames).low);
    assert(!jump(7).low);
    assert(jump(20,false,1,true).low);
    const late=jump(24,true,7);assert(!late.low && late.remaining===0);
  }
});
test('delayed room inputs replay the edge aerial on either ruleset in duel and four-seat matches',()=>{
  for(const count of [2,4])for(const edgeHops of [true,false]){
    const cast=seats.slice(0,count),map=count===2?'picnic':'garden',platform=count===2?1:0,mail=[];
    const base=new PackBattle(cast,map,42,3,0,0,true,2,true,true,true,true,true,edgeHops);
    const peers=cast.map((_,i)=>new PackRollback(cast,map,42,i,(n,v)=>mail.push({i,n,v}),0,true,0,0,true,2,3,true,true,true,true,true,edgeHops));
    for(const w of [base,...peers.flatMap(p=>[p.known,p.world])]){
      const deck=w.terrain[platform];Object.assign(w.dogs[0],{x:deck.x2-45,y:deck.y,ground:platform,face:1});
      w.dogs.slice(1).forEach((f,i)=>{const g=count===2?0:2,p=w.terrain[g];Object.assign(f,{x:p.x1+40+i*70,y:p.y,ground:g});});
    }
    const deliver=m=>peers.forEach((p,i)=>{if(i!==m.i)assert(p.receive(m.i,m.n,m.v));});
    let jumped=false,tagged=false;
    for(let n=0;n<48;n++){
      mail.filter(m=>m.n===n-5).forEach(deliver);
      const f=base.dogs[0],hop=!jumped && f.ground<0;
      const row=cast.map((_,i)=>i?empty:{...empty,x:1,jump:hop,attack:hop});
      peers.forEach((p,i)=>assert(p.tick(row[i])));
      base.frame(row.map(i=>DogOnline.unpack(DogOnline.pack(i,true))));
      if(hop){jumped=true;tagged=!!f.attack?.shortHop;}
    }
    assert(jumped);assert.equal(tagged,edgeHops);
    mail.filter(m=>m.n>=43).forEach(deliver);
    for(const p of peers){p.confirm();for(const w of [p.known,p.world])assert.deepEqual(w.dogs,base.dogs);}
  }
});

test('Pip’s actual diving kick from the lip deals short-hop damage when the room agrees to edge hops',()=>{
  for(const edgeHops of [false,true]){
    const hits=[],w=new DogFight.Battle({mode:'local',p1:'pip',p2:'brisket',stage:'picnic',edgeHops},
      (n,e)=>{if(n==='hit')hits.push([e.moveId,e.damage]);});
    const [p,r]=w.dogs,bench=w.terrain[1];
    Object.assign(p,{x:bench.x2-42,y:bench.y,ground:1,face:1});r.x=80;
    const step=input=>w.step(1/60,{...empty,...input},empty);
    for(let n=0;p.ground>=0 && n<90;n++)step({x:1});
    Object.assign(r,{x:p.x+68,y:p.y-28,ground:-1,vy:-260,invuln:0});
    for(let n=0;n<30;n++)step({x:1,jump:n<20,attack:n===0});
    assert.deepEqual(hits,[['pipDiveKick',edgeHops?6.8:8]]);
  }
});
