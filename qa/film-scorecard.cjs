'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const part of ['engine','roster','match-review'])require('../docs/'+part+'.js');
const {Battle,FinishTape,seededRandom,idleInput}=DogFight;
const {MatchFilm,verifyFilm}=MatchReview;
function fixture({stage='nightmail',form='original',both=false,grabs=false,cpu=false}={}){
  const w=new Battle({mode:cpu?'solo':'local',stage,form,p1:'pip',p2:grabs?'pip':'otis',fetch:false,stockCount:both?2:1},undefined,seededRandom(4));
  const t=new FinishTape(true);
  if(both)for(const f of w.dogs)Object.assign(f,{ground:-1,y:w.terrain[0].y+900});
  if(grabs)for(const [i,f] of w.dogs.entries())Object.assign(f,{x:560+i*53,face:i?-1:1,y:w.terrain[0].y,ground:0});
  const cues=[];
  w.emit=(name,e)=>{if(name.includes('grab')||name.startsWith('throw'))cues.push(name);};
  for(let i=0;i<1800 && w.end===null;i++){
    const a={...idleInput,x:i>=520?-1:0},b={...idleInput};
    if(grabs){
      if(i===0)a.grab=b.grab=true;
      if(i>=23&&i<32)a.x=1;
      if(i===55)a.grab=true;
      if(i>=68&&i<100)a.y=-1;
    }
    t.record(w,a,b);w.step(1/60,a,b);
  }
  t.captureKnockouts(w);
  return {entry:structuredClone({stage:w.stage,form:w.form,card:w.matchCard,winner:w.end}),film:new MatchFilm(structuredClone(t.fullMatch())),cues};
}
for(const opts of [{},{both:true},{grabs:true},{cpu:true},{stage:'canal',form:'counterweights'}]){
  test('continuous playback, KO timestamps and checkpoints agree '+JSON.stringify(opts),async()=>{
    const {entry,film,cues}=fixture(opts);
    assert.notEqual(entry.winner,null);
    if(opts.both)assert.equal(film.data.falls[0].slots.length,2);
    if(opts.grabs)assert.deepEqual(cues,['grabClash','grabCatch','throwRelease']);
    assert.equal(await verifyFilm(film,entry),film);
    assert.deepEqual(film.playback(film.length).battle.matchCard,entry.card);
  });
}
test('preserve the scorecard when an early input changed despite a matching final checkpoint',async()=>{
  const {film,entry}=fixture(),saved=structuredClone(entry);
  film.data.parts[0].runs[0][1]={...idleInput,x:-1};
  assert.deepEqual(film.playback(film.length).battle.matchCard,entry.card);
  await assert.rejects(verifyFilm(film,entry),/differs from its scorecard/);
  assert.deepEqual(entry,saved);
});
test('an edited timestamp, damage, opponent, arena, KO or hit count cannot pass as the original recording',async()=>{
  for(const tweak of [
    ({film})=>film.data.falls[0].at--,
    ({entry:e})=>e.card.losses[0].frame++,
    ({entry:e})=>e.card.players[1].damage++,
    ({entry:e})=>e.card.players[1].kind='fern',
    ({entry:e})=>e.form='flat',
    ({entry:e})=>e.card.losses[0].slot=1,
    ({entry:e})=>e.card.players[0].hits++
  ]){
    const sample=fixture();tweak(sample);
    await assert.rejects(verifyFilm(sample.film,sample.entry),/differs from its scorecard/);
  }
});
