'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const f of ['engine','roster','online','pack-battle','pack-room'])require('../docs/'+f+'.js');
const {PackBattle,PackRollback,PackRoom,roster,stages,cleanName}=DogPack;
const seats=['fern','otis','noodle','clover'].map((dog,id)=>({dog,id,name:'Dog '+id,ready:false}));
const empty=DogFight.idleInput;
test('every seat can move independently and simultaneous last stocks resolve on both maps',()=>{
  for(const stage of Object.keys(stages)){
    const w=new PackBattle(seats,stage,37),x=w.dogs.map(f=>f.x);
    for(let t=0;t<20;t++)w.frame(seats.map((s,i)=>({...empty,x:i%2?1:-1})));
    w.dogs.forEach((f,i)=>assert.ok((f.x-x[i])*(i%2?1:-1)>5));
    w.dogs[0].stocks=w.dogs[2].stocks=1;w.knockouts([w.dogs[0],w.dogs[2]]);
    assert.deepEqual(w.opponents(w.dogs[1]).map(f=>f.index),[3]);
    w.frame(seats.map(()=>empty));w.dogs[1].stocks=w.dogs[3].stocks=1;w.knockouts([w.dogs[1],w.dogs[3]]);
    assert.equal(w.end,-1);
  }
});
test('Fern and Otis have eight distinct specials and different recovery paths',()=>{
  const ids=new Set(),returns=[];
  for(const [i,s] of seats.slice(0,2).entries()){
    for(const side of ['neutral','forward','down','up']){
      const w=new PackBattle(seats,'foundry',7),f=w.dogs[i];f.ground=-1;
      w.special(f,{airSide:side,face:1});ids.add(f.attack.moveId);assert(f.attack.active>0);
      if(side==='up')returns.push([f.vx,f.vy]);
    }
  }
  assert.equal(ids.size,8);assert(returns[0][0]>returns[1][0]);assert(returns[1][1]<returns[0][1]);
  assert.equal(cleanName('  <Fern>  '),'Fern');assert.equal(Object.keys(roster).length,6);
});
test('four independent rollback clients converge on the uninterrupted simulation after late and uneven inputs',()=>{
  const baseline=new PackBattle(seats,'viaduct',39),mail=[];
  const clients=seats.map((_,seat)=>new PackRollback(seats,'viaduct',39,seat,(frame,v)=>{
    for(let i=0;i<4;i++)if(i!==seat)mail.push({at:frame+1+(seat+i)%5,i,seat,frame,v});
  }));
  for(let n=0;n<380;n++){
    for(const m of mail.filter(m=>m.at===n))assert(clients[m.i].receive(m.seat,m.frame,m.v));
    const inputs=seats.map((_,i)=>({...empty,x:(n+i*40)%140<70?1:-1,jump:n%71===i,attack:n%17===i,special:n%43===i,y:n%100<30?-1:0}));
    for(let i=0;i<4;i++)assert(clients[i].tick(inputs[i]));
    baseline.frame(inputs.map(x=>DogOnline.unpack(DogOnline.pack(x,true))));
  }
  for(const m of mail.filter(m=>m.at>=380))assert(clients[m.i].receive(m.seat,m.frame,m.v));
  for(const c of clients){c.confirm();assert.equal(c.confirmed,380);
    for(const w of [c.known,c.world])assert.deepEqual(w.dogs,baseline.dogs);}
});
test('a connection cannot trigger a fight, ready cancels, all ready starts, or host gets ten seconds',t=>{
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const starts=[],events={start:(...v)=>starts.push(v),status(){},lobby(){}};
  const r=new PackRoom(events,seats[0]);r.host=true;r.phase='lobby';r.seats=structuredClone(seats);
  r.message(3,['ready',true]);t.mock.timers.tick(12000);assert.equal(starts.length,0);
  r.ready();t.mock.timers.tick(9999);assert.equal(starts.length,0);r.ready();t.mock.timers.tick(10001);assert.equal(starts.length,0);
  r.ready();r.message(1,['pick',seats[1]]);t.mock.timers.tick(10000);assert.equal(starts.length,0);
  r.ready();t.mock.timers.tick(10000);assert.equal(starts.length,1);
  r.back();for(const i of [2,0,1,3])r.message(i,['ready',true]);assert.equal(starts.length,2);
  r.back();r.seats=r.seats.slice(0,1);r.ready();t.mock.timers.tick(11000);assert.equal(starts.length,2);
});
