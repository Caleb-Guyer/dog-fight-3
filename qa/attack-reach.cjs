const test=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../docs/engine.js');
require('../docs/practice-feedback.js');
require('../docs/fight-school.js');
require('../docs/match-review.js');
const {Battle,idleInput,kits,seededRandom}=window.DogFight;
const coach=window.PracticeFeedback;
const tick=1/60;
function firstFight(){
  const world=new Battle({mode:'solo',schoolFinal:true,cpuLevel:'rookie',stage:'picnic',p1:'pip',p2:'brisket',fetch:false},undefined,seededRandom(42));
  const corner=new window.FightSchool.Corner(),tape=new window.DogFight.FinishTape(true);
  function step(input={},enabled=true){
    const keys={...idleInput,quickAttack:true,...input};
    tape.record(world,keys,idleInput);world.step(tick,keys);
    coach.firstReach.step(world,corner,tape.count,enabled);corner.read(world);
  }
  return {world,corner,tape,step};
}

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
test('the rope touches each rival at full extension on either side, misses beyond it and preserves original replay contacts',()=>{
  const {moves,smashes}=window.DogFight;
  for(const [id,move] of [['noodleKnotPoke',moves.noodleKnotPoke],['noodleLeadSnap',smashes.noodleLeadSnap]]){
    for(const kind of Object.keys(kits))for(const face of [-1,1])for(const version of [true,false]){
      for(const range of ['inside','knot','limit','clear']){
        const world=new Battle({mode:'local',stage:'nightmail',p1:'noodle',p2:kind,fetch:false},undefined,seededRandom(42));
        if(!version){
          const archive=new Battle({mode:'local',stage:'nightmail',p1:'noodle',p2:kind,fetch:false,ropeTips:false},undefined,seededRandom(42));
          world.copyFightFrom(archive);
        }
        const [f,r]=world.dogs,limit=move.box[0]+move.box[2]+r.stats.width;
        const distance={inside:move.box[0],knot:move.sweetSpot.box[0],limit,clear:limit+.1}[range];
        for(const [i,dog] of world.dogs.entries())Object.assign(dog,{x:560+i*distance*face,y:world.terrain[0].y,ground:0,face:i?-face:face});
        for(let n=0;n<40;n++)world.step(tick,{...idleInput,quickAttack:true,aimStick:n===0,tiltMode:id==='noodleKnotPoke',smashX:n===0?face:0},idleInput);
        const sweet=range==='knot' || range==='limit' && version;
        assert.equal(r.damage,range==='clear'?0:move.dmg+(sweet?move.sweetSpot.bonus:0),[id,kind,face,version,range].join('/'));
      }
    }
  }
});

test('Noodle move films and playable trials score the part of the rope that really connected',()=>{
  require('../docs/fighter-lessons.js');
  for(const [side,base,tip] of [['knot-poke',5,7],['lead-snap',11,16]])for(const close of [true,false]){
    const demo=new window.FighterSchool.Demonstration('noodle',side,0,null,false,close);
    while(!demo.ended)demo.step();
    assert(demo.trial.done);
    assert.equal(demo.battle.dogs[1].damage,close?base:tip);
    assert.equal(demo.trial.info.success,(close?'Middle of the rope':'Knot')+' hit for '+(close?base:tip)+'%.');
    const changed=new window.FighterSchool.Demonstration('noodle',side,0,null,false,close);
    const [f,r]=changed.battle.dogs;
    r.x=f.x+(close?(side==='knot-poke'?146:196):70);
    while(!changed.ended)changed.step();
    assert(changed.trial.missed);
    assert.match(changed.trial.info.miss,close?/Try it closer/:/Leave more space/);
  }
});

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
test('Rookie spacing practice recreates the CPU, positions, clock and seed before a real whiff; both retries leave the live stock intact',()=>{
  const {world,corner,tape,step}=firstFight();
  for(let n=0;n<44;n++)step({attack:n===24});
  const miss=structuredClone(corner.spacing), reach=coach.firstReach;
  assert.equal(miss.move,'Quick Paw');assert(miss.gap>100 && miss.start>0 && miss.start<24);
  assert(reach.available(world,corner,tape));
  const original=tape.playback(miss.start).battle;
  const live=world.saveTrainingMoment(),liveClock=world.clockFrames;
  function retry(){
    const w=reach.opening(tape,miss);
    assert.equal(w.cpuLevel,'rookie');assert.equal(w.random.state,original.random.state);
    assert.deepEqual(w.saveTrainingMoment(),original.saveTrainingMoment());
    for(let i=0;i<120 && !w.matchCard.players.some(p=>p.hits);i++){
      const gap=w.dogs[1].x-w.dogs[0].x;
      w.step(tick,{...idleInput,x:Math.abs(gap)>91?Math.sign(gap):0,attack:Math.abs(gap)<=91 && i%3===0,quickAttack:true});
    }
    assert.deepEqual(w.matchCard.players.map(p=>p.hits),[1,0]);
    return w.saveTrainingMoment();
  }
  const result=retry();assert.deepEqual(retry(),result);
  assert.deepEqual(world.saveTrainingMoment(),live);assert.equal(world.clockFrames,liveClock);
  for(let n=0;n<330;n++)step();
  assert(miss.start<tape.count-tape.length);
  assert.deepEqual(retry(),result,'the full film reproduces an approach that left the four-second replay window');
});
test('first-stock coaching respects the current side and range, protection, the first connection and ringside preferences',()=>{
  const {world,corner,tape,step}=firstFight(),reach=coach.firstReach;
  for(let n=0;n<35;n++)step({attack:n===8});
  const [p,rival]=world.dogs;
  rival.x=p.x+140;assert.equal(reach.cue(world,corner),'close/right');
  assert.match(reach.line('close/right',corner.spacing,action=>({attack:'B',right:'D'})[action])[1],/D.*tap B/);
  rival.x=p.x+60;assert.equal(reach.cue(world,corner),'jab/right');
  rival.x=p.x-60;assert.equal(reach.cue(world,corner),'turn/left');
  rival.shield=true;corner.read(world);assert(!reach.available(world,corner,tape));
  rival.shield=false;p.face=-1;corner.read(world);
  for(let n=0;n<25;n++)step({attack:n===0});
  assert(world.matchCard.players[0].hits);assert(!corner.spacing);
  const other=firstFight();
  for(let n=0;n<35;n++)other.step({attack:n===8},false);
  assert(!other.corner.spacing);
});
