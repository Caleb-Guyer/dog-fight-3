'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','recovery-coach'])require('../docs/'+name+'.js');
const {idleInput,Battle,seededRandom}=DogFight,coach=RecoveryCoach;
const {PackRollback,PackBattle}=DogPack;
for(const kind of ['fern','otis'])test(kind+' saves both clinic falls with its own specials and input prompts',()=>{
  for(const right of [false,true]){
    const {clip}=coach.example(right,false,kind),search=coach.search(clip.tape);
    let result;do{result=search.next();}while(!result.done);
    const plan=result.value,player=coach.attempt(clip.tape,plan),miss=coach.attempt(clip.tape,plan);
    assert.equal(plan.technique,kind==='fern'?'switchback':'baleLift');
    while(!player.outcome){
      const tick=player.frame-plan.start,input=coach.controls(plan,tick);
      const cue=i=>coach.gate(plan,tick,i,k=>k,player.battle.dogs[0]);
      assert.equal(cue(input),'');
      if(tick===plan.sideAt)assert.match(cue({...input,y:-1}),/Wool Bale/);
      if(plan.sideAt!==undefined && tick===1)assert.match(cue({...input,special:true}),/Release/);
      if(tick===plan.upAt)assert.match(cue({...input,special:false,tapped:{}}),/special/);
      player.step(input);
      if(!miss.outcome)miss.step(tick===plan.upAt?idleInput:input);
    }
    while(!miss.outcome)miss.step(idleInput);
    assert.equal(player.outcome,'landed');assert.equal(miss.outcome,'fell');
    assert.equal(player.upMove,kind+'up');assert.equal(player.frame,plan.end);
    assert.equal(clip.losses[0].zone,'bottom');assert.equal(player.battle.dogs[0].stocks,3);
  }
});
function fight(kind,right,guard,delay=0,legacy=false){
  const b=new Battle(coach.bout(kind,right,guard),undefined,seededRandom(42)),slot=guard?1:0,f=b.dogs[slot],dir=right?-1:1;
  if(legacy)delete b.bot.wideReturns;
  const moves=[];
  for(let n=0;n<190;n++){
    const input=guard || n<delay?idleInput:coach.controls({dir,jumpAt:null,upAt:kind==='otis'?38:0,sideAt:kind==='otis'?0:undefined},n-delay);
    b.step(1/60,input,idleInput);
    if(f.attack && moves.at(-1)!==f.attack.moveId)moves.push(f.attack.moveId);
    if(f.ground>=0 || f.stocks<3)return {safe:f.ground>=0,moves};
  }
  assert.fail('Opening did not resolve');
}
test('both stock openings are playable and a lower Switchback beats the guard that catches an early one',()=>{
  for(const right of [false,true]){
    assert.equal(fight('fern',right,false).safe,false);
    assert.equal(fight('fern',right,false,13).safe,true);
    assert.equal(fight('otis',right,false).safe,true);
    for(const kind of ['fern','otis']){
      const result=fight(kind,right,true);
      assert(result.safe);assert(result.moves.includes(kind+'up'));
      if(kind==='otis')assert(result.moves.includes('otisside'));
    }
    const old=fight('otis',right,true,0,true);assert(!old.safe);assert(!old.moves.includes('otisside'));
  }
});
test('the wide return survives four frames of late input on either network seat',()=>{
  for(const kind of ['fern','otis'])for(const slot of [0,1]){
    const seats=(slot?['pip',kind]:[kind,'pip']).map(dog=>({dog}));
    const peers=seats.map((_,i)=>new PackRollback(seats,'picnic',42,i,()=>{}));
    const direct=new PackBattle(seats,'picnic',42),log=[];
    for(const b of [direct,...peers.flatMap(s=>[s.known,s.world])]){
      b.placeClinicReturn(slot,!!slot);b.dogs[1-slot].x=600;
    }
    const directMoves=new Set();
    for(let n=0;n<135;n++){
      const input=coach.controls({dir:slot?-1:1,jumpAt:null,sideAt:kind==='otis'?0:undefined,upAt:kind==='otis'?38:0},n);
      const row=slot?[idleInput,input]:[input,idleInput];log.push(row.map(v=>DogOnline.pack(v,true)));
      direct.frame(log[n].map(DogOnline.unpack));directMoves.add(direct.dogs[slot].attack?.moveId);
      for(const [i,sim] of peers.entries()){
        if(n>=4)assert(sim.receive(1-i,n-4,log[n-4][1-i]));
        assert(sim.tick(row[i]));
      }
    }
    assert(directMoves.has(kind+'up'));if(kind==='otis')assert(directMoves.has('otisside'));
    assert.equal(direct.dogs[slot].stocks,3);assert(direct.dogs[slot].ground>=0);
    const state=w=>w.dogs.map(f=>[f.x,f.y,f.vx,f.vy,f.stocks,f.ground,f.usedUp,f.usedDodge]);
    for(const [i,sim] of peers.entries()){
      for(let n=131;n<135;n++)assert(sim.receive(1-i,n,log[n][1-i]));
      sim.confirm();assert.deepEqual(state(sim.known),state(direct));assert.deepEqual(state(sim.world),state(direct));
    }
  }
});
