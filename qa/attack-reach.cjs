const test=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../docs/engine.js');
require('../docs/practice-feedback.js');
const {Battle,idleInput,kits,seededRandom}=window.DogFight;
const coach=window.PracticeFeedback;
const tick=1/60;

function setup(kind='pip'){
  const world=new Battle({mode:'training',stage:'nightmail',p1:kind,p2:'brisket',fetch:false},undefined,seededRandom(42));
  coach.setReachOpening(world);
  return world;
}
function swing(world,options={}){
  let miss;
  for(let i=0;i<60;i++){
    world.step(tick,{...idleInput,attack:i===0,quickAttack:true,...options});
    miss=coach.finishedMiss(world)||miss;
  }
  return miss;
}
test('a real miss shows the closest active contact boxes and a successful second attempt keeps playing',()=>{
  for(const kind of Object.keys(kits)){
    const world=setup(kind), [dog,rival]=world.dogs;
    const saved=world.saveTrainingMoment();
    coach.armReach(world,true);
    const miss=swing(world);
    assert(miss,kind);
    assert(miss.gap>0 && miss.frame>0 && miss.x2>miss.x1,kind);
    assert.equal(miss.x2-miss.x1,miss.gap);
    assert.equal(rival.damage,0);
    assert.match(miss.caption,/Step right/);
    world.restoreTrainingMoment(saved);
    world.dogs[0].x+=miss.gap+5;
    assert.equal(swing(world),undefined);
    assert(world.dogs[1].damage>0,kind);
  }
});
test('the side hint follows the defender and the observer leaves simulated fight and replay state unchanged',()=>{
  const watched=setup(),plain=setup();
  for(const world of [watched,plain]){
    for(const dog of world.dogs){dog.x=1200-dog.x;dog.face*=-1;}
  }
  coach.armReach(watched,true);
  const miss=swing(watched);
  assert.match(miss.caption,/Step left/);
  assert.equal(swing(plain),undefined);
  assert.deepEqual(watched.saveTrainingMoment(),plain.saveTrainingMoment());
  coach.armReach(watched,false);
  assert.equal(swing(watched),undefined);
});
test('blocking a normal or evading it within reach does not report a spacing miss',()=>{
  for(const defense of ['shield','invuln']){
    const world=setup(),[dog,rival]=world.dogs;
    world.trainingPartner=true;
    dog.x=rival.x-56;
    if(defense==='invuln')rival.invuln=1;
    coach.armReach(world,true);
    for(let i=0;i<50;i++){
      world.step(tick,{...idleInput,attack:i===1,quickAttack:true},{...idleInput,shield:defense==='shield'});
      assert.equal(coach.finishedMiss(world),null);
    }
    assert.equal(rival.damage,0);
    if(defense==='shield')assert(rival.shield && rival.shieldHP<1);
  }
});
