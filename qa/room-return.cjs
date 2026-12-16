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
          if(legacy && data[0]==='hello')data.length=Math.min(legacy==='defense'?28:legacy==='score'?27:19,data.length);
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
test('the last group preview keeps score checks but rolls back to shared defense on every seat',t=>{
  const h=roomTable(t,4,'defense');
  assert(h.rooms.every(r=>r.checkScore && r.grappleKits && !r.defenseKits));
});
test('four current clients all engage the same defense rules',t=>{
  const h=roomTable(t,4);assert(h.rooms.every(r=>r.defenseKits && r.grappleKits));
});
test('a pre-score preview still checks positions in a mixed group',t=>{
  const h=roomTable(t,3,'score');
  assert(h.rooms.every(r=>r.canCheck && !r.checkScore && r.grappleKits));
});

for(const vote of ['rematch','stage'])test('an in-flight '+vote+' from a connected player unlocks after a different seat reconnects',t=>{
  const h=roomTable(t,4),[host,a,b,c]=h.rooms;
  for(const r of h.rooms)r.reportFinish(0,58);
  h.flush();assert(h.rooms.every(r=>r.phase==='results'));
  // The host learns C disconnected before receiving A's request, but A has not received link-wait.
  c.link.close();
  const request=()=>vote==='stage'?a.voteNext('wharf'):a.toggleRematch();
  request();h.flush();
  assert(host.holding);
  h.advance(320);
  assert(h.rooms.every(r=>r.phase==='results'&&!r.holding));
  assert.equal(a.pendingRematch,null);assert.equal(a.sendingVote,false);
  assert.equal(host.rematchMask,0);assert.equal(host.nextVotes[a.id],null);
  request();h.flush();
  assert(vote==='stage'?h.rooms.every(r=>r.nextVotes[a.id]==='wharf'):h.rooms.every(r=>r.rematchMask===2));
});
for(const n of [2,3,4])test(n+' seats, a final KO confirmation lost in transit is sent once after reconnect',t=>{
  const h=roomTable(t,n),host=h.rooms[0],last=h.rooms.at(-1);
  const round=host.round;
  h.block((link,m)=>link===last.link&&m[0]==='finish');
  for(const r of h.rooms)r.reportFinish(1,134);
  h.flush();assert.equal(host.finishes.size,n-1);
  last.link.close();h.flush();h.block(null);
  assert(h.rooms.every(r=>r.phase==='fight'&&r.holding));
  h.advance(310);
  assert(h.rooms.every(r=>r.phase==='results'&&!r.holding&&r.localFinish===1&&r.round===round&&r.game===1));
  assert.equal(host.finishes.size,n);
  for(const r of h.rooms){r.toggleRematch();h.flush();}
  assert(h.rooms.every(r=>r.phase==='fight'&&r.round!==round&&r.game===2));
});
for(const n of [2,3,4])test(n+' seats, cancellation at 9999 ms never starts an abandoned countdown',t=>{
  const h=roomTable(t,n),host=h.rooms[0],last=h.rooms.at(-1);
  host.back();h.flush();
  host.ready();h.flush();assert(host.deadline>0);
  h.advance(9999);assert(h.rooms.every(r=>r.phase==='lobby'));
  host.ready();h.flush();h.advance(1);assert(h.rooms.every(r=>!r.deadline&&r.phase==='lobby'));
  host.ready();h.flush();h.advance(9999);
  const channel=last.link;
  last.leave();channel.close(); // the test double for Peer.destroy has no transport
  h.flush();h.advance(1);
  assert.equal(host.phase,'lobby');assert.equal(host.seats.length,n-1);
  assert(!host.seats.some(s=>s.ready));assert.equal(host.deadline,0);
  const fresh=h.join(7);assert.equal(fresh.phase,'lobby');
  host.ready();h.flush();h.advance(10000);
  assert.equal(host.phase,'fight');assert.equal(fresh.phase,'fight');
  assert.equal(host.seats.length,n);assert.equal(host.round,fresh.round);
});

for(const n of [2,3,4])test(n+' seats, host closing from fighter select ends the room even immediately after a set',t=>{
  const h=roomTable(t,n),host=h.rooms[0];
  for(const r of h.rooms)r.reportFinish(0,490);
  h.flush();assert(h.rooms.every(r=>r.phase==='results'));
  host.fighterSelect();host.leave();
  h.flush();
  assert(h.rooms.every(r=>r.phase==='idle'));
  assert.equal(h.notes.filter(s=>s==='The host closed the room.').length,n-1);
  h.advance(24000);assert(h.rooms.every(r=>r.phase==='idle'));
});
test('a missing seat shows a bounded countdown on every client that clears on return',t=>{
  const h=roomTable(t,4),[host,a,b,c]=h.rooms;
  c.link.close();h.flush();
  for(const r of h.rooms){
    assert.match(r.connectionNote(),/20s/);
    assert.match(r.connectionNote(r.returnUntil-4700),/5s/);
  }
  h.advance(300);assert(h.rooms.every(r=>!r.holding && !r.connectionNote()));
});

require('../docs/pack-review.js');
for(const count of [2,4])for(const drop of ['before','input','report','card','after']){
  test(count+' connected seats at the final KO, departure at '+drop,t=>{
    const h=roomTable(t,count),{rooms,matches,flush}=h,host=rooms[0],last=rooms.at(-1),link=last.link;
    const cards=rooms.map(()=>[]);
    for(const [i,peer] of matches.entries()){
      peer.review=new DogPack.StockReview(i);
      const r=rooms[i];
      r.events.results=()=>{
        if(r.phase==='results'&&r.game===1&&cards[i].length===0){
          assert.notEqual(peer.known.end,null);
          cards[i].push(DogPack.groupResult(peer.known,host.seats,'online',i));
        }
      };
      for(const w of [peer.known,peer.world]){
        for(const f of w.dogs.slice(1))Object.assign(f,{
          x:-48-f.index*65,y:w.blastBounds().bottom-2,ground:-1,vy:445,stocks:1,respawning:0,invuln:0,
          lastContact:f.index===1?{by:0,frame:0}:null,
        });
      }
    }
    const broken={before:'finish',input:'frame',report:'finish',card:'results'};
    h.block((c,m)=>c===(drop==='card'?link.other:link)&&m[0]===broken[drop]);
    function confirm(){
      for(const [i,m] of matches.entries()){
        m.confirm();
        if(m.known.end!==null)rooms[i].reportFinish(m.known.end,DogPack.confirmedStamp(m.known,rooms[i].checkScore));
      }
      flush();
    }
    for(const m of matches)assert(m.tick(DogFight.idleInput));
    flush();confirm();
    if(drop==='before'){
      assert(rooms.every(r=>r.phase==='fight'));
      last.leave();flush();h.advance(22000);
      assert(cards.every(list=>!list.length));
      assert(rooms.slice(0,-1).every(r=>r.phase==='lobby'&&r.seats.length===count-1&&!r.holding));
      return;
    }
    if(drop!=='after'){
      if(drop==='card'){
        assert.equal(host.phase,'results');assert.equal(last.phase,'fight');
        assert.equal(cards.at(-1).length,0);
      }else assert(cards.every(list=>!list.length));
      link.close();flush();assert(rooms.every(r=>r.holding));
      h.block(null);h.advance(320);confirm();
    }
    assert(rooms.every(r=>r.phase==='results'&&!r.holding));
    for(const [i,m] of matches.entries()){
      const card=cards[i][0];
      assert.equal(card.winner,0);assert.equal(card.players[0].kos,1);
      assert.deepEqual(card.players,cards[0][0].players);
      assert.equal(card.frames,cards[0][0].frames);
      const play=m.review.playback();while(play.step()){}
      assert.deepEqual(DogPack.groupResult(play.world,host.seats,'online',i).players,card.players);
      assert.equal(DogPack.confirmedStamp(play.world,true),DogPack.confirmedStamp(m.known,true));
    }
    if(drop==='after'){
      last.leave();flush();assert(rooms.slice(0,-1).every(r=>r.phase==='lobby'));
    }else{
      const next=count===2?'canal':'wharf';
      for(const r of rooms){r.voteNext(next);flush();}
      assert(rooms.every(r=>r.nextLeaders().includes(next)));
      for(const r of rooms){r.toggleRematch();flush();}
      assert(rooms.every(r=>r.game===2&&r.stage===next&&r.phase==='fight'));
    }
  });
}

function unansweredLink(){
  const c=new EventEmitter(),rtc=c.peerConnection=new EventTarget();
  c.close=()=>c.emit('close');
  c.answer=()=>{rtc.remoteDescription={type:'answer'};rtc.dispatchEvent(new Event('signalingstatechange'));};
  return c;
}
test('a room answer survives retries, clears on a new code and ignores a canceled join', t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const missing=[],notes=[],peers=[];
  const r=new PackRoom({status:m=>notes.push(m),lobby:()=>{},unavailable:s=>missing.push(s)},
    {dog:'pip',name:''},()=>{
      const p=new EventEmitter();peers.push(p);p.destroy=()=>{};p.connect=unansweredLink;return p;
    });
  t.after(()=>r.close());
  const dial=()=>{peers.at(-1).emit('open');return r.link;};
  r.open('join','GAB234');
  dial().answer();assert.match(notes.at(-1),/Room found/);
  t.mock.timers.tick(7200);dial();t.mock.timers.tick(7200);dial();t.mock.timers.tick(7200);
  assert.equal(r.phase,'idle');assert.equal(r.link,null);
  assert.match(notes.at(-1),/host answered.*network/);assert.deepEqual(missing,[]);
  r.open('join','GAB235');const late=dial();r.leave();
  r.open('join','GAB236');dial();late.answer();assert.doesNotMatch(notes.at(-1),/Room found/);
  for(let n=0;n<3;n++)t.mock.timers.tick(7200);
  assert.deepEqual(missing,['GAB236']);assert.match(notes.at(-1),/still open/);
});
test('a duel distinguishes a signaling answer from an unregistered code', t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const notes=[];
  global.Peer=class extends EventEmitter{connect(){return this.link=unansweredLink();}destroy(){}};
  const r=new DogOnline.OnlineSession({status:(_,s)=>notes.push(s),closed:s=>notes.push(s)});
  t.after(()=>{r.close();delete global.Peer;});
  r.action='join';r.code='DAB234';
  for(const failure of ['timeout','close','missing']){
    r.register(false);r.peer.emit('open');const link=r.peer.link;
    if(failure==='missing'){
      r.peer.emit('error',{type:'peer-unavailable'});link.answer();assert.match(notes.at(-1),/No open room/);
    }else{
      link.answer();assert.match(notes.at(-1),/Room found/);
      if(failure==='timeout')t.mock.timers.tick(15000);else link.close();
      assert.match(notes.at(-1),/host answered.*network/);
    }
    assert.equal(r.phase,'idle');
  }
});
