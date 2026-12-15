'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-grab','pack-ledge'])require('../docs/'+name+'.js');
test('a wharf rider gets to contest a guarded pier instead of trading places for whole boat cycles',()=>{
  for(const order of [['noodle','fern'],['fern','noodle']]){
    const seats=order.map(dog=>({dog,name:dog,source:'cpu',cpuLevel:'arcade'}));
    const world=new DogPack.PackBattle(seats,'wharf',1214324,3);
    let since=0,last,max=0;
    for(let i=0;i<60*360 && world.end===null;i++){
      world.frame([world.cpuSeat(0),world.cpuSeat(1)]);
      const score=world.dogs.map(f=>f.damage+1000*f.stocks).join(',');
      since=score===last?since+1:0;last=score;max=Math.max(max,since);
    }
    assert.notEqual(world.end,null);assert(max<60*12,order+' went quiet for '+max+' frames');
  }
});
