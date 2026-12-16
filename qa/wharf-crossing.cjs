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

test('a pair on each boat or pier can cross without fighting over one takeoff spot',()=>{
  for(const opening of ['boats','piers'])for(const seed of [1,3,7,10]){
    const cast=['pip','fern','brisket','clover'].map(dog=>({dog,source:'cpu',cpuLevel:'arcade'}));
    const w=new DogPack.PackBattle(cast,'wharf',seed,3,1);
    for(const [i,f] of w.dogs.entries()){
      const ground=(opening==='piers'?0:2)+(i>>1),deck=w.terrain[ground];
      const start=opening==='piers'?(i<2?deck.x2-48:deck.x1+48):(deck.x1+deck.x2)/2;
      Object.assign(f,{ground,x:start+(i%2?27:-27),y:deck.y,face:i<2?1:-1});
    }
    const first=w.dogs.map(f=>f.ground);
    let active=false;
    for(let n=0;n<720&&!active;n++){
      w.frame(cast.map((_,i)=>w.cpuSeat(i)));
      active=w.dogs.some(f=>f.damage>0 && f.stocks===3);
    }
    assert(active,[opening,seed,first].join('/'));
    assert(w.dogs.every(f=>f.stocks===3),'missed the boat');
  }
});
test('Fern and Otis can contest the grate instead of watching one another hop over the gap',()=>{
  for(const seed of [6,8,13,15,18]){
    const w=new DogPack.PackBattle([{dog:'fern'},{dog:'otis'}],'foundry',seed);
    let previous,quiet=0,peak=0;
    for(let n=0;n<18000&&w.end===null;n++){
      const second=w.cpuSeat(1);
      w.frame([w.cpuSeat(0),second]);
      const value=w.dogs.reduce((sum,f)=>sum+f.damage+f.stocks*1000,0);
      quiet=previous===value?quiet+1:0;previous=value;peak=Math.max(peak,quiet);
    }
    assert.notEqual(w.end,null);assert(peak<720,seed+' no contact for '+peak);
  }
});
test('the CPU respects both passes of a visible disc, the team, and the recorded reaction rules',()=>{
  for(const level of ['rookie','arcade','rival']){
    const cast=['clover','fern','otis','brisket'].map(dog=>({dog,source:'cpu',cpuLevel:level}));
    const w=new DogPack.PackBattle(cast,'viaduct',39,3,2);
    const [,target,partner]=w.dogs;w.cpuLevel=level;
    const d={type:'return',owner:0,vx:580,vy:0,hit:[],age:.15};
    w.projectiles.push(d);
    for(const back of [false,true]){
      const dir=back?-1:1;
      Object.assign(d,{x:target.x-dir*83,y:target.y-39,vx:dir*580,back,age:.15});
      w.bot=w.brains[1];
      assert.equal(!!w.cpuDiscResponse(target)?.shield,level==='rival');
      d.age=.28;
      assert.equal(!!w.cpuDiscResponse(target)?.shield,level!=='rookie');
      const mark=2*target.index+Number(back);d.hit[mark]=true;
      assert.equal(w.cpuDiscResponse(target),null);d.hit[mark]=false;
      const current=w.bot;w.bot={};assert.equal(w.cpuDiscResponse(target),null);w.bot=current;
      d.x=partner.x-dir*83;d.y=partner.y-39;assert.equal(w.cpuDiscResponse(partner),null);
    }
  }
});
