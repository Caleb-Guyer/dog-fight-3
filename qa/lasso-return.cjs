'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['engine','roster','online','pack-battle','pack-spacing'])require('../docs/'+file+'.js');
const {idleInput,Battle,seededRandom}=DogFight;
const {LassoReturn,placeLassoReturn,PackBattle,PackRollback}=DogPack;
const seats=[{dog:'pip'},{dog:'noodle',source:'cpu',cpuLevel:'rival'}];
const stage='nightmail';
for(const right of [false,true]){
  test('Rival drifts into the tether on the '+(right?'right':'left')+' in solo and couch matches',()=>{
    for(const pack of [false,true])for(const stage of ['nightmail','picnic','bandstand']){
      const w=pack?new PackBattle(seats,stage,581):new Battle({mode:'solo',cpuLevel:'rival',p1:'pip',p2:'noodle',stage,fetch:false},undefined,seededRandom(581));
      placeLassoReturn(w,1,right);
      const f=w.dogs[1];let cast;
      for(let i=0;i<55 && !f.ledge;i++){
        const canHook=!!w.lassoAnchor(f);
        if(pack)w.frame([idleInput,w.cpuSeat(1)]);else w.step(1/60,idleInput);
        if(!cast && f.attack?.moveId==='noodleLasso'){
          assert(canHook && f.attack.anchor);cast=i;
        }
      }
      assert(cast>0 && cast<=16);assert(f.ledge);assert.equal(f.stocks,3);
    }
  });
  test('guided and full-speed returns use the same cast and show an early miss',()=>{
    for(const guided of [true,false])for(const early of [true,false]){
      const w=new PackBattle([{dog:'noodle'},{dog:'pip'}],stage,581,1),drill=new LassoReturn(w,guided,right);
      const f=w.dogs[0],x=right?-1:1;
      if(guided){drill.step(w,idleInput);assert.equal(drill.frames,0);}
      let result;
      for(let i=0;i<100 && !result;i++){
        const reachable=!!w.lassoAnchor(f);
        if(guided && reachable && !f.usedUp){
          const t=w.time;drill.step(w,{...idleInput,x});assert.equal(w.time,t);
        }
        const cast=early?i===0:reachable && !f.usedUp;
        result=drill.step(w,{...idleInput,x,y:cast?-1:0,special:cast});
      }
      assert.equal(result,early?'miss':'clear');
    }
  });
}
test('unreachable rope and exhausted regrabs do not defer the fallback rise',()=>{
  for(const state of [{y:500},{ledgeCatches:50}]){
    const w=new PackBattle(seats,stage,581),f=w.dogs[1];placeLassoReturn(w,1,true);
    Object.assign(f,state);if('y' in state)f.y=w.terrain[0].y+168;
    const input=w.cpuSeat(1);assert(input.special && input.y<0);
    w.frame([idleInput,input]);assert(!f.attack?.anchor);
  }
});
test('delayed remote drift and cast converge on the same ledge and stock',()=>{
  const direct=new PackBattle(seats,stage,581),net=new PackRollback(seats,stage,581,0,()=>{});
  for(const w of [direct,net.world,net.known])placeLassoReturn(w,1,true);
  const inputs=[],sample=f=>[f.x,f.y,f.vx,f.vy,f.ledge?.index,f.ledge?.left,f.stocks,f.usedUp];
  for(let frame=0;frame<31;frame++){
    const input=direct.cpuSeat(1),wire=DogOnline.pack(input,true);
    inputs.push(wire);direct.frame([idleInput,DogOnline.unpack(wire)]);
    if(frame>=4)net.receive(1,frame-4,inputs[frame-4]);
    assert(net.tick(idleInput));
  }
  for(let i=27;i<31;i++)net.receive(1,i,inputs[i]);net.confirm();
  assert(direct.dogs[1].ledge);assert.equal(net.confirmed,31);
  for(const w of [net.world,net.known])assert.deepEqual(sample(w.dogs[1]),sample(direct.dogs[1]));
});
