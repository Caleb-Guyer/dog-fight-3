'use strict';
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle'])require('../docs/'+name+'.js');
const {Battle,idleInput:idle,seededRandom}=DogFight;
function scenario({group=false,actor='pip',foe='brisket',direction=1,distance=55,damage=0,response='none',start=0,follow=16,move='jab',reply=0,height=0,speed=0}={}){
 const w=group?new DogPack.PackBattle([actor,foe].map(dog=>({dog})),'nightmail',29):
   new Battle({p1:actor,p2:foe,mode:'local',stage:'nightmail',fetch:false},()=>{},seededRandom(29));
 const [a,b]=w.dogs,y=w.terrain[0].y;
 for(const [i,f] of w.dogs.entries())Object.assign(f,{ground:i||!height?0:-1,x:565+i*distance*direction,y:y-(i?0:height),vx:0,vy:i?0:speed,face:i?-direction:direction,damage:i?damage:0,coyote:0});
 let t,ready=[],events=[],moves=[];
 w.emit=(k,e)=>{if(['hit','clash','block','shieldHit','parry','grabCatch','throwRelease','pounce'].includes(k))events.push([t,k,e.owner?.index,e.moveId,e.damage]);};
 const tap={attack:true,quickAttack:true};
 let prior;
 for(t=0;t<108;t++){
  const p={...idle},r={...idle};
  if(move==='jab'&&[0,follow,follow+12].includes(t))Object.assign(p,tap);
  if(move==='pounce'&&(t===0||t===follow))Object.assign(p,{x:direction,special:true});
  if(move==='poke'&&!t)Object.assign(p,tap,{x:direction});
  if(move==='snap'&&!t)Object.assign(p,{smash:true,smashX:direction});
  if(move==='air'&&!t)Object.assign(p,tap,{x:direction});
  if(move==='air'&&t===follow)Object.assign(p,tap,{x:direction});
  if(t>=start){
   if(response==='guard')r.shield=true;
   if(response==='jump'||response==='drift')Object.assign(r,{jump:t===start,jumpHeld:true,x:response==='drift'?direction:0});
   if(response==='away')r.x=direction;
  }
  if(reply===t&&reply)Object.assign(r,tap,{shield:false,x:0});
  if(group)w.frame([p,r]);else w.step(1/60,p,r);
  if(a.followPounce>0)ready.push(t);
  const state=a.attack?.moveId;
  if(state&&state!==prior)moves.push([t,state,!!a.attack?.secondPounce]);prior=state;
 }
 return {moves,ready:ready.length?[ready[0],ready.at(-1)]:[],events,damage:[a.damage,b.damage],space:Math.round((b.x-a.x)*direction)};
}
const test=require('node:test'),assert=require('node:assert/strict');
for(const group of [false,true])for(const direction of [-1,1]){
  const setup=(opts={})=>scenario({group,direction,...opts});
  const label=(group?'group':'duel')+' to the '+(direction<0?'left':'right');
  test(label+' · Pip can finish a jab string, earn a second pounce and be punished on a miss',()=>{
    const chain=setup();
    assert.deepEqual(chain.moves.map(m=>m[1]),['pipJab','pipCross','pipHeel']);
    assert.deepEqual(chain.damage,[0,17]);
    assert.deepEqual(setup({response:'guard'}).damage,[0,0]);
    assert.deepEqual(setup({response:'guard',start:3}).damage,[0,4]);
    const leap=(o={})=>setup({move:'pounce',...o});
    for(const response of ['none','jump','drift']){
      assert.deepEqual(setup({response}).damage,[0,17]);
      const result=leap({response});
      assert.deepEqual(result.damage,[0,17.2]);
      assert.deepEqual(result.moves.map(m=>m[2]),[false,true]);
      assert.deepEqual(result.ready,[2,15]);
    }
    assert.deepEqual(leap({response:'guard'}).ready,[]);
    assert.deepEqual(leap({response:'guard',start:3}).damage,[0,9]);
    assert.deepEqual(leap({follow:-1}).ready,[2,28]);
    assert.deepEqual(leap({follow:-1,distance:185,response:'away'}).damage,[0,0]);
    const miss=leap({distance:260,follow:-1,reply:18});
    assert.deepEqual(miss.ready,[]);assert.deepEqual(miss.damage,[7,0]);
  });
  test(label+' · Noodle has distinct close, tip and falling rope hits with a gap for shield',()=>{
    const rope=(move,distance,options)=>setup({actor:'noodle',move,distance,...options});
    for(const [move,distance,damage] of [['poke',55,5],['poke',130,7],['poke',150,0],['snap',55,11],['snap',180,16]]){
      assert.deepEqual(rope(move,distance).damage,[0,damage]);
    }
    const fall={height:48,speed:55,follow:24},land=rope('air',90,fall);
    assert.deepEqual(land.moves.map(m=>m[1]),['noodleCast','noodleKnotPoke']);
    assert.deepEqual(land.damage,[0,11]);
    assert.deepEqual(rope('air',90,{...fall,response:'guard',start:10}).damage,[0,6]);
  });
}
