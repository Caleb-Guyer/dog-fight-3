'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const f of ['engine','roster','online','pack-battle','fight-records','match-review'])require('../docs/'+f+'.js');
const {Book,validGroup}=FightRecords,{groupResult}=DogPack;
function memory(){
  const data=new Map();
  return {key:i=>[...data.keys()][i],get length(){return data.size;},setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)};
}
test('multi-seat results survive reload without retaining personal information, and map names agree on every arena',()=>{
  const disk=memory(),book=new Book(disk);
  for(const id of DogPack.stageIdsForPlayers(2)){
    const n=DogPack.stages[id]?4:2;
    const seats=['fern','otis','pip','clover'].slice(0,n).map((dog,i)=>({dog,name:'Confidential',slot:i}));
    const w=new DogPack.PackBattle(seats,id,8,1,n===4?2:0);
    assert.equal(groupResult(w,seats,'online',1),null);
    w.knockouts(w.dogs.filter((_,i)=>i%2));
    const e=groupResult(w,seats,'online',1);
    assert.equal(FightRecords.stageTitle(e.stage),DogPack.stageCatalog[id].name);
    assert(validGroup(e));assert(!JSON.stringify(e).includes('Confidential'));
    const ticket=book.add(e),after=new Book(disk).get(ticket);
    assert.deepEqual(after,e);
    const card=MatchReview.groupCard(after,{online:'Online'},()=> '0:00');
    assert.match(card,n===4?/Red team wins/:/Fern wins/);assert.match(card,/You/);
    assert.equal((card.match(/<tr>/g)||[]).length,n+1);
    assert(!validGroup({...e,stage:'unknown'}));
    assert(!validGroup({...e,players:[e.players[0],e.players[0]]}));
  }
});
test('draws, signed time scores and shuffled seats persist while blocked storage stays in memory',()=>{
  const seats=['fern','otis','pip'].map((dog,i)=>({dog,slot:i+1}));
  const w=new DogPack.PackBattle(seats,'garden',300,'time');
  w.timePoints=[0,-2,0];w.end=-1;w.endReason='time';
  const entry=groupResult(w,seats,'local',1);assert(validGroup(entry));
  const book=new Book(null),ticket=book.add(entry);
  assert(book.transient.has(ticket));assert.equal(book.list()[0].entry.players[1].score,-2);
  assert.match(MatchReview.groupCard(entry,{local:'Local'},()=> '3:00'),/Draw/);
});
