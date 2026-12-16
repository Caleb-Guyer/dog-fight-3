'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
global.window=globalThis;
for(const id of ['engine','roster','online','pack-battle','pack-grab','pack-ledge'])require('../docs/'+id+'.js');
const {PackBattle,stages,roster}=DogPack,{idleInput:idle}=DogFight;
function place(w,f,ground,x,face){
  const p=w.terrain[ground];
  Object.assign(f,{ground,x:x??(p.x1+p.x2)/2,y:p.y,face});
}
for(const stage of Object.keys(stages))test(stage+' mirrored two- and four-seat crossings',()=>{
  const misses=[];
  for(const count of [2,4])for(const dir of [1,-1])for(const kind of Object.keys(roster)){
    const side=dir===1?0:1,seat=side*(count-1),target=seat?0:1;
    const seats=Array.from({length:count},(_,i)=>({dog:i===seat?kind:'brisket',source:i===seat?'cpu':'pad'}));
    const w=new PackBattle(seats,stage,83),f=w.dogs[seat],rival=w.dogs[target];
    const mid=stage==='viaduct'?805:825;
    if(stage==='viaduct'){
      place(w,f,0,mid-460*dir,dir);place(w,rival,0,mid+260*dir,-dir);
    }else if(stage==='foundry'){
      const home=w.terrain[side];
      place(w,f,side,(side?home.x1:home.x2)-dir*140,dir);place(w,rival,4,null,-dir);
    }else if(stage==='signal'){
      place(w,f,0,mid-dir*400,dir);place(w,rival,3,null,-dir);
    }else if(stage==='garden'){
      place(w,f,2*side,null,dir);place(w,rival,2*(1-side),null,-dir);
    }else{
      place(w,f,side,null,dir);place(w,rival,1-side,null,-dir);
    }
    // Keep two real extra bodies on the far side of the route, behind the target.
    let offset=0;
    for(const extra of w.dogs)if(extra!==f && extra!==rival){
      const end=stage==='foundry'?1-side:rival.ground,p=w.terrain[end];
      place(w,extra,end,(side?p.x1:p.x2)-dir*(32+offset),-dir);offset+=62;
    }
    const visited=new Set();
    for(let tick=0;tick<740 && !rival.damage && f.stocks===3;tick++){
      w.frame(w.dogs.map(g=>g===f?w.cpuSeat(seat):idle));
      visited.add(f.ground);
    }
    if(!rival.damage || f.stocks!==3 || stage==='wharf' && !(visited.has(2)||visited.has(3)) ||
        stage==='signal' && !visited.has(1+side))
      misses.push([kind,count,dir,[...visited],f.stocks,Math.round(f.x),rival.damage]);
  }
  assert.deepEqual(misses,[],JSON.stringify(misses));
});
test('Foundry cage has an exit toward either roof with two or four fighters',()=>{
  for(const count of [2,4])for(const side of [0,1])for(const kind of Object.keys(roster)){
    const seat=side*(count-1),dir=side?1:-1;
    const w=new PackBattle(Array.from({length:count},(_,i)=>({dog:i===seat?kind:'brisket'})),'foundry',43);
    const f=w.dogs[seat],deck=w.terrain[side];place(w,f,4,null,dir);
    let distance=155;
    for(const g of w.dogs)if(g!==f){
      place(w,g,side,(side?deck.x1:deck.x2)+dir*distance,-dir);distance+=95;
    }
    for(let tick=0;tick<260 && f.ground!==side && f.stocks===3;tick++)
      w.frame(w.dogs.map(g=>g===f?w.cpuSeat(seat):idle));
    assert.equal(f.stocks,3);assert.equal(f.ground,side,[count,dir,kind]);
  }
});
const lineup=['pip','clover','fern','otis'].map((dog,i)=>({dog,name:'Seat '+i,source:i?'cpu':'keys0',cpuLevel:'rival'}));
test('a nearby teammate cannot become a target on either lip, including after an early elimination',()=>{
  for(const partner of [1,2,3])for(const dir of [1,-1]){
    const w=new PackBattle(lineup,'viaduct',73,3,partner),a=w.dogs[0],b=w.dogs[partner];
    const edge=dir>0?w.terrain[0].x1:w.terrain[0].x2;
    place(w,a,0,edge+15*dir,dir);place(w,b,0,edge+66*dir,dir);
    const [first,second]=w.opponents(b);place(w,first,0,edge+365*dir,-dir);place(w,second,0,edge+495*dir,-dir);
    w.cpuSeat(partner);assert.equal(w.brains[partner].opponent,first.index);
    a.stocks=1;b.stocks=1;w.knockouts([a]);assert(!w.donor(a));assert.equal(w.end,null);
    first.stocks=1;w.knockouts([first]);w.cpuSeat(partner);
    assert.equal(w.brains[partner].opponent,second.index);
    assert.deepEqual(w.opponents(b),[second]);assert.equal(w.teamStockLead(b),-2);
    assert.equal(w.opponents(a).length,0);
  }
});
test('three Rivals can pursue the same leader and abandon the target after a KO',()=>{
  for(const stage of Object.keys(stages)){
    const w=new PackBattle(lineup,stage,11,3,0,1);
    w.clockFrames=450;
    const [player,...cpus]=w.dogs;
    for(const f of cpus)f.stocks=1;
    // All three have a clear shot at the leader. Put the closest pair outside immediate jab range.
    if(stage==='viaduct')for(const [i,f] of w.dogs.entries())place(w,f,0,[805,410,1000,1250][i],1);
    for(const f of cpus){
      w.cpuSeat(f.index);
      const pick=w.brains[f.index].opponent;
      assert(w.opponents(f).some(r=>r.index===pick));
      if(stage==='viaduct')assert.equal(pick,0);
    }
    player.stocks=1;w.knockouts([player]);
    for(const f of cpus){
      w.cpuSeat(f.index);const pick=w.brains[f.index].opponent;
      assert(pick!==player.index && w.opponents(f).some(r=>r.index===pick));
    }
  }
});
test('duplicate nicknames and seat-like names stay distinct in the lead call',()=>{
  require('../docs/pack-review.js');
  const seats=[{slot:1,name:'Scout'},{slot:3,name:'scout'},{slot:0,name:'P2'},{slot:2,name:''}];
  const labels=seats.map((s,i)=>DogPack.seatTag(seats,i));
  assert.deepEqual(labels,['P2 · Scout','P4 · scout','P1 · P2','P3']);
  const lead=DogPack.pointCall({seats},{leaders:2,scores:[0,1,0,0],high:1});
  assert.equal(lead,'P4 · scout leads · 1 to 0');
  seats[1].name='River';
  assert.equal(DogPack.seatTag(seats,0),'Scout');
});
