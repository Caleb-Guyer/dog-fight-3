'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle'])require('../docs/'+name+'.js');
const {PackBattle}=DogPack,{kits,idleInput:idle}=DogFight,dt=1/60;
function make(stage,team=2){
  return new PackBattle(['clover','fern','noodle','otis'].map(dog=>({dog})),stage,218,3,team);
}
function cast(w,f,projectile){
  const moveId=projectile==='snare'?kits.noodle.specials.down:kits.clover.specials.neutral;
  w.throwItem(f,{projectile,moveId});
  return w.projectiles.at(-1);
}
for(const stage of Object.keys(DogPack.stages))test(stage+' removes only the outgoing dog’s attack on a stock loss',()=>{
  for(const knocked of [0,2]){
    const w=make(stage),[a,,b]=w.dogs;
    const disc=cast(w,a,'return'),trap=cast(w,b,'snare');
    assert.equal(w.projectiles.length,2);
    const old=w.dogs[knocked];
    w.knockouts([old]);
    assert.equal(old.stocks,2);
    assert.deepEqual(w.projectiles,[knocked===0?trap:disc]);
    assert.notEqual(w.projectiles[0].owner,knocked);
    for(let i=0;i<180;i++){
      w.frame([idle,idle,idle,idle]);
      assert(!w.projectiles.some(d=>d.owner===knocked));
    }
    assert.equal(w.projectiles.length,0);
  }
});
test('Round Trip crosses both opponents once per leg and ignores overlapping allies',()=>{
  const w=make('viaduct'),[a]=w.dogs;
  const events=[];
  for(const f of w.dogs)Object.assign(f,{ground:0,x:f.index===0?500:628,y:w.terrain[0].y,face:1,invuln:0});
  const disc=cast(w,a,'return');
  w.emit=(name,e)=>{if(name==='hit')events.push([e.f.index,disc.back]);};
  // Hold the same targets on the line to challenge the hit ledger, independent of knockback.
  for(let i=0;i<115;i++)w.updateDiscs(dt);
  assert.deepEqual(events,[[3,false],[1,false],[3,true],[1,true]]);
  assert.equal(w.dogs[2].damage,0);assert.equal(w.projectiles.length,0);
});
test('a replacement Trip Line rides a moving deck and trips one opponent, never its own team',()=>{
  for(const stage of ['signal','wharf']){
    const w=make(stage),[ally,rival,f]=w.dogs;
    const index=stage==='wharf'?2:1,p=w.terrain[index],x=p.x1+55;
    Object.assign(f,{x:x-53,face:1,ground:index,y:p.y});
    const first=cast(w,f,'snare'),trap=cast(w,f,'snare');
    assert(!w.projectiles.includes(first));
    const events=[];
    w.emit=(name,e)=>{if(name==='hit')events.push(e.f.index);};
    for(let i=0;i<12;i++)w.updateDiscs(dt);
    assert.equal(trap.platform,index);
    const offset=trap.offset;
    Object.assign(p,DogPack[stage+'Terrain'](.6)[index]);
    Object.assign(ally,{ground:index,x:p.x1+offset,y:p.y,invuln:0});
    for(let i=0;i<14;i++)w.updateDiscs(dt);
    assert.deepEqual(events,[]);
    assert.equal(trap.x,p.x1+offset);assert.equal(trap.y,p.y-3);
    Object.assign(rival,{ground:index,x:trap.x,y:p.y,invuln:0});
    for(let i=0;i<5;i++)w.updateDiscs(dt);
    assert.deepEqual(events,[1]);assert.equal(w.projectiles.length,0);
  }
});
