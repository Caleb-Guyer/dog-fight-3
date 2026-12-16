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
  assert.equal(f.kind,kind);
  if(group)assert.equal(f.skin,kind);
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

require('../docs/pack-review.js');
require('../docs/pack-sound.js');
const {PackBattle,StockReview,confirmedStamp}=DogPack;
function edge(dog,mode,dist,pressure,roll,legacy,level,dir){
 const w=mode==='group'?new PackBattle([{dog:'clover'},{dog,source:'cpu',cpuLevel:level}],'nightmail',1):new Battle({mode:'solo',stage:'nightmail',p1:'clover',p2:dog,cpuLevel:level,fetch:false},()=>{},seededRandom(1));
 const [r,f]=w.dogs,deck=w.terrain[0];Object.assign(f,{ground:0,x:dir===1?deck.x2-dist:deck.x1+dist,y:deck.y,face:dir,invuln:0});Object.assign(r,{ground:0,x:f.x+dir*pressure,y:deck.y,face:-dir,invuln:0});
 w.random=()=>roll;
 const b=w.brains?.[1]||w.bot;if(legacy)delete b.checkRunway;
 b.timer=0;
 const a=w.brains?w.cpuSeat(1):w.cpu(1/60,f,r);return [a.special,Math.sign(a.x),Math.sign(a.y)]
}
for(const dog of ['fern','otis']){
  test(dog+' only lunges when there is room to stop, including old input playback',()=>{
    for(const dir of [-1,1])for(const mode of ['solo','group']){
      const decide=(dist,legacy=false)=>edge(dog,mode,dist,105,.45,legacy,'arcade',dir);
      assert.deepEqual(decide(400),[true,dir,0]);
      assert.equal(decide(160)[0],false);
      assert.deepEqual(decide(160,true),[true,dir,0]);
    }
  });
}
for(const dog of Object.keys(fighters))test(dog+' CPU returns with the selected identity, replays its inputs and keeps its sound',()=>{
  const seats=[{dog:'noodle',source:'keys0'},{dog,source:'cpu',cpuLevel:'arcade'}];
  const w=new PackBattle(seats,'nightmail',12),tape=new StockReview();
  const f=w.dogs[1];w.knockouts([f]);
  for(let n=0;n<280;n++)w.frame([idle,idle]);
  const cpu=w.cpu;
  let calls=0;
  w.cpu=function(dt,self,foe){
    assert.equal(self.kind,dog);assert.equal(self.kit.specials.side,kits[dog].specials.side);calls++;
    return cpu.call(this,dt,self,foe);
  };
  const rows=[];
  for(let n=0;n<130;n++){
    tape.before(w);
    const row=[{...idle,x:n<32?1:0,attack:n===30},w.cpuSeat(1)];rows.push(row);
    w.frame(row);tape.after(w,row);
  }
  assert(calls>0);const play=tape.playback(false,{base:tape.blocks[0].world,skip:0,pilot:0,rows});
  while(play.step()){}
  assert.equal(play.world.random.state,w.random.state);
  assert.equal(confirmedStamp(play.world,true),confirmedStamp(w,true));assert.equal(play.world.dogs[1].kind,dog);
  const cue=(kind,skin)=>{
    const tones=[],note=(...args)=>tones.push(args),owner={kind,skin,attack:{power:.33}};
    FightAudio.cue(note,'hit',{owner,moveId:kits[dog].ground[0]});
    FightAudio.cue(note,'smashRelease',{f:owner});
    FightAudio.cue(note,'wallKick',{f:owner});
    assert(tones.every(([a,b])=>isFinite(a)&&isFinite(b)));return tones;
  };
  assert.deepEqual(cue(dog),cue(f.kind,f.skin));
  if(f.stats.base){
    assert.deepEqual(cue(dog),cue(f.stats.base,dog));
    assert.notDeepEqual(cue(dog),cue(f.stats.base));
  }
});

function response({side=1,level='arcade',hit=true,edge=false,jump=-1,attack=-1,guard=0,retreat=0}={}){
 const w=new PackBattle([{dog:'clover'},{dog:'brisket',source:'cpu',cpuLevel:level}],'nightmail',1452);
 const [f,b]=w.dogs,deck=w.terrain[0],start=edge?(side>0?deck.x2-230:deck.x1+230):(deck.x1+deck.x2)/2;
 Object.assign(f,{ground:0,x:start+side*154,y:deck.y,face:-side,vx:-side*220,invuln:0,moveHistory:hit?[{moveId:'cloverRound',power:1}]:[]});
 Object.assign(b,{ground:0,x:start,y:deck.y,face:side,vx:0,invuln:0,damage:20});
 const hits=[];w.emit=(name,e)=>{if(['hit','block','grabCatch','parry'].includes(name))hits.push([n,name,e.moveId,e.owner?.kind,e.f?.kind])};
 let n=0,opened;
 for(;n<66;n++){
 const row=[{...idle,x:n<retreat?side:0,shield:n<guard,jump:n>=jump&&jump>=0&&n<jump+2,attack:attack===n},w.cpuSeat(1)];
 if(n===0)opened=w.brains[1].nextIntercept;
 w.frame(row);
 }return {opened,hits};}
test('Brisket challenges a disc approach after seeing it and leaves time to block or jump back and punish',()=>{
  assert.equal(response({level:'rookie'}).opened,undefined);
  for(const side of [-1,1])for(const level of ['arcade','rival']){
    const opts={side,level};
    assert.equal(response({...opts,hit:false}).opened,undefined);
    assert.equal(response({...opts,edge:true}).opened,undefined);
    const idleResult=response(opts);
    assert.equal(idleResult.opened,1.25);
    assert.deepEqual(idleResult.hits[0],[10,'hit','brisketCharge','brisket','clover']);
    const guard=response({...opts,guard:24,attack:29});
    assert.deepEqual(guard.hits.slice(0,2),[[8,'block','brisketCharge','brisket','clover'],[36,'hit','cloverTap','clover','brisket']]);
    const bait=response({...opts,jump:3,retreat:20,attack:22});
    assert.deepEqual(bait.hits[0],[28,'hit','cloverOrbit','clover','brisket']);
  }
});
