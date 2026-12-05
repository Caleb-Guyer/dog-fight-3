'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = globalThis;
for (const module of ['engine','roster','online','pack-battle']) require('../docs/'+module+'.js');
const {Battle, idleInput, smashes} = DogFight;
const {PackBattle, PackRollback} = DogPack;
const examples = [
  ['pip','up',0], ['noodle','up',3], ['clover','down',2], ['otis','up',6]
];

function place(world, slot, direction) {
  const f = world.dogs[slot], rival = world.dogs[1-slot], floor = world.terrain[0];
  const x = (floor.x1+floor.x2)/2;
  Object.assign(f, {x, y:floor.y, ground:0, face:direction, invuln:0});
  Object.assign(rival, {x:x+57*direction, y:floor.y, ground:0, face:-direction, damage:120, invuln:0});
}

function inputs(frame, side, charge, offset, guard = false) {
  return [{...idleInput, smash:frame<=charge, smashY:side==='up'?-1:1},
    {...idleInput, quickAttack:true, attack:!guard && frame===charge+offset, shield:guard && frame>=charge-3}];
}

test('charge builds clash priority in either seat while both hits keep their usual damage', () => {
  for (const [dog,side,offset] of examples) for (const slot of [0,1]) for (const dir of [-1,1]) {
    for (const scenario of ['clash','early','shield','nearFull','threeQuarters','light','oldNearFull','previous']) {
      const world = new Battle({p1:slot?'brisket':dog, p2:slot?dog:'brisket', mode:'local', stage:'nightmail',
        fetch:false, groundCombat:scenario!=='oldNearFull', chargedOpeners:scenario!=='previous'});
      place(world,slot,dir);
      const id = world.dogs[slot].kit.smashes[side], spec = smashes[id];
      const hits = [], blocks = [], clashes = [];
      world.emit = (name,e) => {
        if (name==='attackClash') clashes.push(e.winner);
        if (name==='hit') hits.push([e.moveId,Math.round(e.damage*10)/10]);
        if (name==='block') blocks.push(e.moveId);
      };
      const charge = {nearFull:59, oldNearFull:59, threeQuarters:45, light:15}[scenario] ?? 60;
      for (let n=0;n<charge+66;n++) {
        const pair = inputs(n,side,charge,offset-(scenario==='early'?1:0),scenario==='shield');
        world.step(1/60,...(slot?pair.reverse():pair));
      }
      const wins = ['clash','threeQuarters','nearFull'].includes(scenario);
      const expected = wins ? [slot] : ['light','oldNearFull','previous'].includes(scenario) ? [null] : [];
      assert.deepEqual(clashes,expected,[dog,slot,dir,scenario].join(' '));
      const chargedDamage = beat => Math.round(beat.dmg*(1+.4*charge/60)*10)/10;
      assert.deepEqual(hits,wins?[[id,chargedDamage(spec)],[id,chargedDamage(spec.second)]]:
        scenario==='early'?[['brisketCheck',7]]:[]);
      assert.deepEqual(blocks,scenario==='shield'?[id,id]:[]);
    }
  }
});

test('a late network jab rolls back to the same charged Scissor Kick as a couch duel', () => {
  const seats = [{dog:'pip'},{dog:'brisket'}], seed = 41;
  const local = new PackBattle(seats,'nightmail',seed);
  const net = new PackRollback(seats,'nightmail',seed,0,()=>{});
  for (const w of [local,net.known,net.world]) place(w,0,1);
  const clashes = [];
  net.known.emit = (name,e) => { if (name==='attackClash') clashes.push(e.winner); };
  const sample = w => w.dogs.map(f=>[f.x,f.y,f.vx,f.vy,f.damage,f.stocks,f.attack?.moveId,f.clashRecoil?.time]);
  const packets = [];
  for (let n=0;n<110;n++) {
    const pair = inputs(n,'up',45,0);
    local.frame(pair);
    packets.push(DogOnline.pack(pair[1],true));
    if (n>=5) assert(net.receive(1,n-5,packets[n-5]));
    assert(net.tick(pair[0]));
  }
  for (let n=105;n<110;n++) assert(net.receive(1,n,packets[n]));
  net.confirm();
  assert.deepEqual(clashes,[0]);
  assert.deepEqual(sample(net.known),sample(local));
  assert.deepEqual(sample(net.world),sample(local));
});

test('charging gives finishers extra reach at KO damage and preserves their low-damage openings', () => {
  function bolt(percent, charge, groundCombat, dog='pip') {
    const w = new Battle({mode:'local', stage:'nightmail', p1:dog, p2:'brisket', fetch:false, groundCombat});
    place(w,0,1);
    const [attacker, rival] = w.dogs;
    attacker.x=720; rival.x=782; rival.damage=percent;
    let hit;
    w.emit=(name,e)=>{ if(name==='hit' && e.f===rival) hit={speed:e.speed,damage:e.damage}; };
    for(let n=0;n<250 && rival.stocks===3;n++) w.step(1/60,{...idleInput,smash:n<charge},idleInput);
    assert(hit);
    return {...hit,ko:rival.stocks<3};
  }
  for(const charge of [1,31,61]) {
    const low=bolt(0,charge,true);
    assert.deepEqual(low,bolt(0,charge,false));
    assert.equal(low.ko,false);
  }
  assert.deepEqual(bolt(150,1,true),bolt(150,1,false));
  for(const [charge,ratio] of [[31,1.04],[61,1.08]]) {
    const current=bolt(150,charge,true),previous=bolt(150,charge,false);
    assert(Math.abs(current.speed/previous.speed-ratio)<1e-8);
    assert.equal(current.damage,previous.damage);
  }
  assert.equal(bolt(82,61,false,'noodle').ko,false);
  assert.equal(bolt(82,61,true,'noodle').ko,true);
});

test('Fern can jump out of Toe Flick and Otis can read a shield after Collar Tug with either attack setting', () => {
  for(const quickAttack of [true,false]) for(const dir of [-1,1]) for(const finish of ['kick','air','swing','shield','throw']) {
    const fern=['kick','air'].includes(finish),guard=finish!=='swing';
    const w=new Battle({p1:fern?'fern':'otis',p2:fern?'brisket':'pip',mode:'local',stage:'nightmail',fetch:false});
    place(w,0,dir);
    const [f,r]=w.dogs;
    r.x=f.x+51*dir; r.damage=0;
    const hits=[],blocks=[],catches=[];
    w.emit=(name,e)=>{
      if(name==='hit')hits.push(e.moveId);
      if(name==='block')blocks.push(e.moveId);
      if(name==='grabCatch')catches.push(e.shielded);
    };
    for(let n=0;n<85;n++) {
      const air=finish==='air' && n===8;
      const attack=n===0 || n===(fern?8:10) || (!fern && finish!=='throw' && n===21);
      const grab=finish==='throw' && n===23;
      const x=air || finish==='throw' && n>=38 && n<46 ? dir : 0;
      w.step(1/60,{...idleInput,x,jump:air,attack,grab,quickAttack},{...idleInput,shield:guard && !!hits.length});
      if(air)assert(f.jumpSquat || f.jumpBuffer);
      if(finish==='air' && n===14)assert(f.shortHopFlight);
    }
    const route={
      kick:['fernToeFlick','fernStrideKick'],air:['fernToeFlick','fernSlipstream'],
      swing:['otisPawPat','otisCollarTug','otisYardGate'],shield:['otisPawPat','otisCollarTug'],
      throw:['otisPawPat','otisCollarTug',f.kit.throws.forward]
    };
    assert.deepEqual(hits,route[finish],finish);
    assert.deepEqual(blocks,finish==='shield'?['otisYardGate']:[]);
    assert.deepEqual(catches,finish==='throw'?[true]:[]);
  }
});
