'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['controls','engine','roster','online','pack-battle','pack-couch','pack-input','player-profiles'])require('../docs/'+file+'.js');
test('seats keep independent pad layouts and stick options through source swaps and a mixed keyboard lineup',()=>{
  const layout=FightControls.load(),preferences=DogPack.packPreferences({},[]);
  const fern=PlayerProfiles.capture(layout,0,[false,true,true,true],'Fern');
  const otis=PlayerProfiles.capture(layout,1,[true,false,true],'Otis');
  [fern.pad.attack,fern.pad.jump]=[fern.pad.jump,fern.pad.attack];
  const choices=DogPack.couchLayouts(layout,preferences,[fern,otis],['ps','switch']);
  assert.deepEqual(choices.map(c=>c.key),['p1','p2','saved/Fern','saved/Otis']);
  assert.equal(choices[1].style,'switch');
  const table=new DogPack.CouchTable();
  for(let i=0;i<4;i++){table.setSource(i,'pad'+i);table.seats[i].padLayout=i;}
  table.setSource(3,'pad0');
  assert.deepEqual(table.lineup().map(DogPack.seatBindings),[0,1,2,3]);
  assert.equal(table.seats[0].source,'pad3');
  assert.equal(layout.pad[2].attack,layout.pad[0].jump);
  assert.deepEqual(preferences[2],{quickAttack:false,flickJump:true,tiltStick:true,tapDash:true});
  assert.equal(preferences[3].tapDash,false);
  table.setSource(3,'keys1');
  assert.deepEqual(table.lineup().map(DogPack.seatBindings),[0,1,2,1]);
  table.setSource(3,'pad0');
  assert.equal(DogPack.seatBindings(table.lineup()[3]),3);
});
