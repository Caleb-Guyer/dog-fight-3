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

test('fully charged setup hits survive a jab in either seat, with both hits dealing their usual damage', () => {
  for (const [dog,side,offset] of examples) for (const slot of [0,1]) for (const dir of [-1,1]) {
    for (const scenario of ['clash','early','shield','partial','previous']) {
      const world = new Battle({p1:slot?'brisket':dog, p2:slot?dog:'brisket', mode:'local', stage:'nightmail',
        fetch:false, chargedOpeners:scenario!=='previous'});
      place(world,slot,dir);
      const id = world.dogs[slot].kit.smashes[side], spec = smashes[id];
      const hits = [], blocks = [], clashes = [];
      world.emit = (name,e) => {
        if (name==='attackClash') clashes.push(e.winner);
        if (name==='hit') hits.push([e.moveId,Math.round(e.damage*10)/10]);
        if (name==='block') blocks.push(e.moveId);
      };
      const charge = scenario==='partial'?59:60;
      for (let n=0;n<charge+66;n++) {
        const pair = inputs(n,side,charge,offset-(scenario==='early'?1:0),scenario==='shield');
        world.step(1/60,...(slot?pair.reverse():pair));
      }
      const expected = scenario==='clash'?[slot]:['partial','previous'].includes(scenario)?[null]:[];
      assert.deepEqual(clashes,expected,[dog,slot,dir,scenario].join(' '));
      assert.deepEqual(hits,scenario==='clash'?[[id,spec.dmg*14/10],[id,spec.second.dmg*14/10]]:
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
    const pair = inputs(n,'up',60,0);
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
