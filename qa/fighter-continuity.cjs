'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-grab','pack-ledge'])require('../docs/'+name+'.js');
const {Battle,kits,fighters,seededRandom,idleInput:idle}=DogFight;
const dirs={neutral:[0,0],forward:[1,0],back:[-1,0],up:[0,-1],down:[0,1],side:[1,0]};
function run(kind,group,respawn,action,dir){
  const w=group?new DogPack.PackBattle([kind,'pip'].map(dog=>({dog})),'nightmail',99):
    new Battle({p1:kind,p2:'pip',mode:'local',stage:'nightmail',fetch:false},()=>{},seededRandom(99));
  const [f,r]=w.dogs;
  const frame=input=>group?w.frame([input,idle]):w.step(1/60,input,idle);
  if(respawn){
    w.knockouts([f]);
    for(let t=0;t<280;t++)frame(idle);
    assert.equal(f.stocks,2);
    assert(!f.stockLift&&!f.stockGuard&&!f.respawning&&!f.invuln);
  }
  assert.equal(f.skin||f.kind,kind);
  assert.deepEqual(f.stats,fighters[kind]);
  assert.deepEqual(f.kit,kits[kind]);
  const air=action==='air',ground=w.terrain[0].y;
  Object.assign(f,{ground:air?-1:0,x:535,y:ground-(air?62:0),face:1,vx:0,vy:0,jumps:1,coyote:0});
  Object.assign(r,{ground:0,x:dir==='back'?486:584,y:ground,face:-1,vx:0,vy:0});
  const [x,y]=dirs[dir],trace=[],contacts=[];
  let move,t;
  w.emit=(type,e)=>{if(type==='hit'||type==='grabCatch')contacts.push([t,type,e.moveId,e.damage,e.speed]);};
  for(t=0;t<72;t++){
    const input=t===0?{...idle,x,y,...(action==='specials'?{special:true}:action==='smashes'?{smash:true,smashX:x,smashY:y}:
      action==='grab'?{grab:true}:{attack:true,quickAttack:true})}:idle;
    frame(input);
    move??=f.attack?.moveId;
    trace.push([f.x,f.y,f.vx,f.vy,f.attack?.moveId,f.attack?.time,f.jumps,f.helpless,r.damage,r.x,r.y,r.vx,r.vy]);
  }
  const expected=action==='grab'?f.kit.grab:action==='jab'?f.kit.ground[0]:f.kit[action][dir];
  assert.equal(move,expected,kind+' '+action+' '+dir+' got '+move+' wanted '+expected);
  return {trace,contacts};
}
for(const kind of Object.keys(fighters))test(kind+' keeps the same kit, contact and motion after returning in both modes',()=>{
  for(const action of ['jab','tilts','air','specials','smashes','grab']){
    const directions=['jab','grab'].includes(action)?['neutral']:Object.keys(kits[kind][action]);
    for(const dir of directions){
      const ref=run(kind,false,false,action,dir);
      for(const [group,respawn] of [[true,false],[false,true],[true,true]]){
        const current=run(kind,group,respawn,action,dir);
        assert.deepEqual(current,ref,[kind,action,dir,group,respawn].join(' '));
      }
    }
  }
});
