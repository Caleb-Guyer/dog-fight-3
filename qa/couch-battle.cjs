'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['engine','roster','fighter-lessons','online','pack-battle','pack-couch'])require('../docs/'+file+'.js');
const {CouchTable,PackBattle,roster,stages}=DogPack;
const dogs=['pip','brisket','noodle','clover','fern','otis'];
test('the same six dogs load in regular stock matches, fighter school and multiplayer',()=>{
  assert.deepEqual(Object.keys(DogFight.fighters),dogs);
  assert.deepEqual(Object.keys(roster),dogs);
  for(const kind of dogs){
    const b=new DogFight.Battle({mode:'solo',p1:kind,p2:'otis',stage:'nightmail',stocks:3},undefined,DogFight.seededRandom(3));
    for(let i=0;i<900;i++)b.step(1/60,{...DogFight.idleInput,attack:i%24===0},b.cpu(1/60));
    assert.equal(b.dogs[0].kind,kind);
    assert(Number.isFinite(b.dogs[1].x));
  }
  for(const dog of ['fern','otis'])for(const aim of ['up','side','neutral','down','down-air']){
    const demo=new FighterSchool.Demonstration(dog,aim,0);
    while(!demo.ended)demo.step();
    assert.equal(demo.trial.done,true,dog+' '+aim);
  }
});
test('four pads join separate seats, can switch dogs and release seats to keyboard or CPU',()=>{
  const table=new CouchTable(['Birch','Ash','Rowan','Elm']);
  const pads=Array.from({length:4},(_,index)=>({index,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))}));
  let launches=0;
  const poll=()=>table.poll(pads,()=>{},()=>launches++);
  const press=(i,button)=>{pads[i].buttons[button].pressed=true;poll();pads[i].buttons[button].pressed=false;poll();};
  for(let i=0;i<4;i++)press(i,9);
  assert.equal(launches,0);
  assert.deepEqual(table.lineup().map(s=>s.source),['pad0','pad1','pad2','pad3']);
  const original=table.seats[1].dog;press(1,15);assert.notEqual(table.seats[1].dog,original);
  press(1,0);assert(table.seats[1].ready);press(1,15);assert(table.seats[1].ready);
  press(0,9);assert.equal(launches,1);
  assert.equal(table.canStart(pads.slice(1)),false);
  table.setSource(1,'pad0');assert.equal(table.seats[0].source,'pad1');
  table.setSource(0,'keys0');table.setSource(1,'keys1');table.setSource(2,'cpu');table.setSource(3,'cpu');
  assert(table.canStart([]));assert.deepEqual(table.lineup().map(s=>s.name),['Birch','Ash','CPU 3','CPU 4']);
  table.setSource(0,'off');table.setSource(1,'off');assert(!table.canStart([]));
});
test('a couch CPU keeps fighting after the first player is out, on every large map',()=>{
  const table=new CouchTable();table.setSource(1,'cpu');table.setSource(2,'cpu');table.setSource(3,'cpu');
  const seats=table.lineup();
  for(const stage of Object.keys(stages)){
    const w=new PackBattle(seats,stage,92,1);
    assert.deepEqual(w.dogs.map(f=>f.stocks),[1,1,1,1]);
    w.knockouts([w.dogs[0]]);assert.equal(w.end,null);
    for(let n=0;n<18000 && w.end===null;n++)w.frame(seats.map((s,i)=>i?w.cpuSeat(i):DogFight.idleInput));
    assert(w.end>=1&&w.end<4,'winner '+w.end+' on '+stage);
    assert.equal(w.dogs.filter(f=>f.stocks).length,1);
    assert.equal(new PackBattle(seats,stage,92,3).dogs[3].stocks,3);
  }
});

test('Noodle earns the knot bonus only at full extension under the new rules',()=>{
  function tug(gap,tugKnot){
    const events=[];
    const w=new DogFight.Battle({p1:'noodle',p2:'brisket',mode:'local',stage:'nightmail',lesson:0,minutes:0,tugKnot},
      evt=>events.push(evt));
    for(const [i,f] of w.dogs.entries())Object.assign(f,{x:480+gap*i,y:w.terrain[0].y,ground:0,invuln:0,stockGuard:0,face:i?-1:1});
    for(let n=0;n<35;n++)w.step(1/60,{...DogFight.idleInput,special:n===0},DogFight.idleInput);
    return [w.dogs[1].damage,events.includes('sweetSpot')];
  }
  assert.deepEqual(tug(90,true),[8,false]);assert.deepEqual(tug(162,true),[10,true]);
  assert.deepEqual(tug(194,true),[10,true]);assert.deepEqual(tug(162,false),[8,false]);assert.deepEqual(tug(220,true),[0,false]);
});
test('Fern and Otis have distinct forward airs in the duel engine and on every couch stage',()=>{
  for(const [dog,id] of [['fern','fernSlipstream'],['otis','otisBroadside']]){
    const move=DogFight.moves[id];
    assert.equal(DogFight.kits[dog].air.forward,id);
    for(const stage of Object.keys(stages)){
      const w=new PackBattle([{dog},{dog:'pip'}],stage,25),f=w.dogs[0];
      Object.assign(f,{ground:-1,y:220,face:1});
      for(let n=0;n<2;n++)w.frame([{...DogFight.idleInput,x:1,attack:n===0,quickAttack:true},DogFight.idleInput]);
      assert.equal(f.attack.moveId,id);assert.equal(f.attack.dmg,move.dmg);
    }
  }
});

test('stage select consumes joined pad edges without changing a fighter or adding an unjoined pad',()=>{
  const t=new CouchTable(),pads=[0,1].map(index=>({index,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))}));
  t.setSource(1,'pad1');const before=t.lineup(),actions=[];
  const poll=()=>t.poll(pads,()=>assert.fail('unexpected roster edit'),()=>assert.fail('unexpected stage skip'),a=>actions.push(a));
  pads[0].buttons[0].pressed=true;pads[1].buttons[13].pressed=true;poll();poll();
  pads[1].buttons[13].pressed=false;pads[1].axes[0]=1;poll();poll();
  pads[1].axes[0]=0;pads[1].buttons[1].pressed=true;poll();
  pads[1].buttons[1].pressed=false;pads[1].buttons[0].pressed=true;poll();poll();
  assert.deepEqual(actions,['ArrowDown','ArrowRight','back','choose']);assert.deepEqual(t.lineup(),before);
  t.poll(pads,()=>assert.fail('held confirmation escaped into fighter select'),()=>assert.fail());
});
