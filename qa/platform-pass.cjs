const test=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../docs/engine.js');
require('../docs/roster.js');
require('../docs/online.js');
const {Battle,idleInput,kits,seededRandom}=window.DogFight;
const config={mode:'local',stage:'bandstand',p1:'pip',p2:'brisket',fetch:false};
const dt=1/60;
const input=change=>({...idleInput,...change});
function dropPosition(w,slot) {
  const f=w.dogs[slot],g=w.dogs[1-slot];
  Object.assign(f,{ground:-1,x:504,y:225,vy:190,face:1,jumps:0,usedDodge:true,usedUp:true});
  Object.assign(g,{ground:0,x:522,y:480,face:-1});
}
function onPerch(w,slot){
  const f=w.dogs[slot],p=w.terrain[1];
  Object.assign(f,{ground:1,y:p.y,x:(p.x1+p.x2)/2,face:slot?-1:1});
  return f;
}
test('the attack stick aims all four aerials during either frame of a platform drop, independently of drift',()=>{
  for(const kind of Object.keys(kits))for(const slot of [0,1])for(const tiltMode of [false,true]){
    for(const delay of [1,2])for(const side of ['forward','back','up','down']){
      const w=new Battle({...config,p1:kind,p2:kind});
      const f=onPerch(w,slot);
      const step=controls=>w.step(dt,...(slot?[idleInput,input(controls)]:[input(controls),idleInput]));
      step({y:1});if(delay===2)step({});
      const x=side==='forward'?f.face:side==='back'?-f.face:0;
      const y=side==='down'?1:side==='up'?-1:0;
      step({x:-f.face,aimStick:true,smashX:x,smashY:y,tiltMode});
      assert.equal(f.ground,-1);assert.equal(f.jumps,1);
      assert.equal(f.attack?.moveId,kits[kind].air[side],kind+' '+side);
    }
  }
});
test('holding movement Down keeps a grounded strike and old rules retain their grounded smash',()=>{
  for(const kind of Object.keys(kits))for(const delay of [0,1,2])for(const tiltMode of [false,true]){
    const w=new Battle({...config,p1:kind});const f=onPerch(w,0);
    for(let i=0;i<delay;i++)w.step(dt,input({y:1}),idleInput);
    w.step(dt,input({y:1,aimStick:true,smashY:1,tiltMode}),idleInput);w.step(dt,idleInput,idleInput);
    assert.equal(f.ground,1);assert.equal(f.attack?.moveId,(tiltMode?kits[kind].tilts:kits[kind].smashes).down);
  }
  const old=new Battle({...config,dropAerials:false});
  const copy=new Battle(config);onPerch(old,0);old.step(dt,input({y:1}),idleInput);
  copy.copyFightFrom(old);
  for(const w of [old,copy]){
    w.step(dt,input({aimStick:true,smashY:1}),idleInput);w.step(dt,idleInput,idleInput);
    assert.equal(w.dogs[0].ground,1);assert.equal(w.dogs[0].attack?.moveId,kits.pip.smashes.down);
  }
});
test('early down aerials connect against the rival below for all six fighters',()=>{
  for(const p1 of Object.keys(kits))for(const p2 of Object.keys(kits))for(const tiltMode of [false,true]){
    const w=new Battle({...config,p1,p2,mode:'training'});w.resetPlatformPractice('below');
    w.step(dt,input({y:1}));w.step(dt,input({aimStick:true,smashY:1,tiltMode}));
    assert.equal(w.dogs[0].attack?.moveId,kits[p1].air.down);
    for(let n=0;n<75 && !w.platformPractice.outcome;n++)w.step(dt,idleInput);
    assert.equal(w.platformPractice.outcome,'aerial');assert(w.dogs[1].damage>0);
  }
});
test('both players choose three different landings without spending or refreshing an air resource',()=>{
  for(const kind of Object.keys(kits))for(const slot of [0,1])for(const target of [3,1,0]){
    const passes=[];
    const w=new Battle({...config,p1:kind,p2:kind},(k,e)=>{if(k==='airPlatformPass')passes.push(e.platform);});
    dropPosition(w,slot);const f=w.dogs[slot];
    for(let n=0;n<120 && f.ground<0;n++) {
      const held=target===0 || (target===1 && !passes.length) || n===0;
      const pair=[idleInput,idleInput];pair[slot]=input({y:held?1:0});w.step(dt,...pair);
      if(f.ground<0)assert(f.usedUp && f.usedDodge && !f.jumps);
    }
    assert.deepEqual(passes,target===3?[]:target===1?[3]:[3,1]);
    assert.equal(f.ground,target);assert.equal(f.jumps,2);
  }
});
test('an aerial or tumble still contacts a thin floor, and a late flick can fast-fall onto it',()=>{
  for(const state of ['aerial','tumble','late']){
    const w=new Battle(config),f=w.dogs[0];dropPosition(w,0);
    if(state==='tumble'){f.stun=.6;w.startTumble(f,false);}
    if(state==='late')f.y=285;
    for(let n=0;n<75 && f.ground<0;n++)w.step(dt,input({y:1,aimStick:state==='aerial' && n===0,smashY:-1}),idleInput);
    assert.equal(f.ground,3,state);
  }
});
test('a moving ferry can be crossed and the solid gate below catches the dog',()=>{
  const passes=[];const w=new Battle({...config,stage:'canal'},(k,e)=>{if(k==='airPlatformPass')passes.push(e.platform);});
  const f=w.dogs[0];Object.assign(f,{x:555,y:304,ground:-1,vy:100});
  for(let n=0;n<100 && f.ground<0;n++)w.step(dt,input({y:1}),idleInput);
  assert.deepEqual(passes,[1]);assert.equal(f.ground,0);
});
test('every matchup can pass both perches and connect with its aerial or landing sweep',()=>{
  for(const p1 of Object.keys(kits))for(const p2 of Object.keys(kits)){
    const w=new Battle({...config,mode:'training',stage:'laundry',p1,p2});
    w.resetPlatformPractice('layers');const d=w.platformPractice;
    let diving=false,swung=false;
    for(let n=0;n<110 && !d.outcome;n++) {
      if(d.phase==='apex')diving=true;
      const attack=!swung && d.phase===(p1==='otis'?'touchdown':'fall');if(attack)swung=true;
      w.step(dt,input({jump:n<8,y:diving && (!swung || p1==='brisket' || p1==='otis')?1:0,attack}));
    }
    assert.equal(d.outcome,p1==='otis'?'sweep':'aerial',p1+' vs '+p2);assert(w.dogs[1].damage>0);
    w.resetTraining();assert.equal(w.stage,'laundry');
  }
});
test('a descending Rival attacks through both perches in a three-stock fight',()=>{
  for(const kind of Object.keys(kits)){
    const passes=[],hits=[];
    const w=new Battle({...config,mode:'solo',cpuLevel:'rival',p1:'brisket',p2:kind},(k,e)=>{
      if(k==='airPlatformPass' && e.f.index===1)passes.push(e.platform);
      if(k==='hit' && e.f.index===0)hits.push(e.moveId);
    },seededRandom(24));
    dropPosition(w,1);w.bot.timer=0;
    for(let n=0;n<80 && !hits.length;n++)w.step(dt,idleInput);
    assert.deepEqual(passes,[3,1]);assert.deepEqual(hits,[kind==='otis'?kits.otis.tilts.down:kits[kind].air[kind==='noodle'?'neutral':'down']]);
    assert.deepEqual(w.dogs.map(f=>f.stocks),[3,3]);
  }
});
function delayedInput(setup,controls,mispredicted,verify){
  const sample=w=>w.dogs.map(f=>[f.x,f.y,f.vy,f.ground,f.airPassHold,f.dropPlatform,f.fastFall,f.jumps,f.usedUp,f.usedDodge,
    f.dropPrep?.frames,f.attack?.moveId,f.attack?.time,f.damage,f.stockGuard,f.stockLift?.exit?.option,
    f.stockLift?.exit?.input.tapped.aimStick,f.stockLift?.exit?.input.smashY]);
  for(const slot of [0,1]){
    const ref=new Battle(config,undefined,seededRandom(42));setup(ref,slot);
    const peers=[0,1].map(side=>{
      let world;const packets=[];
      const session=new window.DogOnline.OnlineSession({start(c,r){world=new Battle(c,undefined,r);}});
      session.side=side;session.dropAerials=true;session.liftChords=true;session.send=p=>{if(p[0]==='input')packets[p[2]]=p[3];};
      session.beginRound(['start',1,config.p1,config.p2,config.stage,42]);
      for(const w of [world,session.match.confirmedWorld])setup(w,slot);
      return {world,net:session.match,packets};
    });
    const history=[sample(ref)];let diverged=false;
    for(let n=0;n<55;n++){
      const pair=[idleInput,idleInput];pair[slot]=input(controls(n));
      ref.step(dt,...pair);history.push(sample(ref));
      for(const [s,p] of peers.entries()){
        if(n>=7)p.net.receive(n-7,peers[1-s].packets[n-7]);
        p.net.tick(()=>pair[s],p.world);
        if(mispredicted(ref,p.world,slot))diverged=true;
        assert.deepEqual(sample(p.net.confirmedWorld),history[p.net.confirmed]);
      }
    }
    verify(ref,slot);assert(diverged);
    for(const [s,p] of peers.entries()){
      const remote=peers[1-s].packets;
      for(let n=p.net.received;n<remote.length;n++)p.net.receive(n,remote[n]);
      p.net.confirm(p.world);assert.deepEqual(sample(p.world),sample(ref));
      assert.deepEqual(sample(p.net.confirmedWorld),sample(ref));
    }
  }
}
test('late Down releases roll back a predicted pass to a real landing on either peer',()=>{
  delayedInput(dropPosition,n=>({y:n<8?1:0}),
    (ref,w,i)=>ref.dogs[i].ground===1 && w.dogs[i].y>ref.terrain[1].y+3,
    (ref,i)=>assert.equal(ref.dogs[i].ground,1));
});
test('a late right-stick packet restores the departure frame and fighter-specific aerial on either seat',()=>{
  delayedInput(onPerch,n=>({y:n===9?1:0,aimStick:n===10,smashY:n===10?1:0}),
    (ref,w,i)=>ref.dogs[i].attack?.moveId===kits[ref.dogs[i].kind].air.down && w.dogs[i].ground===1,
    (ref,i)=>assert(ref.dogs[i].ground>=0));
});
test('late jump and attack packets reconstruct the same rising aerial from a respawn lift on either peer',()=>{
  delayedInput((w,slot)=>w.knockouts([w.dogs[slot]]),
    n=>({jump:n>=17 && n<30,aimStick:n===22,smashY:n===22?-1:0}),
    (ref,w,i)=>ref.dogs[i].attack?.moveId===ref.dogs[i].kit.air.up && !w.dogs[i].attack,
    (w,i)=>{assert.equal(w.dogs[i].stocks,2);assert.equal(w.dogs[i].jumps,1);});
});

function counterExchange(kind,drift,{behind=false,legacy=false}={}){
  const contacts=[];
  const w=new Battle({...config,mode:'solo',cpuLevel:'rival',p2:kind,platformCounter:true},(type,e)=>{
    if(type==='block' || type==='hit')contacts.push([type,e.moveId]);
    else if(type==='platformDrop' && e.fromShield)contacts.push([type]);
  },seededRandom(42));
  if(behind){w.dogs[0].vx=0;w.dogs[1].face=1;}
  if(legacy)delete w.bot.platformCounters;
  const tape=new window.DogFight.FinishTape();
  for(let n=0;n<28;n++){
    const first=input({x:typeof drift==='function'?drift(n):drift});
    tape.record(w,first,idleInput);w.step(dt,first,idleInput);
  }
  const replay=tape.playback(tape.length).battle;
  assert.deepEqual(replay.dogs,w.dogs);
  assert.deepEqual(replay.matchCard,w.matchCard);
  return contacts;
}
test('Rival reads the path below the platform using its own aerial reach',()=>{
  const block=['block','pipFlip'];
  assert.deepEqual(counterExchange('clover',-1).slice(0,3),[block,['platformDrop'],['hit','cloverFore']]);
  assert.deepEqual(counterExchange('clover',1).slice(0,3),[block,['platformDrop'],['hit','cloverSkip']]);
  for(const kind of Object.keys(kits)){
    assert.deepEqual(counterExchange(kind,-1,{behind:true}).slice(0,3),[block,['platformDrop'],['hit',kits[kind].air.back]]);
  }
  assert.deepEqual(counterExchange('brisket',-1),[block]);
  assert.deepEqual(counterExchange('noodle',-1).slice(0,3),[block,['platformDrop'],['hit','noodleCast']]);
});
test('a late change in drift can bait the counter, and old Cup recordings replay their down air',()=>{
  const miss=[['block','pipFlip'],['platformDrop']];
  assert.deepEqual(counterExchange('clover',n=>n<2?1:-1),miss);
  assert.deepEqual(counterExchange('clover',-1,{legacy:true}),miss);
});

function orbitRound(position,controls,legacy=false) {
  const defend=position==='guardOrbit', log=[];
  const w=new Battle({...config,mode:'solo',cpuLevel:'rival',p1:defend?'pip':'clover',p2:defend?'clover':'pip',
    platformCounter:position},(name,e)=>{
    if(name==='hit' || name==='block')log.push([name,e.moveId,e.secondBeat]);
    if(name==='platformDrop' && e.fromShield)log.push(['drop',e.f.index]);
  },seededRandom(42));
  if(legacy)delete w.bot.multiGuard;
  const tape=new window.DogFight.FinishTape();
  for(let n=0;n<35;n++){
    const first=input(controls(log));
    tape.record(w,first,idleInput);w.step(dt,first,idleInput);
  }
  const replay=tape.playback(tape.length).battle;
  assert.deepEqual(replay.dogs,w.dogs);assert.deepEqual(replay.matchCard,w.matchCard);
  assert.deepEqual(w.dogs.map(d=>d.stocks),[3,3]);
  return log;
}
const firstOrbit=['block','cloverOrbit',false],lastOrbit=['block','cloverOrbit',true];
test('Rival covers both beats of Orbit and drops with Pogo Paw, while outward drift slips past the reply',()=>{
  const opening=[firstOrbit,lastOrbit,['drop',1]];
  assert.deepEqual(orbitRound('orbit',()=>({})),[...opening,['hit','pipPogo',undefined]]);
  assert.deepEqual(orbitRound('orbit',()=>({x:-1})),opening);
  assert.deepEqual(orbitRound('orbit',()=>({}),true).slice(0,2),[firstOrbit,['hit','cloverOrbit',undefined]]);
});
test('Pip can punish the second block using the same inputs as Rival, or get caught leaving after the first',()=>{
  const defend=beats=>log=>({shield:true,...(log.filter(e=>e[0]==='block').length>=beats?{x:1,y:1,attack:true}:{})});
  assert.deepEqual(orbitRound('guardOrbit',defend(2)),[firstOrbit,lastOrbit,['drop',0],['hit','pipPogo',undefined]]);
  assert.deepEqual(orbitRound('guardOrbit',defend(1)).slice(0,3),[firstOrbit,['drop',0],['hit','cloverOrbit',undefined]]);
});
test('the Rival holds for a grounded second strike only while its real hitbox can reach the shield',()=>{
  const w=new Battle(config),[pip,guard]=w.dogs;
  Object.assign(pip,{x:570,ground:0,y:w.terrain[0].y,face:1});
  Object.assign(guard,{x:620,ground:0,y:w.terrain[0].y,face:-1});
  for(let n=0;n<20 && pip.attack?.hitBeat!==0;n++)w.step(dt,input({special:n===1}),input({shield:true}));
  assert(w.secondBeatThreat(guard,pip));guard.x+=170;assert.equal(w.secondBeatThreat(guard,pip),false);
});
