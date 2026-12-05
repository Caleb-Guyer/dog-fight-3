'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['engine','roster','fighter-lessons'])require('../docs/'+file+'.js');
const {Battle,idleInput,kits}=DogFight;
function exercise(dog,side,quickAttack=true){
  const spec=FighterSchool.study(dog,side);
  const hits=[];
  const world=new Battle({mode:'local',stage:spec.stage,p1:dog,p2:spec.rival,fetch:false,lesson:spec.index},
    (name,e)=>{lesson.contact(name,e);if(name==='hit')hits.push(e.moveId);},DogFight.seededRandom(11));
  const lesson=FighterSchool.makeTrial(spec.index,world);
  function tick(input={}){
    const a={...idleInput,...input,quickAttack};
    if(lesson.canStep(a)){world.step(1/60,a,lesson.partner(a));lesson.afterStep(world);}
  }
  function tap(input){tick(input);tick();}
  function wait(){for(let n=0;n<130;n++)tick();}
  return {world,lesson,hits,tick,tap,wait};
}
test('all four jab previews demonstrate a real finish with the displayed damage',()=>{
  for(const [dog,side,ids,damage] of [
    ['fern','jab-chain',['fernToeFlick','fernStrideKick'],10],['fern','jab-follow',['fernToeFlick','fernSlipstream'],9],
    ['otis','jab-chain',['otisPawPat','otisCollarTug','otisYardGate'],17],
    ['otis','jab-follow',['otisPawPat','otisCollarTug',kits.otis.throws.forward],19]]){
    const hits=[],demo=new FighterSchool.Demonstration(dog,side,0,(name,e)=>{if(name==='hit')hits.push(e.moveId);});
    while(!demo.ended)demo.step();
    assert(demo.trial.done && !demo.trial.missed);
    assert.deepEqual(hits,ids);assert.equal(demo.battle.dogs[1].damage,damage);
    assert(demo.trial.info.success.endsWith(damage+'%.'));
  }
});
test('guided branches wait at the live hit, shield and grab on either attack setting',()=>{
  for(const quick of [false,true]){
    for(const branch of [false,true]){
      const {world,lesson,tap,wait}=exercise('fern',branch?'jab-follow':'jab-chain',quick);
      wait();assert.equal(lesson.ticks,0);
      tap({attack:true});wait();
      const frozen=world.time;wait();assert.equal(world.time,frozen);assert.equal(lesson.hits,1);
      tap(branch?{attack:true,jump:true,x:1}:{attack:true});wait();assert(lesson.done);
    }
    for(const [side,aim] of Object.entries({forward:{x:1},back:{x:-1},up:{y:-1},down:{y:1}})){
      const {world,lesson,hits,tap,wait}=exercise('otis','jab-follow',quick);
      tap({attack:true});wait();tap({attack:true});wait();
      assert.equal(lesson.hits,2);assert.equal(world.dogs[1].shield,true);assert.equal(lesson.cue.action,'grab');
      tap({grab:true});wait();assert(lesson.caught);assert(world.dogs[1].grip);
      tap(aim);wait();assert(lesson.done,side);assert.equal(hits.at(-1),kits.otis.throws[side]);
    }
  }
});
test('a player can form the short-hop chord across several samples while the lesson waits',()=>{
  const {lesson,tap,tick,wait}=exercise('fern','jab-follow');
  tap({attack:true});wait();
  const frozen=lesson.ticks;
  tick({jump:true});tick({jump:true,attack:true});assert.equal(lesson.ticks,frozen);
  tick({jump:true,attack:true,x:1});wait();assert(lesson.done);
});
test('live timing punishes a late follow-up and awards a throw only after catching the shield',()=>{
  for(const dog of ['fern','otis']){
    const {lesson,tap,wait}=exercise(dog,'jab-follow');lesson.guided=false;
    tap({attack:true});wait();assert(lesson.missed && !lesson.done);
  }
  const {lesson,tick}=exercise('otis','jab-follow');lesson.guided=false;
  for(let frame=0;frame<100;frame++)tick({attack:[0,10,21].includes(frame)});
  assert(lesson.missed && !lesson.done);assert.match(lesson.info.miss,/blocked/);
  const run=exercise('otis','jab-follow');run.lesson.guided=false;
  for(let frame=0;frame<95;frame++)run.tick({attack:[0,10].includes(frame),grab:frame===20,x:frame===40?1:0});
  assert(run.lesson.missed && !run.lesson.done);assert.match(run.lesson.info.miss,/time to raise/);
});
