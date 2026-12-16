'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const file of ['engine','roster','fighter-lessons','online','pack-battle','pack-couch'])require('../docs/'+file+'.js');
const {CouchTable,PackBattle,roster,stages}=DogPack;
const dogs=['pip','brisket','noodle','clover','fern','otis'];
test('the same six dogs load in regular stock matches, fighter school and multiplayer',()=>{
  assert.deepEqual(Object.keys(DogFight.fighters),dogs);
  assert.deepEqual(Object.keys(roster),dogs);
  for(const kind of dogs){
    const b=new DogFight.Battle({mode:'solo',p1:kind,p2:'otis',stage:'nightmail',stocks:3},undefined,DogFight.seededRandom(3));
    for(let i=0;i<900;i++)b.step(1/60,{...DogFight.idleInput,attack:i%24===0},b.cpu(1/60));
    assert.equal(b.dogs[0].kind,kind);
    assert(Number.isFinite(b.dogs[1].x));
  }
  for(const dog of ['fern','otis'])for(const aim of ['up','side','neutral','down','down-air']){
    const demo=new FighterSchool.Demonstration(dog,aim,0);
    while(!demo.ended)demo.step();
    assert.equal(demo.trial.done,true,dog+' '+aim);
  }
});
test('Fern confirms Hooked Heel into a grounded jab before a shielding rival can act',()=>{
  for(const delayed of [true,false]){
    const events=[];let tick=0,land=null,first=false;
    const w=new DogFight.Battle({mode:'solo',p1:'brisket',p2:'fern',stage:'nightmail',cpuLevel:'rival',fetch:false},(type,e)=>{
      if(type==='hit' || type==='block'){events.push([type,e.moveId]);first=true;}
      if(type==='land' && e.f.index===1)land=tick;
    },DogFight.seededRandom(13));
    const [r,f]=w.dogs,deck=w.terrain[0],idle=DogFight.idleInput,ai=w.cpu.bind(w);
    Object.assign(f,{x:520,y:deck.y-74,ground:-1,face:1,jumps:1,vx:0,vy:28});
    Object.assign(r,{x:575,y:deck.y,ground:0,face:-1});
    w.cpu=()=>tick===0?{...idle,y:1,attack:true}:!first?idle:delayed?
      {...idle,quickAttack:true,attack:land!==null && tick===land+13}:ai(1/60);
    for(;tick<40;tick++)w.step(1/60,{...idle,shield:first},idle);
    assert.deepEqual(events.slice(0,2),[['hit','fernHookedHeel'],[delayed?'block':'hit',f.kit.ground[0]]]);
  }
});
test('signature aerials respect the rules stored in each fight and after each respawn',()=>{
  for(const kind of ['fern','otis'])for(const current of [true,false]){
    const w=new DogFight.Battle({mode:'local',p1:kind,p2:'pip',stage:'nightmail',fighterAerials:current});
    const f=w.dogs[0],donor=DogFight.kits[f.stats.base];
    for(const respawn of [false,true]){
      if(respawn)w.spawn(f,true);
      for(const side of ['neutral','back','up','down'])assert.equal(f.kit.air[side]!==donor.air[side],current);
      assert.equal(f.kit.air.forward,DogFight.kits[kind].air.forward);
    }
  }
});
test('each station owns its roster cursor and every human readies before the automatic stage pick',()=>{
  const t=new CouchTable(),[a,b]=t.seats;
  t.rosterAction(a,'ArrowRight',6);assert.equal(a.dog,b.dog);
  assert(t.rosterAction(a,'choose',6));assert(!t.everyoneReady([]));
  assert(!t.rosterAction(a,'ArrowRight',6));t.rosterAction(b,'ArrowDown',3);
  assert.notEqual(a.dog,b.dog);assert.equal(t.edit,1);
  t.rosterAction(b,'choose',3);assert(t.everyoneReady([]));
  t.rosterAction(a,'back',3);assert(!t.everyoneReady([]));
  const before=a.dog;assert(!t.rosterAction(a,'ArrowDown',6));assert.equal(a.dog,before);
  t.setSource(0,'pad0');const pad={index:0,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
  let starts=0;pad.buttons[0].pressed=true;t.poll([pad],()=>{},()=>starts++);
  assert.equal(starts,1);assert(!t.everyoneReady([]));t.poll([pad],()=>{},()=>starts++);assert.equal(starts,1);
  t.setSource(0,'cpu');assert(t.everyoneReady([]));
});
test('four pads join separate seats, can switch dogs and release seats to keyboard or CPU',()=>{
  const table=new CouchTable(['Birch','Ash','Rowan','Elm']);
  const pads=Array.from({length:4},(_,index)=>({index,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))}));
  let launches=0;
  const poll=()=>table.poll(pads,()=>{},()=>launches++);
  const press=(i,button)=>{pads[i].buttons[button].pressed=true;poll();pads[i].buttons[button].pressed=false;poll();};
  for(let i=0;i<4;i++)press(i,9);
  assert.equal(launches,0);
  assert.deepEqual(table.lineup().map(s=>s.source),['pad0','pad1','pad2','pad3']);
  const original=table.seats[1].dog;press(1,15);assert.notEqual(table.seats[1].dog,original);
  press(1,0);assert(table.seats[1].ready);press(1,15);assert(table.seats[1].ready);
  press(0,9);assert.equal(launches,1);
  assert.equal(table.canStart(pads.slice(1)),false);
  table.setSource(1,'pad0');assert.equal(table.seats[0].source,'pad1');
  table.setSource(0,'keys0');table.setSource(1,'keys1');table.setSource(2,'cpu');table.setSource(3,'cpu');
  assert(table.canStart([]));assert.deepEqual(table.lineup().map(s=>s.name),['Birch','Ash','CPU 3','CPU 4']);
  table.setSource(0,'off');table.setSource(1,'off');assert(!table.canStart([]));
});
test('a couch CPU keeps fighting after the first player is out, on every large map',()=>{
  const table=new CouchTable();table.setSource(1,'cpu');table.setSource(2,'cpu');table.setSource(3,'cpu');
  const seats=table.lineup();
  for(const stage of Object.keys(stages)){
    const w=new PackBattle(seats,stage,92,1);
    assert.deepEqual(w.dogs.map(f=>f.stocks),[1,1,1,1]);
    w.knockouts([w.dogs[0]]);assert.equal(w.end,null);
    for(let n=0;n<18000 && w.end===null;n++)w.frame(seats.map((s,i)=>i?w.cpuSeat(i):DogFight.idleInput));
    assert(w.end>=1&&w.end<4,'winner '+w.end+' on '+stage);
    assert.equal(w.dogs.filter(f=>f.stocks).length,1);
    assert.equal(new PackBattle(seats,stage,92,3).dogs[3].stocks,3);
  }
});

test('Noodle earns the knot bonus only at full extension under the new rules',()=>{
  function tug(gap,tugKnot){
    const events=[];
    const w=new DogFight.Battle({p1:'noodle',p2:'brisket',mode:'local',stage:'nightmail',lesson:0,minutes:0,tugKnot},
      evt=>events.push(evt));
    for(const [i,f] of w.dogs.entries())Object.assign(f,{x:480+gap*i,y:w.terrain[0].y,ground:0,invuln:0,stockGuard:0,face:i?-1:1});
    for(let n=0;n<35;n++)w.step(1/60,{...DogFight.idleInput,special:n===0},DogFight.idleInput);
    return [w.dogs[1].damage,events.includes('sweetSpot')];
  }
  assert.deepEqual(tug(90,true),[8,false]);assert.deepEqual(tug(162,true),[10,true]);
  assert.deepEqual(tug(194,true),[10,true]);assert.deepEqual(tug(162,false),[8,false]);assert.deepEqual(tug(220,true),[0,false]);
});
test('Fern and Otis have distinct forward airs in the duel engine and on every couch stage',()=>{
  for(const [dog,id] of [['fern','fernSlipstream'],['otis','otisBroadside']]){
    const move=DogFight.moves[id];
    assert.equal(DogFight.kits[dog].air.forward,id);
    for(const stage of Object.keys(stages)){
      const w=new PackBattle([{dog},{dog:'pip'}],stage,25),f=w.dogs[0];
      Object.assign(f,{ground:-1,y:220,face:1});
      for(let n=0;n<2;n++)w.frame([{...DogFight.idleInput,x:1,attack:n===0,quickAttack:true},DogFight.idleInput]);
      assert.equal(f.attack.moveId,id);assert.equal(f.attack.dmg,move.dmg);
    }
  }
});

test('stage select consumes joined pad edges without changing a fighter or adding an unjoined pad',()=>{
  const t=new CouchTable(),pads=[0,1].map(index=>({index,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))}));
  t.setSource(1,'pad1');const before=t.lineup(),actions=[];
  const poll=()=>t.poll(pads,()=>assert.fail('unexpected roster edit'),()=>assert.fail('unexpected stage skip'),a=>actions.push(a));
  pads[0].buttons[0].pressed=true;pads[1].buttons[13].pressed=true;poll();poll();
  pads[1].buttons[13].pressed=false;pads[1].axes[0]=1;poll();poll();
  pads[1].axes[0]=0;pads[1].buttons[1].pressed=true;poll();
  pads[1].buttons[1].pressed=false;pads[1].buttons[0].pressed=true;poll();poll();
  assert.deepEqual(actions,['ArrowDown','ArrowRight','back','choose']);assert.deepEqual(t.lineup(),before);
  t.poll(pads,()=>assert.fail('held confirmation escaped into fighter select'),()=>assert.fail());
});

test('Hurdle Kick confirms into Slipstream on either side, but shield and a miss keep the recovery',()=>{
  const E=DogFight.idleInput;
  for(const face of [-1,1])for(const defense of ['none','shield','miss']){
    const slot=Number(face===-1),w=new DogFight.Battle({mode:'local',p1:slot?'brisket':'fern',p2:slot?'fern':'brisket',stage:'picnic',fetch:false},undefined,DogFight.seededRandom(42));
    const f=w.dogs[slot],r=w.dogs[1-slot],hits=[];
    w.emit=(name,e)=>{if(name==='hit')hits.push(e.moveId);};
    const step=(input,guard=E)=>w.step(1/60,...(slot?[guard,input]:[input,guard]));
    for(let i=0;i<16;i++)step({...E,x:face});
    r.x=f.x+face*(defense==='miss'?180:75);
    for(let i=0;i<26;i++){
      const cpu=defense==='none' && i>5;
      step(cpu?w.cpu(1/60,f,r):{...E,x:i===0?face:0,attack:i===0,jump:i===12},{...E,shield:defense==='shield'});
      if(i===16 && !cpu){assert.equal(f.attack?.moveId,'fernHurdle');assert.equal(f.ground,0);}
    }
    assert.deepEqual(hits,defense==='none'?['fernHurdle','fernSlipstream']:[]);
  }
});
test('Heel Brake checks in front before the stamp hits both sides, and the rear fighter can jump it',()=>{
  const E=DogFight.idleInput,cast=['otis','pip','clover','noodle'].map(dog=>({dog}));
  for(const face of [-1,1])for(const defense of ['none','jump','shield']){
    const w=new PackBattle(cast,'viaduct',49,3),[f,front,back,far]=w.dogs,hits=[];
    w.emit=(name,e)=>{if(name==='hit')hits.push([e.f.index,e.f.damage]);};
    for(const [i,d] of w.dogs.entries())Object.assign(d,{x:805+face*(i*160-300),invuln:0,respawning:0});
    for(let i=0;i<18;i++)w.frame([{...E,x:face},E,E,E]);
    front.x=f.x+93*face;back.x=f.x-12*face;far.x=f.x-130*face;
    for(let n=0;n<65;n++)w.frame([{...E,x:n<2?face:0,attack:n===0},E,{...E,shield:defense==='shield',jump:defense==='jump' && n>=8 && n<15},E]);
    assert.deepEqual(hits,[[1,4],[1,13],...(defense==='none'?[[2,9]]:[])]);
    assert.equal(far.damage,0);
  }
});
test('older duel rules and checkpoints retain the original running attacks after a stock loss',()=>{
  for(const kind of ['fern','otis']){
    const w=new DogFight.Battle({mode:'local',p1:kind,p2:'pip',stage:'picnic',signatureDashes:false});
    const expected=DogFight.kits[DogFight.fighters[kind].base].dashAttack;
    assert.equal(w.dogs[0].kit.dashAttack,expected);
    const modern=new DogFight.Battle({mode:'local',p1:kind,p2:'pip',stage:'picnic'});
    assert.notEqual(modern.dogs[0].kit.dashAttack,expected);
    modern.copyFightFrom(w);modern.spawn(modern.dogs[0],true);assert.equal(modern.dogs[0].kit.dashAttack,expected);
  }
});

test('bundled joint compression preserves the original painted pixels and position of every fighter pose',()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createHash}=require('node:crypto');
  const read=name=>fs.readFileSync(path.join(__dirname,'../docs',name),'utf8');
  const source=read('fighters-art.js').replace('window.DogArt = Object.freeze','window.poseNames=poses;window.DogArt = Object.freeze');
  function artist(code){
    const document={createElement(){const tile={getContext:()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:image=>{tile.hash=createHash('sha256').update(image.data).digest('hex');}
    })};return tile;}};
    const context={window:{DogFight},document};vm.runInNewContext(code,context);
    return context.window;
  }
  function draw(art,kind,pose,phase){
    let result;
    const ctx={save(){},restore(){},scale(){},translate(){},drawImage(tile,...coords){result=[tile.hash,...coords];}};
    art.draw(ctx,kind,0,0,{pose,phase,scale:1,time:phase,face:1});return result;
  }
  for(const kind of Object.keys(DogFight.fighters)){
    const original=artist(source),bundle=artist(read('runtime/fighters-art.js'));
    for(const pose of original.poseNames){
      const owner=Object.keys(DogFight.fighters).find(d=>pose.startsWith(d));
      if(owner && owner!==kind && owner!==DogFight.fighters[kind].base)continue;
      const frames=new Set();
      for(const phase of [0,.25,.48,.74,.98]){
        const expected=draw(original.DogArt,kind,pose,phase);
        assert.deepEqual(draw(bundle.DogArt,kind,pose,phase),expected,kind+' '+pose+' '+phase);
        frames.add(expected[0]);
      }
      if(Object.values(DogFight.kits[kind].smashes).includes(pose))assert(frames.size>=3,pose+' needs a readable swing');
    }
  }
});

test('a couch set scores stock games once, replays a draw, and settles a 1–1 decider',()=>{
  const seats=new CouchTable().lineup(),series=new DogPack.CouchSet('picnic',seats,0);
  const play=out=>{
    const world=new PackBattle(seats,series.current.stage,31,1);
    world.knockouts(out.map(i=>world.dogs[i]));
    series.record(world);series.record(world);
  };
  play([0,1]);assert.deepEqual(series.score,[0,0]);assert.equal(series.games.length,1);
  assert.equal(series.advance('laundry',DogPack.stageCatalog),false);
  play([1]);assert.deepEqual(series.score,[1,0]);assert(series.canPick('keys1'));assert(!series.canPick('keys0'));
  assert.equal(series.advance('fake',DogPack.stageCatalog),false);
  assert(series.advance('viaduct',DogPack.stageCatalog));play([0]);assert.deepEqual(series.score,[1,1]);
  assert(series.canPick('keys0'));assert(series.advance('wharf',DogPack.stageCatalog));play([0]);
  assert.equal(series.champion,1);assert.deepEqual(series.score,[1,2]);
  assert(!series.advance('foundry',DogPack.stageCatalog));
});
test('a singles fighter counterpick commits with the next stage and preserves the previous bout and both stations',()=>{
  for(const loser of [0,1])for(const dog of Object.keys(roster)){
    const table=new CouchTable(['Bee','Graham']);
    table.setSource(0,'pad2');table.setSource(1,'pad0');
    const seats=table.lineup(),original=structuredClone(seats),series=new DogPack.CouchSet('picnic',seats,0);
    const w=new PackBattle(seats,'picnic',31,1);
    assert.equal(series.fighterPicker,null);
    w.knockouts([w.dogs[loser]]);series.record(w);assert.equal(series.fighterPicker,loser);
    assert(!series.advance('missing',DogPack.stageCatalog,dog));
    assert(!series.advance('nightmail',DogPack.stageCatalog,'missing'));
    assert.equal(series.games.length,1);assert.deepEqual(seats,original);
    assert(series.advance('nightmail',DogPack.stageCatalog,dog));
    const next=original.map((s,i)=>i===loser?{...s,dog}:s);
    assert.deepEqual(series.seats,next);assert.deepEqual(w.seats,original);
    assert.equal(series.score[1-loser],1);assert.equal(series.fighterPicker,null);
    const second=new PackBattle(series.seats,'nightmail',32,1);
    assert.equal(second.dogs[loser].skin,dog);assert.equal(second.dogs[loser].kit.smashes.side,DogFight.kits[dog].smashes.side);
    second.knockouts([second.dogs[1-loser]]);series.record(second);assert.deepEqual(series.score,[1,1]);
    assert.equal(series.fighterPicker,1-loser);assert(series.advance('picnic',DogPack.stageCatalog));
    const third=new PackBattle(series.seats,'picnic',33,1);
    third.knockouts([third.dogs[1-loser]]);series.record(third);
    assert.equal(series.champion,loser);assert.equal(series.fighterPicker,null);
  }
  const t=new CouchTable();t.setSource(1,'cpu');
  for(const count of [2,3,4]){
    if(count>2)t.setSource(count-1,'cpu');
    const seats=t.lineup(),series=new DogPack.CouchSet('signal',seats,0),w=new PackBattle(seats,'signal',5,1);
    w.knockouts(w.dogs.slice(1));series.record(w);assert.equal(series.fighterPicker,null);
    assert(!series.advance('foundry',DogPack.stageCatalog,'fern'));
    assert(series.advance('foundry',DogPack.stageCatalog));
  }
});
test('tied last-place fighters share a counterpick and CPU-only counterpicks use eligible stages',()=>{
  const t=new CouchTable();
  t.setSource(2,'cpu');t.setSource(3,'pad0');
  const seats=t.lineup(),series=new DogPack.CouchSet('foundry',seats,0);
  let battle=new PackBattle(seats,'foundry',23,1);
  battle.knockouts([battle.dogs[0],battle.dogs[3]]);battle.knockouts([battle.dogs[2]]);
  series.record(battle);
  assert.deepEqual(series.score,[0,1,0,0]);assert.deepEqual(series.humans,[0,3]);assert(!series.canPick('keys1'));
  for(const kind of Object.keys(roster)){
    seats[2].dog=kind;
    battle=new PackBattle(seats,'signal',99,1);
    battle.knockouts([battle.dogs[2]]);battle.knockouts([battle.dogs[0],battle.dogs[3]]);
    const round=new DogPack.CouchSet('signal',seats,0);
    round.record(battle);
    assert.deepEqual(round.humans,[]);assert.deepEqual(round.pickers,[2]);
    assert(DogPack.stageIdsForPlayers(4).includes(round.cpuStage()));assert.notEqual(round.cpuStage(),'signal');
  }
});
test('each doubles pairing scores teams and gives the stage pick to the human on the losing team',()=>{
  for(const partner of [1,2,3]){
    const t=new CouchTable();t.setTeams(partner);
    for(const [i,seat] of t.seats.entries())if(i!==0)t.setSource(i,'cpu');
    const blue=t.seats.find(s=>s.slot!==partner && s.slot!==0);
    t.setSource(blue.slot,'keys1');
    const seats=t.lineup(),s=new DogPack.CouchSet('foundry',seats,partner);
    for(let game=0;game<2;game++){
      const battle=new PackBattle(seats,s.current.stage,99,1,partner);
      battle.knockouts(battle.dogs.filter(f=>battle.team(f)==='Blue'));s.record(battle);
      assert.deepEqual(s.score,[game+1,0]);assert.deepEqual(s.humans,[blue.slot]);
      if(!game)assert(s.advance('viaduct',DogPack.stageCatalog));
    }
    assert.equal(s.champion,0);assert.equal(s.side(partner),0);
  }
});

test('CPU seats keep separate levels across fighter changes, player assignment and a doubles tiebreak',()=>{
  const t=new CouchTable();t.setTeams(2);
  for(const [index,level] of [[1,'rookie'],[2,'rival'],[3,'arcade']]){
    t.setSource(index,'cpu');t.edit=index;t.setLevel(level);
    t.setLevel('__proto__');t.choose('fern');
  }
  assert(!t.canSpar);t.edit=0;t.setLevel('rookie');assert.equal(t.current.cpuLevel,undefined);
  t.setSource(2,'pad0');
  let world=new PackBattle(t.lineup(),'wharf',6,2,2);
  assert(!world.brains[2].dashBackEnabled);
  t.setSource(2,'cpu');world=new PackBattle(t.lineup(),'wharf',6,2,2);
  const levels=()=>world.brains.map(b=>b.rookieWindup?'rookie':b.dashBackEnabled?'rival':'arcade');
  const expected=['arcade','rookie','rival','arcade'];assert.deepEqual(levels(),expected);
  for(let frame=0;frame<360;frame++)
    world.frame(world.dogs.map((_,i)=>i===0?DogFight.idleInput:world.cpuSeat(i)));
  for(const f of world.dogs)assert(Number.isFinite(f.x) && Number.isFinite(f.y));
  world.knockouts([world.dogs[2]]);assert.deepEqual(levels(),expected);
  world.tiebreak(world.dogs,'time');assert.deepEqual(levels(),expected);assert.equal(world.cpuLevel,'arcade');
});
test('the same 80% opener lets Rival bait a smash and lets the player catch the counterattack',()=>{
  function play(level,guard){
    const seats=[{dog:'brisket',source:'keys0'},{dog:'pip',source:'cpu',cpuLevel:level}];
    const world=new PackBattle(seats,'nightmail',3,3);world.openSmashSpar();
    const events=[];let retreated=false;
    world.emit=(type,e)=>{if(['hit','grabCatch','block'].includes(type))events.push([type,e.moveId]);};
    for(let i=0;i<50;i++){
      const player=guard?{shield:i<22,grab:i===22,tapped:{grab:i===22}}:{smash:i===0,tapped:{smash:i===0},smashX:1};
      world.frame([{...DogFight.idleInput,...player},world.cpuSeat(1)]);
      if(world.brains[1].dashBack)retreated=true;
    }
    assert.deepEqual(world.dogs.map(f=>f.stocks),[3,3]);
    return {first:events[0],retreated,events};
  }
  assert.deepEqual(play('rookie',false).first,['hit','brisketHaymaker']);
  assert.deepEqual(play('arcade',false).first,['hit','brisketHaymaker']);
  const rival=play('rival',false);assert(rival.retreated);assert.deepEqual(rival.first,['hit','pipGrassSkid']);
  assert.deepEqual(play('rival',true).events.slice(0,2),[['block','pipStampKick'],['grabCatch','brisketBearHug']]);
});
test('all six dogs can spar from either station and only their opening stock starts at 80%',()=>{
  for(const kind of dogs)for(const cpu of [0,1]){
    const seats=[0,1].map(i=>({dog:i===cpu?'clover':kind,source:i===cpu?'cpu':'keys1',cpuLevel:'rookie'}));
    const world=new PackBattle(seats,'nightmail',3,3);
    assert.deepEqual(world.dogs.map(f=>f.damage),[0,0]);world.openSmashSpar();
    assert.deepEqual(world.dogs.map(f=>f.damage),[80,80]);
    for(const f of world.dogs)assert.equal(f.face,Math.sign(world.dogs[1-f.index].x-f.x));
    world.knockouts([world.dogs[cpu]]);assert.equal(world.dogs[cpu].damage,0);
    assert.equal(world.dogs[cpu].stocks,2);assert.equal(world.dogs[1-cpu].damage,80);
  }
});

require('../docs/pack-review.js');
test('a recorded Haymaker stock can be watched and defended without changing the real match or the CPU',()=>{
  const seats=[{dog:'pip',source:'keys0'},{dog:'brisket',source:'cpu',cpuLevel:'rookie'}];
  const w=new PackBattle(seats,'nightmail',42,3), tape=new DogPack.StockReview();
  const [p,r]=w.dogs,floor=w.terrain[0],x=floor.x2-44;
  Object.assign(p,{x,y:floor.y,ground:0,face:-1,damage:130});
  Object.assign(r,{x:x-65,y:floor.y,ground:0,face:1});
  while(!tape.latest && tape.count<180){
    tape.before(w);const row=[DogFight.idleInput,w.cpuSeat(1)];w.frame(row);tape.after(w,row);
  }
  assert.equal(DogPack.contactName(tape.latest.loss.contact),'Haymaker');assert.equal(tape.latest.loss.contact.percent,130);
  const state=b=>[b.random.state,b.clockFrames,b.matchFrames,b.dogs.map(f=>[f.x,f.y,f.damage,f.stocks]),b.stockLosses];
  const saved=structuredClone(state(w));
  for(const live of [false,true,true,false]){
    const clip=tape.playback(live);
    while(clip.step({...DogFight.idleInput,shield:true})){}
    if(!live)assert.deepEqual(state(clip.world),saved);
    assert.equal(clip.lost(),!live);assert.deepEqual(state(w),saved);
  }
});
test('a four-seat moving-stage replay crosses checkpoint boundaries and keeps only bounded history',()=>{
  const seats=['pip','otis','clover','fern'].map((dog,i)=>({dog,source:i===1?'keys0':i===3?'keys1':'cpu',cpuLevel:'rival'}));
  const w=new PackBattle(seats,'wharf',42,3),tape=new DogPack.StockReview();
  for(let i=0;i<2100;i++){
    tape.before(w);
    const row=seats.map((s,i)=>s.source==='cpu'?w.cpuSeat(i):{...DogFight.idleInput,x:i===1?1:-1});
    w.frame(row);tape.after(w,row);
    if(tape.latest && tape.count>360 && tape.latest.loss.frame===w.matchFrames){
      const clip=tape.playback();while(clip.step()){}
      assert(clip.lost());assert.deepEqual(clip.world.dogs,w.dogs);assert.deepEqual(clip.world.stockLosses,w.stockLosses);
      assert.deepEqual(clip.world.terrain,w.terrain);assert.equal(clip.world.random.state,w.random.state);
      assert(tape.blocks.length<=3 && clip.length<=180);return;
    }
    if(w.end!==null)break;
  }
  assert.fail('Expected a human stock to fall after checkpoint rotation');
});
test('last contact identifies projectile, throw, footstool and ledge displacement and expires after ten seconds',()=>{
  const w=new PackBattle([{dog:'pip'},{dog:'clover'}],'picnic',42,5),[target,owner]=w.dogs;
  for(const id of ['cloverLineDrive',owner.kit.throws.back,'footstool','trump']){
    w.creditContact(target,owner,id);w.knockouts([target]);
    assert.equal(w.stockLosses.at(-1).contact.move,id);assert(DogPack.contactName(w.stockLosses.at(-1).contact));
  }
  w.creditContact(target,owner,'pipJab');w.matchFrames+=601;w.knockouts([target]);
  assert.equal(w.stockLosses.at(-1).by,null);assert.equal(w.stockLosses.at(-1).contact,null);
});

test('the cabinet check reads each human independently, survives simultaneous KOs and never clocks out',()=>{
  for(const count of [2,3,4]){
    const seats=dogs.slice(0,count).map((dog,i)=>({dog,source:['keys0','pad4','keys1','cpu'][i],slot:i}));
    const w=new DogPack.ButtonCheck(seats,'wharf',97,count===4?2:0);
    const idle=DogFight.idleInput,ready={...idle,shield:true,special:true};
    const step=(rows,n=1)=>{while(n-- >0)w.frame(seats.map((_,i)=>rows[i] || idle));};
    step([{...idle,jump:true,attack:true},{...idle,x:-1}],1);
    assert.equal(w.stations[0].label,'Jump + Attack');assert.equal(w.stations[1].label,'Dash ←');
    for(let n=0;n<6;n++){
      for(const f of w.dogs)Object.assign(f,{ground:-1,x:w.blastBounds().right+80,y:300,stockLift:null,invuln:0,respawning:0});
      step([]);assert.equal(w.end,null);assert(w.dogs.every(f=>!f.absent && f.stocks===3));
    }
    assert.equal(w.clockFrames,null);assert.equal(w.stockLosses.length,0);
    step([ready],29);assert(!w.stations[0].ready);step([]);step([ready],30);
    assert(w.stations[0].ready);assert(!w.allReady);step([ready],70);
    assert(w.stations[0].ready);step([]);step([ready],30);assert(!w.stations[0].ready);
    step([]);step(seats.map(s=>s.source==='cpu'?idle:ready),30);assert(w.allReady);
    const real=new PackBattle(seats,'wharf',w.seed,1,w.teamPartner,3);
    assert.equal(real.clockFrames,10800);assert(real.dogs.every(f=>f.stocks===1 && f.damage===0));
    assert.equal(real.matchFrames,0);assert.deepEqual(real.stockLosses,[]);assert.deepEqual(real.seats,w.seats);
  }
});

test('a resting stick reading belongs only to the assigned pad and gives way to buttons, readiness and centering',()=>{
  const seats=dogs.slice(0,3).map((dog,i)=>({dog,source:['keys0','pad2','pad0'][i],slot:i}));
  const w=new DogPack.ButtonCheck(seats,'garden',34,0),empty=DogFight.idleInput;
  const sync=(n,axes,input=empty)=>{
    while(n-->0){w.sampleSticks(1,{axes});w.frame([empty,input,empty]);}
  };
  const show=i=>w.stationCue(i,'Ready hint');
  sync(15,[.1,0]);sync(20,[-.1,0]);assert.equal(show(1),'Ready hint');
  sync(10,[-.11,0]);assert.equal(show(1),'L stick ← 10%');
  assert.equal(show(0),'Ready hint');assert.equal(show(2),'Ready hint');
  sync(1,[0,0]);assert.equal(show(1),'Ready hint');
  sync(30,[0,0,0,.18]);assert.equal(show(1),'R stick ↓ 18%');
  sync(2,[0,0,0,.18],{...empty,attack:true});assert.equal(show(1),'Attack');
  sync(30,[0,0,0,.18],{...empty,special:true,shield:true});assert.equal(show(1),'✓ Ready');
});

test('either station can practice the same side smash at three starting percentages on mirrored ledges',()=>{
  const idle=DogFight.idleInput;
  function attempt(dog,attacker,damage,guard=false){
    const seats=[{dog:'brisket',source:'keys1',slot:1},{dog:'brisket',source:'pad2',slot:3}];
    seats[attacker].dog=dog;
    const w=new PackBattle(seats,'nightmail',3);
    w.openEdgeDuel(attacker,damage);
    const defender=1-attacker,f=w.dogs[attacker],r=w.dogs[defender],floor=w.terrain[0],face=attacker?-1:1;
    assert.deepEqual([r.x,r.damage,r.face,f.damage,f.face],[attacker?floor.x1+24:floor.x2-24,damage,-face,0,face]);
    assert((r.x-f.x)*face>0);assert.deepEqual(w.dogs.map(d=>d.stocks),[3,3]);
    const events=[];
    w.emit=(name,e)=>{if(name==='hit' || name==='block')events.push({name,move:e.moveId,owner:e.owner?.index,speed:e.speed});};
    for(let frame=0;frame<70;frame++)w.frame(seats.map((_,i)=>i===attacker?{...idle,smash:frame<3}:{...idle,shield:guard}));
    assert.equal(events.length,1);assert.equal(events[0].name,guard?'block':'hit');
    if(guard){assert.equal(r.damage,damage);return;}
    assert.deepEqual([events[0].owner,events[0].move],[attacker,f.kit.smashes.side]);
    return events[0].speed;
  }
  for(const dog of dogs){
    let forward;
    for(const station of [0,1]){
      const speeds=[0,60,120].map(damage=>attempt(dog,station,damage));
      assert(speeds[0]<speeds[1] && speeds[1]<speeds[2],dog);
      if(forward)assert.deepEqual(speeds,forward,dog);else forward=speeds;
      attempt(dog,station,120,true);
    }
  }
});
test('both people can replay their edge duel, change the attack and the defense, then watch the original KO',()=>{
  const seats=[{dog:'pip',source:'keys1',slot:1},{dog:'brisket',source:'pad2',slot:3}];
  const w=new PackBattle(seats,'nightmail',3,3), tape=new DogPack.StockReview(),idle=DogFight.idleInput;
  w.openEdgeDuel();assert.deepEqual(w.dogs.map(f=>f.damage),[0,120]);
  for(let n=0;n<160 && !tape.latest;n++){
    tape.before(w);const row=[{...idle,smash:n<10,smashX:1},idle];w.frame(row);tape.after(w,row);
  }
  assert.equal(tape.latest.loss.contact.move,'pipBoltKick');
  const state=b=>[b.dogs.map(f=>[f.x,f.y,f.damage,f.stocks]),b.random.state,b.matchFrames,b.stockLosses];
  const original=structuredClone(state(w));
  for(const hop of [false,true]){
    const p=tape.playback('together');assert.deepEqual(p.humans,[0,1]);let sawShort=false,blocked=false;
    p.world.emit=(n)=>{if(n==='block')blocked=true;};
    while(p.frame<p.length){
      const n=p.frame;
      p.step([hop?{...idle,jump:n<2,attack:n===4}:{...idle,smash:n<10,smashX:1},{...idle,shield:true}]);
      if(p.world.dogs[0].shortHopFlight)sawShort=true;
    }
    assert.equal(sawShort,hop);assert(blocked);assert(!p.lost());
    assert.deepEqual(p.world.dogs.map(f=>f.stocks),[3,3]);assert.deepEqual(state(w),original);
  }
  const film=tape.playback();while(film.step()){}
  assert.deepEqual(state(film.world),original);
  assert.equal(new DogPack.StockReview(0).playback('together',{...tape.latest,skip:0}),null);
});

test('four-player retries read each live seat independently, including a CPU among humans',()=>{
  const idle=DogFight.idleInput;
  for(const cpu of [false,true]){
    const seats=['fern','brisket','noodle','otis'].map((dog,i)=>({dog,slot:i,source:['keys1',cpu?'cpu':'pad5','keys0','pad2'][i]}));
    const w=new PackBattle(seats,'viaduct',8),tape=new DogPack.StockReview();
    tape.before(w);
    const row=seats.map(s=>s.source==='cpu'?null:idle);
    const clip={base:tape.blocks[0].world,skip:0,rows:Array(25).fill(row),pilot:2};
    const p=tape.playback('together',clip),ref=new PackBattle(seats,'viaduct',8);
    assert.deepEqual(p.humans,cpu?[0,2,3]:[0,1,2,3]);
    for(let n=0;n<p.length;n++){
      const inputs=[{...idle,jump:n<2},{...idle,shield:true},{...idle,x:-1},{...idle,jump:n<11}];
      p.step(inputs);ref.frame(inputs.map((v,i)=>seats[i].source==='cpu'?ref.cpuSeat(i):v));
    }
    assert.deepEqual(p.world.dogs,ref.dogs);assert.equal(p.world.random.state,ref.random.state);
    assert.deepEqual(w.dogs,tape.blocks[0].world.dogs);
  }
});

test('replay opens on the actual launch freeze, accepts the original KO, a floor tech or a complete ledge recovery',()=>{
  const seats=[{dog:'pip',source:'keys0'},{dog:'brisket',source:'keys1'}],w=new PackBattle(seats,'nightmail',42),tape=new DogPack.StockReview();
  w.openEdgeDuel();const idle=DogFight.idleInput;
  for(let i=0;i<180 && !tape.latest;i++){
    tape.before(w);const row=[{...idle,smash:i<10,smashX:1},idle];w.frame(row);tape.after(w,row);
  }
  assert(tape.latest);const original=structuredClone(w.dogs);
  assert.equal(tape.playback('launch'),null);
  const film=tape.playback();while(film.step()){}
  assert.deepEqual(film.world.dogs,original);
  for(const route of ['neutral','tech','recover']){
    const p=tape.playback('launch'),f=p.world.dogs[1];
    assert(f.tumble.pending && p.world.hitStop>0);assert.equal(p.world.matchFrames,tape.latest.loss.contact.frame);
    const applied=f.damage;assert(applied>120);
    while(!p.result){
      const n=p.frame,jump=n===31,special=n===40;
      p.step(route==='neutral'?idle:route==='tech'?{...idle,y:1,shield:true}:
        {...idle,x:-1,y:-1,jump,special,tapped:{jump,special}});
    }
    assert.equal(p.result,{neutral:'ko',tech:'land',recover:'ledge'}[route]);
    assert.equal(p.lost(),route==='neutral');if(route!=='neutral')assert.equal(f.damage,applied);
    if(route==='recover')assert(p.world.matchFrames>tape.latest.loss.frame && f.ledge);
    assert(!p.step(idle));assert.deepEqual(w.dogs,original);
  }
});

test('Rival CPU seats steer the actual launch or tech a reachable floor, in duels and independent crowd hitstops',()=>{
  const idle=DogFight.idleInput;
  function trial(kind,percent,count,cpuSlot,level='rival',legacy=false){
    const seats=Array.from({length:count},(_,i)=>({dog:i===cpuSlot?kind:'pip',slot:i,source:i===cpuSlot?'cpu':'keys0',cpuLevel:level}));
    const w=new PackBattle(seats,count===2?'nightmail':'viaduct',42);
    if(legacy)delete w.rivalLaunchControl;
    const f=w.dogs[cpuSlot],hitBy=w.dogs[1-cpuSlot],floor=w.terrain[0],events=[];
    Object.assign(f,{x:floor.x2-24,y:floor.y,ground:0,face:-1,damage:percent});
    Object.assign(hitBy,{x:f.x-65,y:floor.y,ground:0,face:1});
    for(const other of w.dogs.slice(2))Object.assign(other,{x:floor.x1+100+90*other.index,y:floor.y,ground:0});
    let hit=false,aim,split=false;
    w.emit=(name,e)=>{if(e.f!==f)return;if(name==='hit')hit=true;if(name==='launchDI')aim=e.angle;events.push(name);};
    for(let n=0;n<215;n++){
      const row=w.dogs.map(d=>d===hitBy?{...idle,smash:n<10,smashX:1}:d===f && hit?w.cpuSeat(cpuSlot):idle);
      w.frame(row);
      if(f.contactTime>0 && !w.hitStop)split=true;
      if(hit && !f.tumble?.pending && (f.ground>=0 || f.ledge || f.stocks<3))break;
    }
    return {w,events,aim,split,f};
  }
  for(const slot of [0,1])for(const count of [2,4]){
    const tech=trial('brisket',120,count,slot);
    assert(tech.events.includes('impactTech'));assert.equal(tech.f.stocks,3);assert.equal(tech.split,count===4);
    assert(!trial('brisket',120,count,slot,'rookie').events.includes('impactTech'));
  }
  const newReturn=trial('noodle',110,2,1),old=trial('noodle',110,2,1,'rival',true);
  assert(newReturn.aim<-.2 && newReturn.f.ledge);assert.equal(old.f.stocks,2);
  newReturn.w.copyFightFrom(old.w);assert.equal(newReturn.w.rivalLaunchControl,undefined);
});

test('Rival commits the actual up air to a learned platform tech, with a punishable miss in a mirrored stock fight',()=>{
  const idle=DogFight.idleInput;
  function fight(dog,dir,mirror){
    const hits=[],w=new DogFight.Battle({mode:'solo',p1:'pip',p2:dog,stage:'picnic',cpuLevel:'rival',landingRead:'bench',fetch:false},
      (type,e)=>{if(type==='hit')hits.push([e.owner.index,e.moveId]);},DogFight.seededRandom(42));
    if(mirror<0)for(const f of w.dogs){f.x=w.stageWidth-f.x;f.vx*=-1;f.face*=-1;}
    const tape=new DogFight.FinishTape(true);
    for(let n=0;n<44;n++){
      const input={...idle,shield:n===5,x:n>=5 && n<17?dir*mirror:0,attack:n===33 && dir===-1,quickAttack:true};
      tape.record(w,input,idle);w.step(1/60,input);
    }
    assert.equal(w.bot.coveredPlatformMove,w.dogs[1].kit.air.up);
    assert.equal(w.end,null);assert(w.dogs.every(f=>f.stocks===3));
    const replay=tape.playback(13);
    assert(replay.battle.bot.coverTech?.perch);while(replay.step()){}
    assert.deepEqual(replay.battle.dogs,w.dogs);assert.deepEqual(replay.battle.bot,w.bot);
    return hits;
  }
  for(const kind of dogs)for(const mirror of [-1,1]){
    const air=DogFight.kits[kind].air.up;
    assert(fight(kind,0,mirror).some(([i,id])=>i===1 && id===air),kind+' connected on the platform');
  }
  for(const mirror of [-1,1])assert.deepEqual(fight('brisket',-1,mirror),[[0,'pipJab']]);
});

test('couch Rival tracks its own opponent across two landings and replays the same chase on a moving platform',()=>{
  const idle=DogFight.idleInput;
  for(const count of [2,4])for(const slot of [0,1]){
    const target=1-slot,seats=Array.from({length:count},(_,i)=>({slot:i,dog:i===slot?'brisket':'pip',source:i===slot?'cpu':'keys0',cpuLevel:'rival'}));
    const stage=count===2?'picnic':'signal';
    const w=new PackBattle(seats,stage,7),[deck,floor]=w.terrain,g=w.dogs[slot],t=w.dogs[target],x=(floor.x1+floor.x2)/2;
    w.dogs.slice(2).forEach((f,i)=>Object.assign(f,{x:deck.x2-50-i*90,y:deck.y,ground:0}));
    Object.assign(g,{x:x+7,y:deck.y,ground:0,face:-1});
    Object.assign(t,{x,y:floor.y,ground:1,face:1});
    w.cpuSeat(slot);
    for(let n=0;n<2;n++){
      w.beginFloorAction(t,'tech');assert(!w.brains[slot].coverTech);
    }
    w.beginFloorAction(t,'techRoll',-1);
    assert.equal(w.brains[slot].coverTech.choice,0);assert(w.brains[slot].coverTech.perch);
    assert.deepEqual(w.brains[slot].landingHabit,{count:1,choice:-1});
    const replay=new PackBattle(seats,stage,5);replay.copyFightFrom(w);
    for(const world of [w,replay])for(let n=0;n<36;n++){
      const row=world.dogs.map((_,i)=>i===slot?world.cpuSeat(slot):idle);world.frame(row);
    }
    assert.equal(w.brains[slot].coveredPlatformMove,DogFight.kits.brisket.air.up);
    assert.deepEqual(replay.dogs,w.dogs);assert.deepEqual(replay.brains,w.brains);
    if(count===4)assert.notEqual(w.terrain[1].y,floor.y);
    const legacy=new PackBattle(seats,stage,7);
    delete legacy.bot.perchTech;delete legacy.brains[slot].perchTech;delete legacy.brains[slot].landingHabit;
    replay.copyFightFrom(legacy);assert(!replay.seatBrain(seats[slot]).landingHabit);
  }
});
