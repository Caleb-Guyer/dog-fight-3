'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
require('../docs/engine.js');
require('../docs/roster.js');
const { Battle, idleInput, kits } = window.DogFight;
const dt = 1/60;
const input = value => ({...idleInput,...value});
function rep(kind='pip', dir=1, chase=false) {
  const events=[];
  const world=new Battle({stage:'laundry',p1:kind,p2:'clover',mode:'training',fetch:true}, (name,e)=>{
    events.push({name,id:e.moveId,slot:e.f?.index,dir:e.dir,ground:e.f?.ground,outcome:e.outcome,
      jumps:e.f?.jumps,safe:e.f?.invuln,usedDodge:e.f?.usedDodge,face:e.f?.face});
  });
  world.setDummyDamage(45);
  world.resetLaunchPractice('juggle',dir,true,chase);
  return {world,events,f:world.dogs[0],guard:world.dogs[1],d:world.launchPractice,
    step(a={},b={}) {world.step(dt,input(a),input(b));}};
}
test('all six fighters can mix up their landing against the actual grounded and airborne follow-ups, mirrored',()=>{
  for (const kind of Object.keys(kits)) for (const dir of [-1,1]) {
    for (const [chase,plan,wanted] of [[false,'wait','juggled'],[false,'out','clean'],[true,'out','juggled'],[true,'cross','clean']]) {
      const {world,events,d,step,f}=rep(kind,dir,chase);
      for(let i=0;i<90;i++) step();
      assert.equal(d.phase,'waiting');
      let count=0;
      for(let n=0;n<240&&d.phase!=='done';n++){
        if(d.cue) count++;
        const x=count && plan!=='wait' ? (plan==='cross' && count>10 ? -dir : dir) : 0;
        step({attack:n===0,x});
      }
      assert.equal(d.outcome,wanted,[kind,dir,chase,plan].join('/'));
      const hits=events.filter(e=>e.name==='hit').map(e=>e.id);
      assert.deepEqual(hits,wanted==='clean'?['brisketPress']:['brisketPress',chase&&kind!=='brisket'&&kind!=='otis'?'brisketCrown':'brisketCrownLift']);
      assert.equal(events.filter(e=>e.name==='juggleResult').length,1);
      assert.equal(events.filter(e=>e.name==='tumbleWiggle').length,plan==='wait'?0:1);
      if(wanted==='clean') {assert.ok(f.ground>=0 && !f.floorAction && !d.spent);assert.equal(f.damage,91);}
      world.resetTraining();
      assert.equal(world.stage,'laundry');
      assert.deepEqual(world.dogs.map(f=>f.kind),[kind,'clover']);
      assert.equal(world.dogs[1].damage,45);
    }
  }
});

function falling(slot=0) {
  const kind='pip', e=[];
  const w=new Battle({stage:'picnic',mode:'local',p1:kind,p2:kind,fetch:false},(name,v)=>e.push([name,v.dir]));
  const f=w.dogs[slot],r=w.dogs[1-slot];
  Object.assign(f,{ground:-1,x:580,y:140,face:1,vy:15,vx:80,jumps:0,usedDodge:true,usedUp:true});
  Object.assign(r,{x:960});
  w.startTumble(f,false);
  return {w,f,e,step(a={}){w.step(dt,...(slot?[idleInput,input(a)]:[input(a),idleInput]));}};
}
const breeds = Object.keys(kits);

function match(p1, p2, mode = 'local', stage = 'bandstand') {
  const events = [];
  const world = new Battle({ p1, p2, mode, stage, fetch: false }, (name, event) => {
    events.push({ name, follow:event.follow, fromShield: event.fromShield, move: event.moveId, outcome: event.outcome });
  }, () => 0.4);
  const step = (first = {}, second = {}) => world.step(dt, { ...idleInput, ...first }, { ...idleInput, ...second });
  return { world, events, step };
}
test('the drill grades real blocks, clean and late replies, early departures and holding ground for the entire roster', () => {
  for (const p1 of breeds) for (const p2 of breeds) for (const finish of ['counter','guardedReply','held','intercept','early','tagged','parried','landed']) {
    const { world, step, events } = match(p1, p2, 'training', 'laundry');
    world.setDummyDamage(35);
    world.resetPlatformPractice('shield-drop');
    const drill = world.platformPractice, [dog, rival] = world.dogs;
    const baseline = rival.damage;
    for (let i = 0; i < 15; i++) step();
    assert.equal(drill.phase, 'ready');
    let block = -1, dropped = false;
    for (let i = 0; i < 110 && drill.phase !== 'done'; i++) {
      if (drill.phase === 'blocked' && block < 0) block = i;
      const send = finish === 'early' ? i === 2 : finish === 'intercept' ? i === 13 : block >= 0 &&
        ((finish === 'counter' || finish === 'landed') ? i === block : finish === 'guardedReply' && i === block + 40);
      const locked = dog.shieldStun > 1e-8 || dog.impactLag > 1e-8;
      const x = finish === 'early' && i >= 2 ? -1 : send ? 1 : 0;
      const shield = finish === 'parried' ? i < (p2==='otis'?28:24) : finish !== 'tagged' || i === 0;
      step({ shield, x, y: send ? 1 : 0,
        attack: send && finish !== 'landed' && finish !== 'early' });
      if (locked && !dropped && finish === 'counter') assert.equal(dog.ground, drill.platform);
      dropped ||= dog.ground < 0;
    }
    assert.equal(drill.outcome, finish, [p1, p2, finish].join(' '));
    assert.equal(events.filter(e => e.name === 'platformResult').length, 1);
    if (finish === 'counter' || finish === 'guardedReply') {
      const cues=events.filter(e=>e.name==='platformBlock');
      assert.deepEqual(cues.map(c=>c.follow),p2==='fern'?[true,false]:[false]);
      assert.equal(events.filter(e=>e.name==='block' && e.move===kits[p2].air.up).length,cues.length);
      assert(events.some(e => e.name === (finish === 'counter' ? 'hit' : 'block') && e.move === kits[p1].air.down));
      assert.equal(rival.damage > baseline, finish === 'counter');
    }
    world.resetTraining();
    assert.equal(world.stage,'laundry');
    assert.equal(rival.damage,35);
    assert.equal(dog.ground,0);
  }
});

