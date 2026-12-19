'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-grab','pack-ledge'])require('../docs/'+name+'.js');
const {PackBattle,PackRollback}=DogPack;
const {pack,unpack}=DogOnline;
const {idleInput,seededRandom}=DogFight;
const input=(n,i)=>({...idleInput,x:((n%170<95)!==(i%2===1))?1:-1,
  jump:(n+13*i)%149<5,attack:(n+3*i)%53===0,
  shield:(n+8*i)%111<7,special:(n+21*i)%97===9,smash:(n+29*i)%183===30});
function state(w){
  return [w.matchFrames,w.random.state,w.end,w.dogs.map(d=>[d.x,d.y,d.vx,d.vy,d.stocks,d.damage,d.ground,d.attack?.moveId,d.shieldHP]),
    w.projectiles.map(d=>[d.owner,d.type,d.x,d.y]),w.stockLosses.map(k=>[k.seat,k.by])];
}
function play(size,ms,rough){
  const seats=['pip','noodle','fern','otis'].slice(0,size).map(dog=>({dog}));
  const stage=size===2?'nightmail':'signal',random=seededRandom(1414);
  const frames=660,queue=[],last=new Map(),pads=seats.map(()=>[]),latency=ms*60/2000;
  let repeats=0,corrections=0,now=0,maxWindow=0;
  // Each channel is ordered and reliable. A lost segment delays later traffic
  // until a simulated retransmission, including the second leg between guests.
  function hop(a,b,time){
    const key=a+'-'+b;
    let frames=latency*(rough ? .65+random()*.7:1);
    if(rough && random()<.015){frames+=latency*2+2;repeats++;}
    const arrival=Math.max(last.get(key)||0,time+frames);
    last.set(key,arrival);return arrival;
  }
  const peers=seats.map((_,i)=>{
    const net=new PackRollback(seats,stage,122,i,(n,p)=>{
      pads[i][n]=p;
      const atHost=i?hop(i,0,now):now;
      for(let j=0;j<size;j++)if(i!==j){
        const arrival=Math.ceil(j?hop(0,j,atHost):atHost);
        (queue[arrival]??=[]).push(()=>assert(peers[j].receive(i,n,p)));
      }
    });
    net.slowRoom=ms*(size>2?2:1)>145;
    const copy=net.world.copyFightFrom;
    net.world.copyFightFrom=function(w){corrections++;return copy.call(this,w);};
    return net;
  });
  for(;now<frames*8 && peers.some(net=>net.confirmed<frames);now++){
    for(const deliver of queue[now]||[])deliver();
    peers.forEach((net,i)=>{
      if(rough && i===0 && now%113<3)return;
      net.confirm();
      if(net.head<frames)net.tick(input(net.head,i));
      maxWindow=Math.max(maxWindow,net.head-net.confirmed);
    });
  }
  assert(maxWindow<=(size>2 && peers[0].slowRoom?12:8));
  const truth=new PackBattle(seats,stage,122,3);
  for(let n=0;n<frames;n++)truth.frame(pads.map(row=>unpack(row[n])));
  for(const net of peers){
    assert.equal(net.head,frames);assert.equal(net.confirmed,frames);
    assert.deepEqual(state(net.known),state(truth));assert.deepEqual(state(net.world),state(truth));
    assert.equal(net.rows.size,0);assert.equal(net.predicted.size,0);
  }
  return {size,ms,rough,frames,elapsed:now,extraTicks:now-frames,maxWindow,repeats,corrections};
}
for(const size of [2,4])test(size+' rollback seats converge with jitter, retransmissions and a slow host',()=>{
  for(const ms of [30,80,150,250])for(const rough of [false,true]){
    const stats=play(size,ms,rough);
    console.log('network-sim '+JSON.stringify(stats));
    if(!rough && (ms<=80 || size>2 && ms===150))assert(stats.extraTicks<12);
    // 660 confirmed frames. With eight predicted frames these seeded profiles
    // needed 169 and 646 extra ticks, respectively.
    if(size===4 && rough && ms===80)assert(stats.extraTicks<=60);
    if(size===4 && rough && ms===150)assert(stats.extraTicks<=360);
  }
});

for(const count of [2,3,4])for(const slow of [false,true])test(count+' seats '+(slow?'with':'without')+' a slow route wait at GO and bound active prediction',()=>{
  const seats=['pip','brisket','fern','otis'].slice(0,count).map(dog=>({dog}));
  const stage=count===2?'nightmail':'signal';
  const sent=[],cap=count>2 && slow?12:8,net=new PackRollback(seats,stage,510,0,(n,v)=>sent.push(v),9);
  net.slowRoom=slow;
  const truth=new PackBattle(seats,stage,510,3);
  const allow=(n)=>{
    for(let i=1;i<count;i++)assert(net.receive(i,n,pack(input(n,i),true)));
  };
  for(let n=0;n<8;n++)assert(net.tick(input(n,0)));
  assert(net.waiting);assert(!net.tick(idleInput));
  allow(0);assert(net.tick(idleInput));assert.equal(net.head,9);
  for(let n=1;n<8;n++)allow(n);
  assert(!net.tick(idleInput));assert.equal(net.world.matchFrames,0);
  allow(8);
  for(let n=9;n<9+cap;n++)assert(net.tick(input(n,0)));
  assert.equal(net.world.matchFrames,cap);
  assert.equal(net.known.matchFrames,0);
  assert.equal(net.predicted.size,cap);
  for(let i=0;i<30;i++)assert(!net.tick(idleInput));
  assert.equal(sent.length,9+cap);
  for(let n=9;n<9+cap;n++){
    allow(n);
    truth.frame(seats.map((_,i)=>unpack(i?pack(input(n,i),true):sent[n])));
  }
  net.confirm();
  assert.equal(net.confirmed,net.head);assert.equal(net.predicted.size,0);assert.equal(net.rows.size,0);
  assert.deepEqual(state(net.world),state(truth));assert.deepEqual(state(net.known),state(truth));
});
