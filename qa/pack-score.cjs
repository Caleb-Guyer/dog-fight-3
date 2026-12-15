'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const id of ['engine','roster','online','pack-battle','score','stage-music','pack-score','practice-links'])require('../docs/'+id+'.js');
test('each arena has a different playable arrangement in both mixes',()=>{
  const {scores,playStep}=YardScore,ids=DogPack.stageIdsForPlayers(2);
  const sequences=new Set();
  for(const id of ids){
    const s=scores[id];
    assert.ok(s?.loop,id);
    for(const bar of s.bars)assert.equal(bar.notes.length,s.meter,id);
    for(const mix of [false,true]){
      const notes=[];
      for(let i=0;i<s.form.length*s.meter;i++)playStep(s,i,mix,(kind,pitch,length,level)=>{
        assert(kind && Number.isFinite(pitch) && length>0 && level>0,id);notes.push([kind,pitch,length]);
      });
      assert.ok(notes.length>100);sequences.add(JSON.stringify(notes));
    }
  }
  assert.equal(sequences.size,20);
  for(const id of Object.keys(DogPack.roster))assert.equal(scores['win-'+id].loop,false,id);
});
test('last-stock music takes eliminated seats and the points clock into account',()=>{
  const f={dogs:[1,0,1,2].map(stocks=>({stocks}))};
  assert.equal(PackScore.lastStock(f),false);
  f.dogs[3].stocks=0;assert.equal(PackScore.lastStock(f),true);
  f.timePoints=[1,1,3,3];f.clockFrames=601;assert.equal(PackScore.lastStock(f),false);
  f.clockFrames=600;assert.equal(PackScore.lastStock(f),true);
  f.clockFrames=660;f.suddenDeath={frames:20};assert.equal(PackScore.lastStock(f),true);
});
test('training shortcuts maintain the requested stage, fighters and response',()=>{
  for(const kind of Object.keys(DogPack.roster)){
    assert.equal(PracticeLinks('#training/sweet-spots/'+kind).match.p1,kind);
    assert.equal(PracticeLinks('#training/turn/'+kind).match.form,'flat');
    assert.equal(PracticeLinks('#training/interrupted-return/'+kind).drill[2],'interrupted');
  }
  assert.equal(PracticeLinks('#training/turn/bad'),null);
  assert.equal(PracticeLinks('#training/last-dodge').left,true);
  assert.equal(PracticeLinks('#training/landing-buffer').frames,true);
  assert.deepEqual(PracticeLinks('#training/last-stock').drill,['launch',false,'lastStock',1,false]);
});
