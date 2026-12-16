const test=require('node:test'), assert=require('node:assert/strict');
global.window={};
for(const file of ['engine','dispatch-script','dispatch-run']) require('../docs/'+file+'.js');
const [yard,night]=window.DispatchScript.chapters;
const step=run=>run.step(1/60,window.DogFight.idleInput);
function until(run, ready){
  for(let i=0;i<130 && !ready();i++)step(run);
  assert(ready());
}
test('legacy completion unlocks Clover without merging stamps or checkpoints across chapters',()=>{
  const saves=new Map([[yard.saveKey,JSON.stringify({version:1,started:true,room:2,complete:true,stamps:7})]]);
  const storage={getItem:k=>saves.get(k)};
  assert.equal(yard.readSave(storage).complete,true);
  assert.equal(night.readSave(storage).started,false);
  const fresh=night.readSave(storage);
  const progress=night.record(fresh,{room:0,checkpoint:1,atCheckpoint:{stocks:2,damage:37.5}});
  saves.set(night.saveKey,JSON.stringify(progress));
  assert.deepEqual(night.readSave(storage),progress);
  assert.equal(yard.readSave(storage).room,4);
  assert.equal(yard.readSave(storage).stamps,25);
});
test('five crew stocks across two waves, checkpoint restore, and one roof postmark',()=>{
  const run=new window.DispatchRun({chapter:2});
  assert.equal(run.dogs[0].kind,'clover');assert.equal(run.dogs[0].stocks,3);
  assert.equal(run.foes.length,2);
  run.dogs[0].damage=43.5;
  run.knockouts(run.foes.map(e=>e.f));
  until(run,()=>run.wave===1);
  assert.equal(run.checkpoint,1);assert.equal(run.rivalStocks,3);
  const saved=new window.DispatchRun({chapter:2,checkpoint:1,atCheckpoint:run.atCheckpoint});
  assert.equal(saved.dogs[0].damage,43.5);assert.equal(saved.wave,1);
  saved.knockouts(saved.foes.map(e=>e.f));assert.equal(saved.rivalStocks,1);
  saved.knockouts([saved.foes[0].f]);until(saved,()=>saved.finished==='exit');
  assert.equal(saved.stamps,1);
});
test('East Signal Box uses Noodle’s real kit, rival CPU, invulnerable stock returns and three ring-outs',()=>{
  const run=new window.DispatchRun({chapter:2,room:1});
  const foe=run.dogs[1];
  assert.equal(foe.kind,'noodle');assert.equal(foe.stats.name,'Noodle');assert(run.cpuControlled(foe));
  assert.equal(foe.stocks,3);assert.equal(run.foes[0].hp,null);
  const start=foe.x;
  for(let i=0;i<45;i++)step(run);
  assert.notEqual(foe.x,start);
  for(let i=2;i>=0;i--){run.knockouts([foe]);assert.equal(foe.stocks,i);if(i)assert(foe.stockLift);assert.match(run.objective,[/Pull/,/bridge/,/clocks/][i]);}
  until(run,()=>run.finished==='exit');
  assert.equal(run.stamps,2);
  assert.equal(new window.DispatchRun({room:yard.lastRoom,cupFighter:'noodle'}).layout.id,'depot');
});

window.matchMedia=()=>({matches:false});
window.DogFightView={FightView:class{}};
require('../docs/dispatch-view.js');
for(const side of [-1,1])test('Clover sails back from the '+(side<0?'left':'right')+' rail with the bound controls',()=>{
  const run=new window.DispatchRun({chapter:2}),f=run.dogs[0],deck=run.terrain[0];
  const helpers={keyFor:(i,id)=>({special:'R',up:'T',left:'F',right:'H'})[id],padFor:()=> 'RB',device:()=>0};
  const prompt=()=>window.DispatchView.sailOrder(run,f.ground>=0 || f.ledge ||
    f.x>=deck.x1 && f.x<=deck.x2 && f.y<=deck.y+5?null:f.usedUp?4:6,helpers);
  assert.equal(prompt(),undefined);
  Object.assign(f,{x:side<0?deck.x1-148:deck.x2+148,y:deck.y+17,ground:-1,face:-side,jumps:0});
  assert.equal(prompt(),'Disc Sail · Hold T + R');
  helpers.device=()=>1;assert.equal(prompt(),'Disc Sail · Hold Up + RB');
  helpers.device=()=>2;assert.equal(prompt(),'Disc Sail · Hold Up + Special');
  helpers.device=()=>0;
  for(let i=0;i<53;i++){
    run.step(1/60,{...window.DogFight.idleInput,special:i<25,x:-side,y:i===0?-1:0});
    if(i===4)assert.equal(prompt(),side<0?'Hold R and steer right (H)':'Hold R and steer left (F)');
    if(i===24)assert.equal(prompt(),'Release R to land');
    if(i>=26)assert.equal(prompt(),undefined);
  }
  assert.equal(f.ground,0);assert.equal(f.stocks,3);
});
