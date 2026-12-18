'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window=globalThis;
for(const module of ['engine','roster','online','pack-battle'])require('../docs/'+module+'.js');
const {PackBattle,PackRollback,roster,wharfTerrain}=DogPack, idle=DogFight.idleInput;
const cast=['pip','fern','brisket','clover'].map(dog=>({dog}));
function runReturn(fighter,phase,ground,offset,jumps){
  const seats=[{dog:fighter},...cast.slice(1)],w=new PackBattle(seats,'wharf',39,1);
  w.time=phase;w.terrain=w.layout.terrain=wharfTerrain(phase);
  const f=w.dogs[0],p=w.terrain[ground],actions=new Set();
  Object.assign(f,{x:(p.x1+p.x2)/2+offset,y:p.y+16,vx:Math.sign(offset)*75,vy:170,ground:-1,jumps});
  for(let n=0;n<180 && f.ground<0 && !f.ledge && !f.absent;n++){
    const input=w.cpuSeat(0);
    w.frame([input,idle,idle,idle]);
    if(input.tapped?.jump)actions.add('jump');
    if(f.attack)actions.add(f.attack.moveId);
  }
  return {f,actions};
}
test('all six dogs can meet either passing boat from below on both legs of its crossing',()=>{
  for(const kind of Object.keys(roster))for(const phase of [1.8,5.4])for(const ground of [2,3]){
    const {f,actions}=runReturn(kind,phase,ground,0,1);
    assert([2,3].includes(f.ground),kind+' at '+phase+' on '+ground);
    assert.equal(f.stocks,1);if(ground===3)assert(actions.has('jump'));
  }
});
test('each dog uses its own legal Up Special over the channel after spending its jump',()=>{
  for(const kind of Object.keys(roster)){
    const {f,actions}=runReturn(kind,1.8,3,0,0);
    assert.equal(f.ground,3,kind);assert(actions.has(f.kit.specials.up),kind);
    assert(!actions.has('jump'));
  }
});
test('Noodle aims an unanchored lasso hop toward a scow sailing away on either tide',()=>{
  for(const [phase,dx] of [[2.7,120],[6.3,-120]]){
    const {f,actions}=runReturn('noodle',phase,3,dx,0);
    assert.equal(f.ground,3);assert(actions.has('noodleLasso'));
  }
});
test('a passing deck saves a falling Pip without consuming a special or a jump',()=>{
  const {f,actions}=runReturn('pip',1.8,2,-120,0);
  assert.equal(f.ground,3);assert.deepEqual([...actions],[]);
});
test('a nearby pier, a stunned dog and an unreachable hull stay with the normal recovery logic',()=>{
  const w=new PackBattle(cast,'wharf',39,3,1);w.placeWharfReturn(0,0);
  w.bot=w.brains[0];
  const [f,r]=w.dogs;f.stun=.1;assert.equal(w.wharfRecovery(f,r),null);
  f.stun=0;f.x=w.terrain[0].x2+40;assert.equal(w.wharfRecovery(f,r),null);
  f.x=840;f.y=650;assert.equal(w.wharfRecovery(f,r),null);
  f.y=549;f.usedUp=true;assert.equal(w.wharfRecovery(f,r),null);
});
test('the three-stock opening can be recovered, missed, or edgeguarded with real controls',()=>{
  for(const role of ['catch','miss','guard','watch']){
    const w=new PackBattle(cast,'wharf',39,3,1),slot=['guard','watch'].includes(role)?2:0;
    w.placeWharfReturn(slot,slot?0:1);
    const f=w.dogs[slot],hits=[];let landing=null;
    w.emit=(name,e)=>{if(name==='hit' && e.f===f && e.owner?.index===0 && !landing)hits.push(e.moveId);};
    for(let n=0;n<100;n++){
      const player=role==='catch'?{...idle,jump:n<18}:role==='guard'?
        {...idle,x:n<6?1:0,y:n===0?1:0,jump:n===0,attack:n===6,quickAttack:true}:idle;
      w.frame([player,...w.dogs.slice(1).map(d=>w.cpuSeat(d.index))]);
      if(!landing && f.ground>=0)landing={deck:f.ground,stocks:f.stocks};
    }
    if(role==='catch')assert.deepEqual(landing,{deck:3,stocks:3});
    if(role==='miss')assert.equal(f.stocks,2);
    if(role==='guard')assert(hits.includes('pipSpin'));
    if(role==='watch')assert.deepEqual(landing,{deck:3,stocks:3});
    assert.equal(w.end,null);assert.equal(w.teamPartner,1);
  }
});
test('four clients replay late recovery inputs on the same moving decks',()=>{
  const base=new PackBattle(cast,'wharf',39,3,1),mail=[];
  const peers=cast.map((_,mine)=>new PackRollback(cast,'wharf',39,mine,(n,v)=>{
    cast.forEach((_,i)=>{if(i!==mine)mail.push({at:n+2+(mine+i)%4,i,mine,n,v});});
  },0,true,1));
  for(const w of [base,...peers.flatMap(p=>[p.world,p.known])])w.placeWharfReturn(2,0);
  let landed=false;
  for(let n=0;n<105;n++){
    for(const m of mail.filter(m=>m.at===n))assert(peers[m.i].receive(m.mine,m.n,m.v));
    const row=cast.map((_,i)=>i?base.cpuSeat(i):idle);
    base.frame(row.map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
    if(base.dogs[2].ground===3)landed=true;
    peers.forEach((p,i)=>assert(p.tick(row[i])));
  }
  for(const m of mail.filter(m=>m.at>=105))assert(peers[m.i].receive(m.mine,m.n,m.v));
  assert(landed);
  for(const p of peers){p.confirm();assert.equal(p.confirmed,105);assert.deepEqual(p.known.dogs,base.dogs);}
});

test('New CPU footing decisions avoid five unassisted falls and keep pre-change checkpoints reproducible',()=>{
  for(const [stage,level,names,tick,seat] of [
    ['picnic','rival',['clover','brisket'],547,0],
    ['nightmail','rival',['clover','brisket'],547,0],
    ['wharf','arcade',['noodle','clover'],4211,0],
    ['wharf','arcade',['clover','brisket'],396,1],
    ['wharf','arcade',['otis','fern'],2351,0],
  ]){
    const run=legacy=>{
      const w=new PackBattle(names.map(dog=>({dog,cpuLevel:level,source:'cpu'})),stage,144534,3);
      if(legacy)for(const b of [w.bot,...w.brains])delete b.checkFooting;
      for(let i=0;i<=tick+20 && w.end===null;i++)w.frame([w.cpuSeat(0),w.cpuSeat(1)]);
      return w.stockLosses.filter(k=>k.by===null && k.seat===seat).length;
    };
    const detail=names[seat]+' on '+stage;
    assert.equal(run(true),1,'original fall by '+detail);
    assert.equal(run(false),0,'new fall by '+detail);
  }
});
