'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle'])require('../docs/'+name+'.js');
const {Battle,idleInput,seededRandom}=DogFight,{PackBattle,PackRollback}=DogPack;
const lead='noodleLeadSnap';
function rival(opening,seed,level='rival'){
  const contacts=[];
  const w=new Battle({mode:'solo',p1:'brisket',p2:'noodle',stage:'nightmail',form:'flat',cpuLevel:level,
    whiffOpening:opening,stockCount:3,fetch:false},(type,e)=>{
      if(e?.moveId===lead)contacts.push([type,e.damage]);
    },seededRandom(seed));
  return {w,contacts};
}
test('Rival Noodle steps out of handle range or in from a whiff to land the knot on either side',()=>{
  for(const dir of [-1,1])for(const [gap,seed] of [[130,3],[222,1]]){
    const {w,contacts}=rival(false,seed),[hero,noodle]=w.dogs,floor=w.terrain[0],middle=(floor.x1+floor.x2)/2;
    Object.assign(hero,{ground:0,x:middle,y:floor.y,face:-dir,damage:80});
    Object.assign(noodle,{ground:0,x:middle+dir*gap,y:floor.y,face:-dir});
    const start=noodle.x;
    for(let n=0;n<50 && !contacts.some(([type])=>type==='hit');n++)
      w.step(1/60,{...idleInput,smash:n===0,smashX:n===0?-dir:0},idleInput);
    assert(Math.sign((noodle.x-start)*dir)===Math.sign(153-gap));
    assert(contacts.some(([type,damage])=>type==='hit' && damage===16));
    assert(contacts.some(([type])=>type==='sweetSpot'));
  }
});
test('the real three-stock opening gives Brisket time to shield the rope',()=>{
  for(const shield of [false,true]){
    const {w,contacts}=rival(true,42);
    for(let n=0;n<28;n++)w.step(1/60,{...idleInput,shield},idleInput);
    assert(contacts.some(([type])=>type===(shield?'block':'hit')));
    assert.equal(w.dogs[0].damage,shield?80:96);
    assert.deepEqual(w.dogs.map(f=>f.stocks),[3,3]);
  }
  const {w}=rival(true,42);w.resetCpu();assert.equal(w.bot.ropePunish,true);
  delete w.bot.ropePunish;w.resetCpu();assert.equal(w.bot.ropePunish,undefined);
  assert.equal(rival(false,42,'rookie').w.bot.ropePunish,undefined);
});
function roster(other,attacker){
  return [0,1].map(i=>({dog:i===attacker?'noodle':other,source:'keys'+i}));
}
function inputs(n,attacker,shield=false){
  return [0,1].map(i=>i===attacker?{...idleInput,smash:n===103}:{...idleInput,shield});
}
test('handle and knot have distinct launches for both couch seats against every fighter',()=>{
  for(const other of ['pip','brisket','noodle','clover','fern','otis'])for(const attacker of [0,1]){
    const speeds=[];
    for(const tip of [false,true]){
      const w=new PackBattle(roster(other,attacker),'nightmail',3),contacts=[];
      w.openEdgeDuel(attacker,120,tip);
      w.emit=(type,e)=>{if(e?.moveId===lead && type==='hit')contacts.push([e.damage,e.speed]);};
      for(let n=0;n<119;n++)w.frame(inputs(n,attacker));
      assert.equal(contacts.length,1);assert.equal(contacts[0][0],tip?16:11);
      speeds.push(contacts[0][1]);
    }
    assert(speeds[1]>1.2*speeds[0],other+' rope-tip launch');
  }
});
test('confirmed rope hits and late shields match offline play on both stations',()=>{
  const sample=w=>w.dogs.map(f=>[f.x,f.y,f.vx,f.vy,f.damage,f.stocks,f.shieldHP]);
  for(const mine of [0,1])for(const block of [false,true]){
    const seats=roster('brisket',0),offline=new PackBattle(seats,'nightmail',3),net=new PackRollback(seats,'nightmail',3,mine,()=>{});
    for(const w of [net.world,net.known,offline])w.openEdgeDuel(0,120,true);
    const packets=[];
    for(let n=0;n<125;n++){
      const row=inputs(n,0,block && n>=108);offline.frame(row);
      packets.push(DogOnline.pack(row[1-mine],true));
      if(n>=5)assert(net.receive(1-mine,n-5,packets[n-5]));
      assert(net.tick(row[mine]));
    }
    for(let n=120;n<125;n++)assert(net.receive(1-mine,n,packets[n]));
    net.confirm();assert.equal(offline.dogs[1].damage,block?120:136);
    assert.deepEqual(sample(net.world),sample(offline));assert.deepEqual(sample(net.known),sample(offline));
  }
});
