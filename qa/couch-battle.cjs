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
test('a couch CPU keeps fighting after the first player is out, on either large map',()=>{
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
