'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','fighter-lessons'])require('../docs/'+name+'.js');
const {Battle,idleInput,kits,seededRandom}=DogFight;
const {PackRollback,PackBattle}=DogPack;
const attack={...idleInput,attack:true,tapped:{attack:true}};
const shield={...idleInput,shield:true};
for(const kind of Object.keys(kits))test(kind+' can attack on either ledge, and a waiting shield blocks the climb',()=>{
  for(const right of [false,true])for(const guard of [false,true]){
    const demo=new FighterSchool.Demonstration(kind,'ledge-attack',0,null,false,false,null,{right,shield:guard});
    assert(demo.battle.dogs[0].ledge);
    assert.equal(demo.trial.canStep(idleInput),false);
    while(!demo.ended)demo.step();
    assert(demo.trial.done);assert(!demo.trial.missed);
    assert.equal(demo.trial.outcome,guard?'blocked':'hit');
    assert.equal(demo.battle.dogs[1].damage===0,guard);
    assert(demo.battle.dogs[0].ground>=0);
  }
});
test('the boot tip rewards spacing against every dog and the hoist catches a jumper over the sweep',()=>{
  function damage(kind,rival,offset,height,right){
    const b=new Battle({mode:'local',stage:'nightmail',p1:kind,p2:rival},undefined,seededRandom(11));
    b.placeLedgeStrike(0,right,true);
    const target=b.dogs[1];target.x+=offset*(right?-1:1);
    if(height){target.y-=height;target.ground=-1;}
    for(let tick=0;tick<35;tick++)b.step(1/60,tick===0?attack:idleInput,idleInput);
    return target.damage;
  }
  for(const right of [false,true]){
    for(const rival of Object.keys(kits)){
      assert.equal(damage('fern',rival,0,0,right),8);
      assert.equal(damage('fern',rival,-28,0,right),6);
    }
    assert.equal(damage('fern','pip',0,86,right),0);
    assert.equal(damage('otis','pip',0,86,right),11);
  }
});
test('the guard can play the three-stock opening from either side and block both new attacks',()=>{
  for(const kind of ['fern','otis'])for(const right of [false,true])for(const block of [false,true]){
    const hits=[];
    const b=new Battle({mode:'solo',p1:'brisket',p2:kind,stage:'nightmail',cpuLevel:'rival',
      stockCount:3,ledgeStrike:right?'right':'left'},(name,e)=>{if(e?.moveId===kits[kind].ledgeAttack)hits.push(name);},seededRandom(42));
    for(let n=0;n<28;n++)b.step(1/60,block?shield:idleInput,idleInput);
    assert(hits.includes(block?'block':'hit'),hits.join(','));
    assert.equal(b.dogs[0].damage===0,block);assert.equal(b.dogs[1].stocks,3);
  }
});
test('original rules keep the original ledge attacks when restoring a previous snapshot',()=>{
  for(const kind of ['fern','otis']){
    const config={mode:'local',p1:kind,p2:'pip',stage:'nightmail'};
    const current=new Battle(config),old=new Battle({...config,fighterLedges:false});
    assert.equal(current.dogs[0].kit.ledgeAttack,kits[kind].ledgeAttack);
    current.copyFightFrom(old);
    assert(!current.fighterLedges);
    assert.equal(current.kitForRules(kind).ledgeAttack,kits[kind==='fern'?'pip':'brisket'].ledgeAttack);
  }
});
test('late ledge attacks and shields converge on both rollback seats',()=>{
  for(const kind of ['fern','otis'])for(const slot of [0,1]){
    const seats=(slot?['pip',kind]:[kind,'pip']).map(dog=>({dog}));
    const direct=new PackBattle(seats,'picnic',42),log=[],moves=new Set();
    const peers=seats.map((_,i)=>new PackRollback(seats,'picnic',42,i,()=>{}));
    for(const b of [direct,...peers.flatMap(s=>[s.known,s.world])])b.placeLedgeStrike(slot,!!slot,true);
    for(let n=0;n<70;n++){
      const strike=n===0?attack:idleInput,guard=n<25?shield:idleInput;
      const row=slot?[guard,strike]:[strike,guard];log.push(row.map(v=>DogOnline.pack(v,true)));
      direct.frame(log[n].map(DogOnline.unpack));moves.add(direct.dogs[slot].attack?.moveId);
      for(const [i,sim] of peers.entries()){
        if(n>=4)assert(sim.receive(1-i,n-4,log[n-4][1-i]));assert(sim.tick(row[i]));
      }
    }
    assert(moves.has(kits[kind].ledgeAttack));assert.equal(direct.dogs[1-slot].damage,0);
    const state=b=>b.dogs.map(f=>[f.x,f.y,f.vx,f.vy,f.stocks,f.damage,f.ground,f.shieldHP]);
    for(const [i,sim] of peers.entries()){
      for(let n=66;n<70;n++)assert(sim.receive(1-i,n,log[n][1-i]));
      sim.confirm();assert.deepEqual(state(sim.known),state(direct));assert.deepEqual(state(sim.world),state(direct));
    }
  }
});
