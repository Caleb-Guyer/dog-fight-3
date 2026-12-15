'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-grab','pack-ledge','pack-room'])require('../docs/'+name+'.js');
const {Battle,kits,grabs,throws,pummels,idleInput}=DogFight;
const {PackBattle,PackRollback}=DogPack;
const seats=kind=>[kind,'pip'].map(dog=>({dog}));
const duel=(p1,grappleKits=true)=>new Battle({p1,p2:'pip',mode:'local',stage:'nightmail',grappleKits});
function line(w,dir=1,x=500){
  for(const [i,f] of w.dogs.entries())Object.assign(f,{ground:0,x:x+i*45*dir,y:w.terrain[0].y,face:i?-dir:dir,invuln:0});
}
test('the six fighters have distinct catch, pummel and throw moves with timed releases',()=>{
  const all=new Set();
  for(const k of Object.values(kits)){
    for(const key of [k.grab,k.dashGrab,k.pivotGrab,k.pummel,...Object.values(k.throws)]){
      const m=grabs[key] || throws[key] || pummels[key];
      assert(m.label && m.start>0 && m.end>m.start+m.active,key);
      assert(!all.has(key),key);all.add(key);
    }
  }
  assert.equal(all.size,48);
});
for(const kind of ['fern','otis'])test(kind+' can catch, pummel and throw four ways on both sides in both battle engines',()=>{
  for(const dir of [-1,1])for(const [way,x,y] of [['forward',dir,0],['back',-dir,0],['up',0,-1],['down',0,1]]){
    const traces=[];
    for(const w of [duel(kind),new PackBattle(seats(kind),'nightmail',42)]){
      line(w,dir);
      const hits=[];w.emit=(type,e)=>{if(['grabCatch','pummelHit','throwRelease'].includes(type))hits.push(e.moveId);};
      for(let i=0;i<80;i++){
        const m={...idleInput,grab:i===0,attack:i===20,...(i===48?{x,grabX:x,y}:{})};
        if(w.seats)w.frame([m,idleInput]);else w.step(1/60,m,idleInput);
      }
      assert.deepEqual(hits,[kits[kind].grab,kits[kind].pummel,kits[kind].throws[way]]);
      const target=w.dogs[1];
      assert(!target.grip && target.damage>5);
      traces.push([target.damage,target.face,Math.sign(target.vx)]);
      w.spawn(w.dogs[0],true);assert.equal(w.dogs[0].kit.grab,kits[kind].grab);
    }
    assert.deepEqual(traces[0],traces[1]);
  }
});
test('Passing Lane crosses a rival in stride but stays onstage at either lip',()=>{
  for(const dir of [-1,1])for(const near of [false,true]){
    const w=duel('fern'),[f,r]=w.dogs,floor=w.terrain[0];
    line(w,dir,near?(dir===1?floor.x2-55:floor.x1+55):500);
    w.catchRival(f,r,{moveId:'fernPass'});
    const start=f.x;
    for(let i=0;i<10;i++)w.step(1/60,idleInput,idleInput);
    assert.equal(f.grip.phase,'hold');assert.equal(f.face,near?dir:-dir);
    assert(near?f.x===start:(f.x-r.x)*dir>0);
    assert(f.x>=floor.x1 && f.x<=floor.x2);
  }
});
test('both legacy recordings and negotiated older rooms keep their original grabs through a respawn',()=>{
  for(const [kind,base] of [['fern','pip'],['otis','brisket']]){
    const rollback=new PackRollback(seats(kind),'nightmail',32,0,()=>{},0,true,0,0,true,2,3,true,true,true,true,true,true,true,true,true,false);
    for(const w of [duel(kind,false),rollback.known,rollback.world]){
      const f=w.dogs[0];w.spawn(f,true);
      for(const id of ['grab','dashGrab','pivotGrab','pummel','throws','shoulderCarry'])assert.deepEqual(f.kit[id],kits[base][id]);
    }
  }
});
