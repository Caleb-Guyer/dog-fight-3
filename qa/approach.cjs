'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const n of ['engine','roster','online','pack-battle','pack-grab','pack-ledge'])require('../docs/'+n+'.js');
function stage(kind,pack,dir){
  const w=pack?new DogPack.PackBattle([{dog:'pip'},{source:'cpu',dog:kind,cpuLevel:'arcade'}],'nightmail',123):
    new DogFight.Battle({p1:'pip',p2:kind,mode:'solo',stage:'nightmail',cpuLevel:'arcade',fetch:false});
  const [r,f]=w.dogs,floor=w.terrain[0],center=(floor.x1+floor.x2)/2;
  Object.assign(f,{ground:0,face:dir,x:center,y:floor.y,invuln:0});
  Object.assign(r,{ground:0,face:-dir,x:center+145*dir,y:floor.y,vx:-190*dir,invuln:0});
  return {f,r,floor,w,read:()=>pack?w.cpuSeat(1):w.cpu(1/60)};
}
test('Arcade Noodle plants for Lead Snap and uses Tug when running on both sides',()=>{
  for(const pack of [false,true])for(const dir of [-1,1]){
    const {read,f,r}=stage('noodle',pack,dir);
    // Outside the range where a quick Knot Poke would land first in a group fight.
    r.x=f.x+170*dir;
    const aim=read();
    assert.equal(aim.smashX,dir);assert.equal(aim.aimStick,true);assert(!aim.tiltMode);
    f.run={face:dir};
    const rope=read();assert.equal(rope.special,true);assert.equal(rope.x,0);
  }
});
test('Otis meets a rush with Wool Bale once, refuses a second lunge and stops before a drop',()=>{
  for(const pack of [false,true])for(const dir of [-1,1]){
    const {read,f,r,floor,w}=stage('otis',pack,dir);
    assert.equal(read().special,true);
    const old=w.bot;
    if(pack)w.bot=w.brains[1];
    assert.equal(w.interceptApproach(f,r),null);
    w.bot.nextIntercept=0;f.x=dir>0?floor.x2-152:floor.x1+152;r.x=f.x+145*dir;
    assert.equal(w.interceptApproach(f,r),null);
    w.bot=old;
  }
});
test('saved brains keep their previous strategy across stocks',()=>{
  const {w}=stage('noodle',false,1);
  assert.equal(w.bot.readApproach,true);w.resetCpu();assert.equal(w.bot.readApproach,true);
  delete w.bot.readApproach;w.resetCpu();assert.equal(w.bot.readApproach,undefined);
});
