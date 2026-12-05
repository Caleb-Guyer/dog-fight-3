const test=require('node:test');
const assert=require('node:assert/strict');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle'])require('../docs/'+name+'.js');
const {Battle,FinishTape,idleInput,seededRandom,kits}=DogFight;
const dt=1/60;
function exchange(guard,side,opening,action,hero='pip'){
  const events=[],tape=new FinishTape(),inward=side==='left'?1:-1;
  const world=new Battle({mode:'solo',p1:hero,p2:guard,stage:'nightmail',cpuLevel:'rival',fetch:false,[opening]:side},
    (name,e)=>{if(['hit','block','special','sweetSpot','ledge','land'].includes(name))events.push([name,e.moveId,e.f.index]);},seededRandom(42));
  for(let tick=0;tick<106;tick++){
    const input={...idleInput};
    if(action==='shield')input.shield=true;
    if(action==='intercept' && tick>=7 && tick<24){input.x=-inward;input.jump=true;input.attack=tick===9;}
    if(tick===8 && action==='roll')input.shield=true;
    if(tick===8 && action==='strike')input.attack=true;
    tape.record(world,input,idleInput);
    world.step(dt,input,idleInput);
  }
  return {events,world,tape};
}
const state=w=>[w.random.state,w.matchFrames,w.dogs.map(f=>[f.x,f.y,f.damage,f.stocks,f.lastMove]),w.bot.ledgeTrap?.deadline];
const saw=(events,name,id,slot)=>events.some(e=>e[0]===name && e[1]===id && e[2]===slot);
test('Fern holds the roof after Needle Run and can be intercepted; Otis can hit or be shielded before catching the ledge',()=>{
  for(const side of ['left','right']){
    const clear=exchange('fern',side,'wideReturn','none');
    assert(saw(clear.events,'land',undefined,1));assert(saw(clear.events,'hit','fernSlipstream',0));
    assert.equal(clear.events.filter(e=>e[1]==='fernside' && e[0]==='special').length,1);
    assert.equal(clear.world.dogs[1].stocks,3);
    const cut=exchange('fern',side,'wideReturn','intercept');
    assert(saw(cut.events,'hit','pipDiveKick',1));assert.equal(cut.world.dogs[1].stocks,2);
    const hit=exchange('otis',side,'wideReturn','none'),block=exchange('otis',side,'wideReturn','shield');
    assert(saw(hit.events,'hit','otisside',0));assert(saw(block.events,'block','otisside',0));
    assert(saw(block.events,'ledge',undefined,1));
    for(const {world,tape} of [clear,cut,hit,block])assert.deepEqual(state(tape.playback(tape.length).battle),state(world));
  }
});
test('all six dogs can interrupt the two ledge sweeps and rolling behind them exposes their rear hit',()=>{
  for(const side of ['left','right'])for(const guard of ['fern','otis'])for(const hero of Object.keys(kits)){
    const move=kits[guard].smashes.down;
    const roll=exchange(guard,side,'ledgeTrapStart','roll',hero),strike=exchange(guard,side,'ledgeTrapStart','strike',hero);
    assert(saw(roll.events,'hit',move,0),[guard,hero,side]);
    if(guard==='fern')assert(saw(roll.events,'sweetSpot',move,1));
    const first=strike.events.find(e=>e[0]==='hit');
    assert.deepEqual(first,['hit',kits[hero].ledgeAttack,1]);
    assert.deepEqual(state(roll.tape.playback(roll.tape.length).battle),state(roll.world));
  }
});
test('couch Rival uses the reachable crossing from either station and preserves a jump until reaching stage',()=>{
  for(const dog of ['fern','otis'])for(const cpu of [0,1]){
    const seats=[0,1].map(slot=>slot===cpu?{slot,dog,source:'cpu',cpuLevel:'rival'}:{slot,dog:'pip',source:'keys0'});
    const w=new DogPack.PackBattle(seats,'nightmail',42),f=w.dogs[cpu],p=w.dogs[1-cpu],floor=w.terrain[0];
    Object.assign(f,{x:floor.x1-205,y:floor.y-108,ground:-1,jumps:1,vy:25,face:1,damage:60});
    Object.assign(p,{x:floor.x1+10,y:floor.y,ground:0,face:-1});
    let returned=false;
    for(let t=0;t<108;t++){
      const inputs=[idleInput,idleInput];inputs[cpu]=w.cpuSeat(cpu);w.frame(inputs);
      if(!t)assert.equal(f.attack?.moveId,dog+'side');
      if(f.ledge || f.ground>=0)returned=true;
      if(!returned)assert.equal(f.jumps,1);
    }
    assert(returned);assert.equal(f.stocks,3);
  }
});
