'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = globalThis;
for (const part of ['engine','roster','online','pack-battle']) require('../docs/'+part+'.js');
global.DogArt = {draw(){}};
require('../docs/pack-art.js');
const {PackBattle, stages, cameraFrame, couchViews} = DogPack;
const {idleInput} = DogFight;
const seats = ['pip','brisket','fern','otis'].map((dog,i)=>({dog,source:i<2?'keys'+i:'cpu'}));

function arena(stage, mirror=false) {
  const world = new PackBattle(seats,stage,42);
  assert(world.openPairFights(true));
  const [guard,farGuard,returner,farRival] = world.dogs;
  if (mirror) {
    for (const [a,b] of [[guard,farGuard],[returner,farRival]]) {
      const place = f=>({x:f.x,y:f.y,ground:f.ground,face:f.face});
      const left = place(a);
      Object.assign(a,place(b));
      Object.assign(b,left);
    }
  }
  return {world,guard,farGuard,returner,farRival};
}

function view(world,w,h,localSeats,key,n) {
  return {...cameraFrame(world,w,h,n*1000/60,localSeats,72,false,48,false,key)};
}
const screenX = (f,c,w)=>w/2+(f.x-c.x)*c.z;

test('a far knockout preserves the local edgeguard on every big stage and either edge',()=>{
  for (const stage of Object.keys(stages)) for (const mirror of [false,true]) {
    for (const [w,h] of [[1280,720],[390,844]]) {
      const {world,guard,farRival} = arena(stage,mirror), key = {};
      let before;
      for (let n=0;n<150;n++) before=view(world,w,h,1,key,n);
      world.knockouts([farRival]);
      const after=view(world,w,h,1,key,150);
      assert(Math.abs(screenX(guard,before,w)-screenX(guard,after,w))<2);
      assert(after.z>before.z*.98);
      for (let n=151;n<221;n++) assert(view(world,w,h,1,key,n).pairWeight>.98);
    }
  }
});

test('both couch panes and the local station keep a wide Needle Run in frame through landing',()=>{
  for (const stage of Object.keys(stages)) for (const mirror of [false,true]) {
    const {world,guard,returner} = arena(stage,mirror);
    const deck=world.terrain[guard.ground], inward=mirror?-1:1, lip=mirror?deck.x2:deck.x1;
    guard.x=lip+inward*93;
    const own={}, couch={};
    function frame(n) {
      const shared=view(world,1280,720,3,couch,n);
      const split=couchViews(world,shared,1280,720,n*1000/60,3,72,48,true,couch);
      return [split,view(world,1280,720,1,own,n)];
    }
    for(let n=0;n<150;n++)frame(n);
    Object.assign(returner,{x:lip-inward*225,y:deck.y-108,ground:-1,vy:25,jumps:1,face:inward});
    let landed=false;
    for(let i=0;i<38;i++){
      const [split,online]=frame(i+150);
      assert.equal(split?.weight,1,stage+' split before landing');
      assert(online.pairWeight>.98);
      const pane=split.panes.find(p=>p.mask&1);
      for(const f of [returner,guard]){
        const x=screenX(f,pane.camera,pane.width);
        assert(x>f.stats.width*pane.camera.z && x<pane.width-f.stats.width*pane.camera.z);
        const y=360+(f.y-pane.camera.y)*pane.camera.z;
        assert(y<648 && y-f.stats.height*pane.camera.z>48);
      }
      world.frame([idleInput,idleInput,{...idleInput,x:inward,special:i===12},idleInput]);
      landed ||= returner.ground>=0;
    }
    assert(landed && returner.stocks===3,stage);
  }
});

test('an incoming third fighter enters the local shot while the fourth stays across the stage',()=>{
  for(const [w,h] of [[390,844],[1280,720]]){
    const {world,guard,returner,farGuard,farRival}=arena('viaduct');
    const key={};
    for(let n=0;n<150;n++)view(world,w,h,1,key,n);
    let joined=false;
    for(let n=150;n<460;n++){
      world.frame([idleInput,{...idleInput,x:-1},idleInput,idleInput]);
      const c=view(world,w,h,1,key,n);
      if(Math.abs(farGuard.x-guard.x)>195)continue;
      for(const f of [guard,returner,farGuard])assert(screenX(f,c,w)>0 && screenX(f,c,w)<w);
      assert(screenX(farRival,c,w)>w);
      joined=true;break;
    }
    assert(joined);
  }
});

test('pairs can grab and throw outward from the new opening under solo, couch and team lineups',()=>{
  for(const stage of Object.keys(stages)) for(const partner of [0,1,2,3]) for(const humans of [1,2,4]){
    const list=seats.map((s,i)=>({...s,source:i<humans?'keys'+i:'cpu'}));
    const w=new PackBattle(list,stage,42,3,partner);
    assert(w.openPairFights(true));
    const attackers=w.dogs.filter(f=>!f.damage);
    assert.equal(attackers.length,2);
    const victims=new Map();
    for(const f of attackers){
      const rival=w.dogs.find(g=>g.damage===60 && (g.x-f.x)*f.face>0 && Math.abs(g.x-f.x)<100);
      assert(rival && (!partner || w.team(rival)!==w.team(f)));
      assert(f.x<w.stageWidth/2?f.face===-1:f.face===1);
      victims.set(f,rival);
    }
    const thrown=[];
    w.emit=(name,e)=>{if(name==='hit' && e.name==='throw')thrown.push([e.owner.index,e.f.index]);};
    for(let i=0;i<60;i++)w.frame(w.dogs.map(f=>attackers.includes(f)?
      {...idleInput,grab:i===0,x:f.grip && i>13?f.face:0}:idleInput));
    assert.deepEqual(thrown.sort(),attackers.map(f=>[f.index,victims.get(f).index]).sort());
  }
});
