'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['engine','roster','online','pack-battle'])require('../docs/'+file+'.js');
const {Battle,idleInput,seededRandom}=DogFight;
const {PackBattle,PackRollback}=DogPack;
function duel({dog,answer,position='center',direction=1,old=false,gap=51,height=0}){
  const w=new Battle({mode:'solo',stage:'nightmail',form:'flat',p1:dog==='fern'?'brisket':'pip',p2:dog,
    cpuLevel:'rival',jabOpening:position,fetch:false,stockCount:3},undefined,seededRandom(17));
  const [player,cpu]=w.dogs,floor=w.terrain[0],hits=[],moves=[],rolls=[];
  assert.equal(cpu.stocks,3);assert.equal(player.stocks,3);
  if(old)delete w.bot.jabReads;
  if(direction<0)for(const f of w.dogs){f.x=floor.x1+floor.x2-f.x;f.face*=-1;}
  player.x=cpu.x+gap*direction;
  if(height){player.y-=height;player.ground=-1;}
  w.emit=(name,e)=>{
    if(['hit','block','grabCatch'].includes(name))hits.push([name,e.moveId,e.shielded]);
    if(name==='shieldRoll')rolls.push(e.f.index);
  };
  let shieldAt,previous;
  for(let n=0;n<(answer==='shield'?65:44);n++){
    if(player.shield && shieldAt===undefined)shieldAt=n;
    const tug=hits.some(e=>e[0]==='hit' && e[1]==='otisCollarTug');
    const shield=answer==='guard' || tug && (answer==='roll' || answer==='shield');
    const x=answer==='roll' && n>=shieldAt+4?direction:0;
    w.step(1/60,{...idleInput,shield,x,jump:answer==='jump' && tug && player.stun<.05},idleInput);
    if(cpu.attack && cpu.attack!==previous)moves.push(cpu.attack.moveId);
    previous=cpu.attack;
  }
  return {hits,moves,rolls};
}
test('Rival CPUs find their own opener from the default spawns in a stock fight',()=>{
  for(const [dog,seed,chain] of [['fern',3,['fernToeFlick','fernStrideKick']],['otis',12,['otisPawPat','otisCollarTug','otisYardGate']]]){
    const hits=[];
    const w=new Battle({mode:'solo',stage:'nightmail',form:'flat',p1:'pip',p2:dog,cpuLevel:'rival',fetch:false},
      (name,event)=>{if(name==='hit')hits.push(event.moveId);},seededRandom(seed));
    const combo=()=>hits.some((_,i)=>chain.every((move,j)=>hits[i+j]===move));
    for(let i=0;i<1200 && !combo();i++)w.step(1/60,idleInput,idleInput);
    assert(combo(),dog+' hit sequence: '+hits.join(', '));
  }
});
test('Fern keeps grounded pressure in center and uses Slipstream at a ledge or under an airborne rival',()=>{
  for(const direction of [1,-1]){
    for(const [position,height,follow] of [['edge',0,'fernSlipstream'],['center',0,'fernStrideKick'],['center',24,'fernSlipstream']]){
      const {hits}=duel({dog:'fern',answer:'idle',position,height,direction});
      assert.deepEqual(hits.slice(0,2).map(e=>e.slice(0,2)),[['hit','fernToeFlick'],['hit',follow]]);
    }
    const block=duel({dog:'fern',answer:'guard',direction,position:'edge'});
    assert.deepEqual(block.hits[0].slice(0,2),['block','fernToeFlick']);
    assert(!block.moves.includes('fernSlipstream') && !block.moves.includes('fernStrideKick'));
    const whiff=duel({dog:'fern',answer:'idle',gap:180,direction});
    assert(!whiff.moves.includes('fernSlipstream') && !whiff.moves.includes('fernStrideKick'));
    assert.equal(duel({dog:'fern',position:'edge',answer:'idle',old:true,direction}).hits[1][1],'fernStrideKick');
  }
});
test('Otis sees the held shield after Collar Tug, commits to the grab and can be baited into missing',()=>{
  for(const direction of [-1,1])for(const answer of ['guard','idle','shield','roll','jump']){
    const {hits,moves,rolls}=duel({dog:'otis',answer,direction});
    if(answer==='guard'){
      assert.deepEqual(hits[0].slice(0,2),['block','otisPawPat']);assert(!moves.includes('otisCollarTug'));continue;
    }
    assert.deepEqual(hits.slice(0,2).map(e=>e[1]),['otisPawPat','otisCollarTug']);
    if(answer==='idle')assert.equal(hits[2][1],'otisYardGate');
    if(answer==='shield'){
      assert.deepEqual(hits[2],['grabCatch','brisketBearHug',true]);
      assert(Object.values(DogFight.kits.otis.throws).includes(hits[3][1]));
    }
    if(answer==='roll'){assert(moves.includes('brisketBearHug'));assert(rolls.includes(0));assert.equal(hits.length,2);}
    if(answer==='jump'){assert(moves.includes('otisYardGate'));assert.equal(hits.length,2);}
  }
});
test('Otis keeps the tug target when a flanker is closer, and his confirmed inputs replay through rollback',()=>{
  const seats=['otis','pip','fern','clover'].map((dog,i)=>({dog,source:i===0?'cpu':'keys',cpuLevel:'rival'}));
  for(const partner of [0,2])for(const dir of [-1,1]){
    const world=new PackBattle(seats,'viaduct',7,3,partner),net=new PackRollback(seats,'viaduct',7,1,()=>{},0,true,partner);
    for(const w of [world,net.world,net.known]){
      const deck=w.terrain[0],center=(deck.x1+deck.x2)/2;
      w.dogs.forEach((f,i)=>Object.assign(f,{x:center+[0,51,-46,350][i]*dir,y:deck.y,ground:0,face:i===1?-dir:dir,invuln:0}));
    }
    const events=[],confirmed=[],packets=[];
    const watch=list=>(n,e)=>{if(['hit','block','grabCatch'].includes(n))list.push([n,e.moveId,e.f.index]);};
    world.emit=watch(events);net.known.emit=watch(confirmed);
    function deliver(frame){for(const i of [0,2,3])assert(net.receive(i,frame,packets[frame][i]));}
    for(let n=0;n<65;n++){
      const cpu=n===0?{...idleInput,quickAttack:true,attack:true}:world.cpuSeat(0);
      const row=[cpu,{...idleInput,shield:events.length>0},idleInput,idleInput];
      packets.push(row.map(input=>DogOnline.pack(input,true)));
      world.frame(packets[n].map(DogOnline.unpack));
      if(n>=4)deliver(n-4);
      assert(net.tick(row[1]));
    }
    for(let n=61;n<65;n++)deliver(n);
    net.confirm();assert.deepEqual(confirmed,events);
    if(partner)assert(events.some(e=>e[0]==='grabCatch') && !events.some(e=>e[2]===2));
    else assert.deepEqual(events.slice(2,4),[['block','otisYardGate',1],['hit','otisYardGate',2]]);
    const sample=w=>w.dogs.map(f=>[f.x,f.y,f.damage,f.stocks,f.vx,f.vy,f.attack?.moveId]);
    assert.deepEqual(sample(net.known),sample(world));assert.deepEqual(sample(net.world),sample(world));
  }
});
