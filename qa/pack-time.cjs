'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-room','pack-review','pack-spacing'])require('../docs/'+name+'.js');
const {idleInput}=DogFight,{PackBattle,PackRollback,PackRoom,StockReview}=DogPack;
const seats=['pip','brisket','fern','otis'].map((dog,i)=>({dog,name:dog,id:i,ready:false}));
const row=seats.map(()=>idleInput);
function knockout(w,fallen,attacker){
  const f=w.dogs[fallen];if(attacker!==undefined)w.creditContact(f,w.dogs[attacker],'pipBoltKick');
  w.knockouts([f]);
}
test('timed 2, 3 and 4 player fights respawn every fall and count only the last eligible contact',()=>{
  const noClock=new PackBattle(seats,'signal',14,'time',0,0);assert.equal(noClock.clockFrames,10800);
  for(const n of [2,3,4]){
    const w=new PackBattle(seats.slice(0,n),n===2?'nightmail':'viaduct',14,'time',0,3);
    for(let i=0;i<5;i++)knockout(w,1,0);
    knockout(w,0);
    const loser=w.dogs[1];w.creditContact(loser,w.dogs[0],'pipJab');w.matchFrames+=601;
    knockout(w,1);assert.deepEqual(w.timePoints.slice(0,2),[4,-6]);
    assert(w.dogs.every(f=>!f.absent));assert.equal(w.end,null);
    w.clockFrames=1;w.frame(row.slice(0,n));
    assert.equal(w.endReason,'time');assert.equal(w.end,0);
    assert.equal(w.standings().find(r=>r.seat===1).place,n);
  }
});
test('the buzzer scores simultaneous losses before choosing the leaders for Sudden Death',()=>{
  const w=new PackBattle(seats,'signal',17,'time',0,3);
  for(const [a,b] of [[0,1],[1,0]])w.creditContact(w.dogs[a],w.dogs[b],'pipJab');
  const bottom=w.blastBounds().bottom;
  for(const i of [0,1,2,3])Object.assign(w.dogs[i],{y:bottom+50,ground:-1});
  w.clockFrames=1;w.frame(row);
  assert.deepEqual(w.timePoints,[0,0,-1,-1]);assert.equal(w.suddenDeath.contenders,3);
  for(const i of [0,1])assert.equal(w.dogs[i].damage,300);
  w.knockouts([w.dogs[1]]);assert.equal(w.end,0);assert.equal(w.endReason,'sudden');
  assert.deepEqual(w.timePoints,[0,0,-1,-1]);assert.deepEqual(w.standings().map(r=>r.place),[1,2,3,3]);
});
test('team time scores use both partners, include negative totals and allow a tied team to win in sudden death',()=>{
  const w=new PackBattle(seats,'garden',6,'time',2,3);
  knockout(w,3,1); // friendly contact supplies no KO credit
  assert.deepEqual(w.timePoints,[0,0,0,-1]);
  knockout(w,2,1);knockout(w,1,2);
  w.finishOnTime();assert.equal(w.team(w.dogs[w.end]),'Red');
  const tie=new PackBattle(seats,'wharf',9,'time',3,5);
  knockout(tie,3);knockout(tie,2);tie.finishOnTime();
  assert.equal(tie.suddenDeath.contenders,15);
  tie.knockouts([tie.dogs[0],tie.dogs[3]]);assert.equal(tie.team(tie.dogs[tie.end]),'Blue');
  assert.deepEqual(tie.timePoints,[0,0,-1,-1]);
});
test('a delayed high-percent Bolt Kick produces the same replay, points and winner on all peers',()=>{
  const pair=seats.slice(0,2),stage='nightmail',seed=32;
  const sims=pair.map((_,i)=>new PackRollback(pair,stage,seed,i,()=>{},0,true,0,3,true,2,'time'));
  const direct=new PackBattle(pair,stage,seed,'time',0,3);
  for(const w of [direct,...sims.flatMap(s=>[s.world,s.known])]){
    const [p,r]=w.dogs,lip=w.terrain[0].x2,y=w.terrain[0].y;w.clockFrames=110;
    Object.assign(p,{x:lip-96,y,ground:0,face:1,invuln:0});
    Object.assign(r,{x:lip-40,y,ground:0,face:-1,damage:128,invuln:0});
  }
  const log=[];sims.forEach((s,i)=>{s.review=new StockReview(i);});
  for(let n=0;n<110;n++){
    const inputs=[{...idleInput,x:n<12?1:0,smash:n<12,smashX:1},idleInput];
    log.push(inputs.map(v=>DogOnline.pack(v,true)));direct.frame(log[n].map(DogOnline.unpack));
    for(const [i,s] of sims.entries()){
      if(n>=4)s.receive(1-i,n-4,log[n-4][1-i]);
      assert(s.tick(inputs[i]));
    }
  }
  function check(w){assert.equal(w.end,0);assert.deepEqual(w.timePoints,[1,-1]);assert.equal(w.stockLosses[0].contact.move,'pipBoltKick');}
  check(direct);
  for(const [i,s] of sims.entries()){
    for(let n=106;n<110;n++)s.receive(1-i,n,log[n][1-i]);s.confirm();check(s.world);check(s.known);
  }
  for(const [i,s] of sims.entries()){
    const tape=s.review,clip=tape.resultClip();assert.equal(clip,tape.leadClip);assert.equal(clip.pilot,i);
    const lead=tape.playback(false,clip);while(lead.step()){}
    assert.deepEqual(lead.world.timePoints,[1,-1]);assert.equal(lead.world.end,null);
    assert.equal(lead.world.stockLosses[0].frame,direct.stockLosses[0].frame);
    const rec=tape.playback();while(rec.step()){}check(rec.world);
  }
});
test('room host negotiates points, requires a clock and discards stale ready presses when an older guest joins',()=>{
  const sent=[],r=new PackRoom({start(){},status(){},lobby(){}},seats[0]);r.host=true;r.phase='lobby';
  r.seats=structuredClone(seats.slice(0,2));r.stage='picnic';r.peers.set(1,{open:true,stockClock:true,stockChoice:true,timeBattle:true,send:m=>sent.push(m)});
  r.publish();r.setMinutes(0);r.ready();const stockRev=r.teamRevision;
  r.setStocks('time');r.setMinutes(0);assert.equal(r.minutes,3);assert.equal(r.deadline,0);assert.equal(sent.at(-1)[11],'time');
  r.message(1,['ready',true,stockRev]);assert(!r.seats[1].ready);
  r.ready();r.peers.get(1).timeBattle=false;r.publish();
  assert(!r.canTimeBattle);assert.equal(r.stocks,3);assert(r.seats.every(s=>!s.ready));
  r.setStocks('time');assert.equal(r.stocks,3);r.resetReady();
});

test('the last three seconds can be won or lost from either side; replay takeover changes the score',()=>{
  for(const defend of [false,true])for(const good of [false,true]){
    const pair=(defend?['brisket','pip']:['pip','brisket']).map((dog,i)=>({dog,name:dog,source:i?'cpu':'solo',cpuLevel:'rival'}));
    const w=new PackBattle(pair,'nightmail',581,'time',0,3),rec=new StockReview();
    DogPack.setPointFinish(w,defend);
    const play=(n,correct)=>!correct?idleInput:defend?n<11?{...idleInput,x:-1,shield:true}:n<49?{...idleInput,x:-1}:idleInput:
      n<5?{...idleInput,x:1,smash:true,smashX:1}:idleInput;
    for(let n=0;n<180;n++){rec.before(w);const inputs=[play(n,good),w.cpuSeat(1)];w.frame(inputs);rec.after(w,inputs);}
    assert.equal(w.end,good?0:1);assert.equal(w.endReason,'time');
    const clip=rec.resultClip(),view=rec.playback(false,clip);
    while(view.step()){}
    assert.deepEqual(view.world.timePoints,w.timePoints);
    if(clip.leadChange){
      assert.equal(clip.loss.contact.move,'pipBoltKick');assert.equal(clip.pilot,0);
      const retry=rec.playback(true,clip);
      while(retry.step(play(retry.frame,!good))){}
      assert.notDeepEqual(retry.world.timePoints,w.timePoints);
      assert.deepEqual(w.timePoints,good?[0,-1]:[-1,0]);
    }else assert.equal(clip.reason,'time');
  }
});
test('the held lead change outlives the rolling input buffer and a later unrelated fall',()=>{
  const pair=seats.slice(0,2).map((s,i)=>({...s,source:'keys'+i})),w=new PackBattle(pair,'nightmail',581,'time',0,3),t=new StockReview();
  DogPack.setPointFinish(w,false);w.clockFrames=900;
  for(let n=0;n<900;n++){
    const attack=n<5?{...idleInput,x:1,smash:true,smashX:1}:idleInput;
    const walk=n>=340 && n<530?{...idleInput,x:-1}:idleInput,inputs=[attack,walk];
    t.before(w);w.frame(inputs);t.after(w,inputs);
  }
  assert.equal(w.end,0);assert(t.blocks[0].start>t.leadClip.base.matchFrames);
  assert.notEqual(t.leadClip,t.latest);assert.equal(t.resultClip(),t.leadClip);
  const replay=t.playback(false,t.leadClip);while(replay.step()){}
  assert.equal(replay.world.stockLosses.length,1);assert.deepEqual(replay.world.timePoints,[0,-1]);
  const finish=t.playback(false,t.deciding);while(finish.step()){}
  assert.deepEqual(finish.world.timePoints,w.timePoints);assert.equal(finish.world.end,0);
});
test('team and free-for-all calls use the entire simultaneous frame and retain the KO that forced a tiebreak',()=>{
  for(const partner of [0,2]){
    const w=new PackBattle(seats,'garden',37,'time',partner,3);
    w.timePoints=partner?[1,0,0,0]:[1,0,-1,-1];
    const events=[];w.emit=(name,e)=>{if(name==='stockReport')events.push(e);};
    w.knockouts([w.dogs[2],w.dogs[3]]);assert(!events[0].leadChange);
    w.clockFrames=1;
    Object.assign(w.dogs[0],{x:w.blastBounds().right+10,y:300,ground:-1});
    const tape=new StockReview(3);tape.before(w);w.frame(row);tape.after(w,row.map(i=>DogOnline.pack(i,true)));
    assert(w.suddenDeath);assert.equal(tape.leadClip.leadChange.remaining,0);
    assert.equal(tape.leadClip.pilot,3);assert.equal(tape.leadClip.leadChange.leaders,3);
    assert.match(DogPack.pointCall(w,tape.leadClip.leadChange),/tied/i);
    const atTime=w.timePoints.slice(),lossCount=w.stockLosses.length;
    w.suddenDeath.intro=0;
    for(const f of w.dogs.filter(f=>!f.absent && (partner?w.team(f)==='Blue':f.index===1)))
      Object.assign(f,{x:w.blastBounds().right+10,y:300,ground:-1});
    tape.before(w);w.frame(row);tape.after(w,row.map(i=>DogOnline.pack(i,true)));
    assert.equal(w.endReason,'sudden');assert.deepEqual(w.timePoints,atTime);
    assert.equal(tape.leadClip.leadChange.lossCount,lossCount);assert.equal(tape.resultClip(),tape.deciding);
  }
});
