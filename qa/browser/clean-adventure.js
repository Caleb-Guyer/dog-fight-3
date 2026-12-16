'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
function player(duel=false){
  // A simulated standard pad reads positions, never writes combat data.
  function sample(run) {
    const f = run.dogs[0], b = run.bridge, l = run.layout||{};
    const live = duel?[{f:run.dogs[1],kind:'brisket'}]:run.foes.filter(e => e.f.stocks > 0 && !e.f.absent);
    const boss = live.find(e => e.kind === 'conductor');
    return {
      room: run.roomIndex, hero: f.kind, wave: run.wave, time: run.time,
      stocks: f.stocks, damage: f.damage, rivalStocks: run.rivalStocks, clearDelay: run.clearDelay,
      ...(boss ? {bossHP:boss.hp,hp:boss.hp} : {}),
      player: { x:f.x, y:f.y, vx:f.vx, vy:f.vy, face:f.face, ground:f.ground, ledge:f.ledge,
        floor:f.floorAction?.type, jumps:f.jumps, attack:f.attack?.moveId,
        charge:f.smashCharge ? f.charge : null, stunned:f.stun>0, respawning:f.respawning>0,
        usedUp:f.usedUp, secondHop:f.hopWindow>0 },
      enemies: live.map(e => ({x:e.f.x,y:e.f.y,vx:e.f.vx,vy:e.f.vy,face:e.f.face,ground:e.f.ground,
        stocks:e.f.stocks,damage:e.f.damage,kind:e.kind,move:e.move,phase:e.phase,
        shielding:e.f.shield,ledge:!!e.f.ledge,respawning:e.f.respawning>0,invulnerable:e.f.invuln>0,
        attack:e.f.attack?.moveId, impactIn:e.f.attack ? e.f.attack.start-e.f.attack.time : null,
        ...(e.kind==='conductor' ? {hp:e.hp} : {})})),
      terrain: run.terrain, checkpoint:run.checkpoint, marked:!!(run.stamps & (1<<run.roomIndex)),
      bridge: b && { signals:b.signals, next:b.nextSignal, ferry:b.ferryIndex, lift:b.liftIndex },
      exit:l.exit, stamp:l.stamp, scene:run.finished,
    };
  }
  function pilot(s,t,m,collect=true) {
    const f=s.player, input={x:0,y:0,jump:false,attack:false,smash:false,special:false,shield:false};
    if (s.bridge) return crossBridge(s,t,m,collect,input);
    const deck=s.terrain[0], noodle=s.hero==='noodle', mid=(deck.x1+deck.x2)/2;
    if(m.stock!==s.stocks || m.wave!==s.wave) {
      m.stock=s.stocks; m.wave=s.wave; m.lastSmash=-100; m.lastJump=-100; m.smashEnd=-1;
    }
    if(f.respawning) return input;
    const pulse=period=>t%period<2;
    const approaching=s.enemies.filter(e=>!e.respawning && e.phase!=='defeat');
    const distance=e=>Math.abs(e.x-f.x)+Math.max(0,Math.abs(e.y-f.y)-60)*.5+
      (e.x<deck.x1-30 || e.x>deck.x2+30 ? 110 : 0)+(e.invulnerable ? 120 : 0);
    const enemy=approaching.sort((a,b)=>distance(a)-distance(b))[0];
    if(f.ledge) {
      input.x=f.ledge.left?1:-1;
      input.attack=!!enemy && Math.abs(enemy.x-f.ledge.x)<104 && pulse(8);
      return input;
    }
    if(f.floor) return {...input,attack:pulse(8)};
    const air=f.ground<0, outside=f.x<deck.x1+6||f.x>deck.x2-6;
    if(air && (outside || f.y>deck.y+12)) {
      input.x=f.x<mid?1:-1;
      if(f.stunned) return input;
      const lip=f.x<mid?deck.x1:deck.x2;
      const inLassoRange=noodle && Math.abs(lip-f.x)<172 && f.y>deck.y-24 && f.y<deck.y+154;
      if((inLassoRange && !f.usedUp) || (f.secondHop && f.vy>-360) ||
         (!f.usedUp && !f.jumps && f.vy>-160 && f.y>deck.y-5)){
        input.y=-1; input.special=pulse(6);
      } else {
        if(f.jumps && f.vy>-20 && f.y>deck.y-22 && t-m.lastJump>20) m.lastJump=t;
        input.jump=t-m.lastJump<18;
      }
      return input;
    }
    if(!enemy) {
      if(Math.abs(f.x-mid)>130) input.x=Math.sign(mid-f.x);
      return input;
    }
    const dx=enemy.x-f.x, side=Math.sign(dx)||f.face, dist=Math.abs(dx);
    const above=f.y-enemy.y, edgeGuard=enemy.x<deck.x1+5||enemy.x>deck.x2-5;
    const boss=enemy.kind==='conductor', rival=enemy.kind==='brisket';
    const range=noodle?145:70;
    if(f.charge!==null && f.charge!==undefined) {
      input.smash=t<m.smashEnd && !enemy.invulnerable;
      return input;
    }
    if(!air && enemy.y>f.y+65 && s.terrain[f.ground]?.thin && dist<180){
      input.y=1; input.jump=pulse(8); return input;
    }
    if(!air && above>74 && above<200 && dist<125 && !edgeGuard && t-m.lastJump>32) m.lastJump=t;
    input.jump=t-m.lastJump<19;
    if(rival && !air && Math.abs(above)<87) {
      // Wait just inside jab range. Brisket walks into Pip's heel or Noodle's third whip.
      const post=Math.max(deck.x1+40,Math.min(deck.x2-40,enemy.x-side*55));
      input.x=Math.abs(post-f.x)>8 ? Math.sign(post-f.x) : 0;
      input.jump=false;
      if(f.face!==side && dist<220) input.x=side;
      if(enemy.invulnerable && dist<170) {
        input.x=f.x>deck.x1+120 && f.x<deck.x2-120 ? -side : Math.sign(mid-f.x);
      } else if(!enemy.invulnerable && dist<(noodle?170:115) && f.face===side) {
        input.x=0;input.attack=pulse(noodle?8:6);
      }
      const telegraph=enemy.impactIn;
      if(enemy.attack && dist<136 && enemy.face===-side && telegraph<=6/60 && telegraph>=-4/60 &&
         !/Hug|Clinch/.test(enemy.attack)) {
        input.x=0; input.attack=false; input.shield=true;
      }
      if((enemy.x<deck.x1-25 || enemy.x>deck.x2+25) && (f.x<deck.x1+29 || f.x>deck.x2-29)) input.x=Math.sign(mid-f.x);
      return input;
    }
    const goal=Math.max(deck.x1+35,Math.min(deck.x2-35,enemy.x-side*(noodle?115:47)));
    input.x=Math.abs(goal-f.x)>11?Math.sign(goal-f.x):0;
    if(Math.abs(dx)>5 && f.face!==side && dist<range+40)input.x=side;
    if(boss) {
      input.x=dist>64 || (dist>3 && f.face!==side) ? side : 0;
      input.attack=dist<139 && Math.abs(above)<73 && !enemy.invulnerable && pulse(8);
      return input;
    }
    if(air){
      if(dist<range+12 && Math.abs(above)<100) {
        input.x=side; input.y=above>48?-1:above< -55?1:0; input.attack=pulse(8);
      }
      return input;
    }
    if(enemy.invulnerable || enemy.respawning) return input;
    if(f.attack) {
      if(!edgeGuard && dist<range && Math.abs(above)<60 && !noodle)input.attack=pulse(8);
      return input;
    }
    if(t<m.smashEnd) return {...input,x:m.smashFace,y:m.smashAim,jump:false,smash:true};
    const launch=dist<(noodle?184:100) && above<61 && above>-50;
    if(launch && t-m.lastSmash>10 && !input.jump && !f.stunned){
      // Start the charge as the target enters range and release before it passes the dog.
      m.lastSmash=t; m.smashFace=side; m.smashAim=0;
      m.smashEnd=t+(rival?6:edgeGuard?8:noodle?13:10);
      input.x=side; input.y=0; input.smash=true;
    } else if(!edgeGuard && dist<range+15 && Math.abs(above)<74 && !f.stunned) {
      if(noodle && dist>78 && f.face===side){input.x=0;input.special=pulse(8);}
      else input.attack=pulse(8);
    }
    return input;
  }
  function crossBridge(s,t,m,collect,input) {
    const f=s.player;
    if(f.ledge) return {...input,x:f.ledge.left?1:-1,jump:true};
    if(f.floor) return {...input,attack:t%8<2};
    const b=s.bridge, signal=b.next, deck=s.terrain[b.ferry], lift=s.terrain[b.lift];
    let goal=s.exit, switchGoal=false, stampGoal=false;
    if(!(b.signals&1)){goal=signal.x-35;switchGoal=true;}
    else if(f.x<2820){
      if(f.x<1935) goal=1990;
      else if(f.ground===b.ferry || f.x>1960) goal=deck.x1>2610 ? 2890 : (deck.x1+deck.x2)/2;
      else goal=deck.x1<2015 ? (deck.x1+deck.x2)/2 : 1940;
    } else if(collect && !s.marked && f.x<3420){goal=f.y>416 ? 3175 : s.stamp.x;stampGoal=true;}
    else if(!(b.signals&2)){
      if(f.x<3510 || (f.y>407 && f.x<3640)) goal=(lift.x1+lift.x2)/2;
      else {goal=signal.x-35;switchGoal=true;}
      if(f.ground===b.lift && lift.y<365){goal=signal.x-35;switchGoal=true;}
    }
    const dx=goal-f.x, dist=Math.abs(dx), p=s.terrain[f.ground];
    input.x=dist>8?Math.sign(dx):0;
    if(p && f.ground!==b.ferry && f.ground!==b.lift && !(f.x>1840&&f.x<2845)){
      if(input.x>0&&p.x2-f.x<69&&goal>p.x2 || input.x<0&&f.x-p.x1<69&&goal<p.x1){
        if(t-m.jump>30)m.jump=t;
      }
    }
    if(stampGoal && f.x>3085 && f.y>s.stamp.y+65 && f.ground>=0 && t-m.jump>30)m.jump=t;
    if(stampGoal && f.x>3140 && f.ground<0 && f.jumps>0 && f.y>s.stamp.y+49 && t-m.jump>26 && t-m.jump<58)m.jump=t;
    if(switchGoal && dist<95){
      if(f.y>signal.y+76&&f.ground>=0&&t-m.jump>32)m.jump=t;
      if(Math.abs(f.y-35-signal.y)<72){
        input.attack=t%8<2;
        if(f.face<0)input.x=1;
      }
    }
    input.jump=t>=m.jump&&t<m.jump+24;
    return input;
  }
  const pad={index:0,id:'Night Mail test controller',mapping:'standard',connected:true,
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  const consumed={jump:0,special:1,attack:2,grab:3,shield:4,smash:7};
  let w,tick=0,memory,previous=-1,motion={},attempt=0,opening;
  // In the full route only, walk off on the last wave and against the boss.
  // Never alter the save, the number of stocks, or the AI.
  const losses=new Set();
  const testRetry=()=>!duel && w.chapter===1 && !losses.has(w.roomIndex) &&
    ((w.roomIndex===2 && w.checkpoint===1 && w.wave===2) || w.roomIndex===4);
  Object.defineProperty(navigator,'getGamepads',{value:()=>{
    if(!w||w.finished||duel&&w.end!==null||document.querySelector('dialog[open]'))motion={};
    else if(testRetry()){motion={x:-1,y:1};}
    else if(previous!==tick){motion=tick<attempt*13?{}:pilot(sample(w),tick,memory);previous=tick;}
    pad.axes[0]=motion.x||0;pad.axes[1]=motion.y||0;
    for(const [key,i] of Object.entries(consumed)){
      pad.buttons[i].pressed=!!motion[key];pad.buttons[i].value=Number(!!motion[key]);
    }
    return [pad];
  }});
  const proto=duel?DogFight.Battle.prototype:DispatchRun.prototype;
  const frame=proto.step;
  proto.step=function(...args){
    if(this!==w){
      if(w?.finished==='fallen' && testRetry())losses.add(w.roomIndex);
      attempt=w?.finished==="fallen"?attempt+1:0;w=this;tick=0;previous=-1;memory={jump:-100};
      if(!duel)opening={checkpoint:w.checkpoint,wave:w.wave,stocks:w.dogs[0].stocks,damage:w.dogs[0].damage};
    }
    const result=frame.apply(this,args);
    tick++;
    return result;
  };
  if(duel){
    window.firstState=()=>w?{tick,end:w.end,stocks:w.dogs.map(f=>f.stocks),stage:w.stage}:null;
    return;
  }
  window.routeState=()=>w?{chapter:w.chapter,room:w.roomIndex,tick,attempt,opening,exercise:testRetry(),stamps:w.stamps,
    stocks:w.dogs[0].stocks,hero:w.dogs[0].kind,done:w.finished,wave:w.wave,checkpoint:w.checkpoint,
    x:Math.round(w.dogs[0].x),signals:w.bridge?.signals}:null;
}
module.exports={player};
if(require.main===module)(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const errors=[],steps=[],films=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  page.setDefaultTimeout(13000);
  try{
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:06Z'));
    await page.goto('http://127.0.0.1:8080/#adventure');
    const click=s=>page.locator(s).click();
    const keys=['dog-fight-3.last-dispatch.v1','dog-fight-3.night-mail.v1'];
    const progress=()=>page.evaluate(keys=>keys.map(key=>JSON.parse(localStorage.getItem(key))),keys);
    const film=async key=>{
      await page.locator('#story-skip').waitFor();
      await page.waitForFunction(id=>!!window.DispatchFilms?.[id]&&!document.querySelector('#film-pause').disabled,key);
      await page.clock.runFor(750);
      films.push(await page.locator('#story-title').textContent());
      await click('#story-skip');
    };
    const exercised=[],play=async(chapter,room,retry=0,expected=null)=>{
      await page.locator('#dispatch-hud').waitFor();
      if(!steps.length&&!retry)await page.evaluate(player);
      let state;
      for(let n=0;n<90;n++){
        await page.clock.runFor(2800);
        state=await page.evaluate(()=>routeState());
        if(state?.chapter===chapter&&state.room===room&&state.done)break;
      }
      console.log('::notice::'+JSON.stringify(state));
      assert.equal(state.chapter,chapter);assert.equal(state.room,room);
      assert.equal(state.hero,chapter===1?'pip':'clover');
      assert.equal(state.attempt,retry);
      if(expected)assert.deepEqual(state.opening,expected);
      if(state.done==='fallen'&&retry<4){
        const current=await progress();
        assert(!current[chapter-1]?.complete);
        let restore=null;
        if(state.exercise){
          exercised.push(room);
          const save=current[chapter-1];
          assert.equal(save.room,room);assert.equal(save.checkpoint,room===2?1:0);
          if(room===2){
            assert(save.atCheckpoint.stocks>=1);
            restore={wave:2,checkpoint:1,stocks:save.atCheckpoint.stocks,damage:save.atCheckpoint.damage};
          }else restore={wave:0,checkpoint:0,stocks:3,damage:0};
        }
        await click('[data-do="dispatch-retry"]');
        return play(chapter,room,retry+1,restore);
      }
      assert.equal(state.done,'exit');
      assert(state.stocks>0);steps.push(state);
    };
    assert.deepEqual(await progress(),[null,null]);
    await click('#dispatch-start');await film('opening');
    await play(1,0);await film('rescue');await play(1,1);
    await click('[data-next-stop="2"]');await play(1,2);
    await click('[data-next-stop="3"]');await play(1,3);await film('boss');
    await play(1,4);await film('ending');
    await click('#next-chapter');await click('#dispatch-start');await film('nightmail');
    await play(2,0);await click('[data-next-stop="1"]');await play(2,1);await film('firstlight');
    await page.getByRole('heading',{name:'Adventure complete',exact:true}).waitFor();
    assert.equal(new Set(films).size,6);assert.deepEqual(exercised,[2,4]);
    const saved=await progress();
    assert(saved.every(p=>p.complete&&!p.pending));assert.deepEqual(saved.map(p=>p.stamps),[31,3]);
    await page.reload();await page.locator('#route-stops button').first().waitFor();
    assert.deepEqual(await progress(),saved);
    if(process.argv.includes('--cinema')){
      await require('./film-library.js')(page);
      assert.deepEqual(await progress(),saved);
    }
    console.log('::notice::Seven missions and six films from empty storage',films);
    assert.deepEqual(errors,[]);
  }catch(e){
    console.error(await page.evaluate(()=>({run:window.routeState?.(),heading:document.querySelector('#dialog-title')?.textContent,
      status:document.querySelector('#dispatch-notice')?.textContent,action:document.activeElement?.id})));
    throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});