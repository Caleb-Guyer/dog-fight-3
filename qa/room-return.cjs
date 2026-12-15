'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-room'])require('../docs/'+name+'.js');
const {PackRoom,PackBattle,PackRollback}=DogPack;
function roomTable(t,count,legacy=false){
  t.mock.timers.enable({apis:['setTimeout']});
  const queue=[],parties=new Map(),notes=[],seats=[],matches=[];
  let blocked=null,offline=false;
  function makePeer(name){
    const peer=new EventEmitter();parties.set(name,peer);peer.destroy=()=>{peer.destroyed=true;parties.delete(name);};
    queue.push(()=>peer.emit('open'));
    peer.connect=target=>{
      if(offline)throw Error('Offline');
      const guest=new EventEmitter(),host=new EventEmitter();
      for(const [c,other] of [[guest,host],[host,guest]]){
        c.open=true;c.other=other;
        c.send=m=>{
          if(blocked?.(c,m))return;
          const data=structuredClone(m);
          if(legacy && data[0]==='hello')data.length=Math.min(legacy==='score'?27:19,data.length);
          queue.push(()=>{if(other.open)other.emit('data',data);});
        };
        c.close=()=>{
          if(!c.open)return;
          c.open=other.open=false;queue.push(()=>{c.emit('close');other.emit('close');});
        };
      }
      queue.push(()=>{parties.get(target)?.emit('connection',host);guest.emit('open');});
      return guest;
    };
    return peer;
  }
  const flush=()=>{while(queue.length)queue.shift()();};
  function join(i){
    const dog=['pip','brisket','fern','otis'][i%4];
    const r=new PackRoom({status:s=>notes.push(s),lobby:()=>{},connection:s=>notes.push(s),results:()=>{},
      input:(seat,n,v)=>matches[i]?.receive(seat,n,v)??false,
      start:(list,stage,seed,slot)=>{matches[i]=new PackRollback(list,stage,seed,slot,(n,v)=>r.frame(n,v));}
    },{dog,name:'Dog '+i},makePeer);
    seats.push(r);r.open(i?'join':'create','ABC234');flush();return r;
  }
  for(let i=0;i<count;i++)join(i);
  const host=seats[0];
  for(const r of seats)r.voteStage(count===2?'picnic':'garden');flush();
  for(const r of seats){r.ready();flush();}
  t.after(()=>{for(const r of seats)r.close();});
  return {rooms:seats,matches,flush,notes,join,
    block:fn=>{blocked=fn;},offline:v=>{offline=v;},advance:ms=>{t.mock.timers.tick(ms);flush();}};
}
for(const count of [2,4])test(count+' seats recover the same fight including unsent attacks, original clock and player damage',t=>{
  const h=roomTable(t,count),{rooms,matches,flush}=h,host=rooms[0],guest=rooms[count-1];
  const old=guest.link,original=matches.slice(),seed=host.round;
  assert(rooms.every(r=>r.canReturn));
  const base=new PackBattle(host.seats,host.stage,seed),log=[];
  for(const w of [base,...matches.flatMap(m=>[m.world,m.known])]){
    w.clockFrames=3600;w.dogs.forEach((f,i)=>{f.stocks=i%2?2:3;f.damage=13+i*11;});
  }
  function input(i,n){return {...DogFight.idleInput,x:n%85<20?(i%2?-1:1):0,
    jump:n===96+i,attack:n===96+i || n%69===22};}
  function tick(){
    for(const [i,m] of matches.entries()){const n=m.head;assert(m.tick(input(i,n)));}flush();
    const row=matches.map((_,i)=>DogOnline.unpack(DogOnline.pack(input(i,log.length),true)));
    log.push(row);base.frame(row);
  }
  for(let n=0;n<96;n++)tick();
  // Drop the last packets in both directions, including a player pressing Jump + Attack.
  h.block((c,m)=>m[0]==='frame' && (c===old || c===old.other));
  for(let n=0;n<5;n++)tick();
  old.close();flush();
  assert(rooms.every(r=>r.holding));assert.equal(host.seats.length,count);
  assert.match(rooms[0].connectionNote(),new RegExp('Dog '+(count-1)));
  assert.match(guest.connectionNote(),/Reconnecting/);
  h.advance(300);
  assert(rooms.every(r=>!r.holding));assert.notEqual(guest.link,old);
  assert(rooms.every(r=>r.round===seed && r.game===1 && r.phase==='fight'));
  for(let n=0;n<72;n++)tick();
  for(const [i,m] of matches.entries()){
    m.confirm();assert.equal(m,original[i]);assert.equal(m.confirmed,log.length);
    assert.deepEqual(m.known.dogs,base.dogs);assert.deepEqual(m.world.dogs,base.dogs);
    assert.equal(m.known.clockFrames,base.clockFrames);assert.equal(m.known.random.state,base.random.state);
  }
});
test('a returning seat retains its scorecard vote and can finish readying for the next round',t=>{
  const h=roomTable(t,2),[host,guest]=h.rooms,seed=host.round;
  for(const r of h.rooms)r.reportFinish(0,381);h.flush();
  guest.voteNext('laundry');h.flush();host.toggleRematch();h.flush();
  guest.link.close();h.flush();assert(host.holding);guest.toggleRematch();
  h.advance(300);assert(!host.holding && !guest.holding);
  assert.equal(host.phase,'results');assert.equal(guest.phase,'results');
  assert.equal(guest.nextVotes[1],'laundry');assert.equal(guest.rematchMask,1);
  guest.toggleRematch();h.flush();
  assert.equal(guest.stage,'laundry');assert.equal(host.game,2);assert.notEqual(host.round,seed);
});
test('a new tab cannot take a reserved fighter and expiry keeps the other three seats in the same room',t=>{
  const h=roomTable(t,4),[host,a,b,guest]=h.rooms;
  guest.link.close();h.flush();const seed=host.round;
  const outsider=h.join(4);assert.equal(outsider.phase,'idle');assert.equal(host.round,seed);
  h.offline(true);h.advance(20100);
  for(const r of [host,a,b]){assert.equal(r.phase,'lobby');assert.equal(r.code,'ABC234');assert.equal(r.seats.length,3);assert(!r.holding);}
  assert.equal(guest.phase,'idle');
});
test('two missing links can return to their original seats without starting another round',t=>{
  const h=roomTable(t,4),[host,,a,b]=h.rooms;
  a.link.close();b.link.close();h.flush();
  assert.equal(host.waitingMask,12);h.advance(320);
  assert(h.rooms.every(r=>!r.holding && r.phase==='fight'));assert.equal(host.peers.size,3);
});
test('a room with an older guest returns to fighter select on disconnect',t=>{
  const h=roomTable(t,2,true),[host,guest]=h.rooms;
  assert(!host.canReturn);guest.link.close();h.flush();assert.equal(host.phase,'lobby');
  assert.equal(host.seats.length,1);assert.equal(guest.phase,'idle');
});

test('leaving a fight deliberately releases the seat and closing the host releases the guests',t=>{
  const h=roomTable(t,3),[host,a,b]=h.rooms;
  b.leave();h.flush();assert.equal(host.phase,'lobby');assert.equal(a.phase,'lobby');assert(!host.holding);
  for(const r of [host,a]){r.ready();h.flush();}
  assert.equal(a.phase,'fight');host.leave();h.flush();
  assert.equal(a.phase,'idle');assert(h.notes.includes('The host closed the room.'));
});

test('identical winner but conflicting KO credits block a result on all four seats',t=>{
  const h=roomTable(t,4);
  const seats=['pip','brisket','fern','otis'].map(dog=>({dog}));
  const legacy=new Set(),scores=new Set();
  for(const [i,r] of h.rooms.entries()){
    assert(r.checkScore);
    const w=new PackBattle(seats,'garden',54,1);
    w.matchFrames=84;
    w.dogs[3].lastContact={by:i===2?null:0,frame:80};
    w.knockouts(w.dogs.slice(1));
    assert.equal(w.end,0);
    for(const dog of w.dogs)dog.lastContact=null;
    legacy.add(DogPack.confirmedStamp(w));
    const stamp=DogPack.confirmedStamp(w,r.checkScore);scores.add(stamp);
    r.reportFinish(0,stamp);
  }
  assert.equal(legacy.size,1);assert.equal(scores.size,2);
  h.flush();assert(h.rooms.every(r=>r.phase==='lobby'));
});
test('a pre-score preview still checks positions in a mixed group',t=>{
  const h=roomTable(t,3,'score');
  assert(h.rooms.every(r=>r.canCheck && !r.checkScore && r.grappleKits));
});
