'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Run in isolated hosted Linux.');
const {chromium}=require('playwright-core');
const live=process.argv.includes('--public'),root=live?'https://caleb-guyer.github.io/dog-fight-3/':'http://127.0.0.1:8080/';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),
    args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  const errors=[];
  function observeMatch(){
    const draw=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(label,x,y,...rest){
      if(this.canvas.id==='ring' && this.fillStyle==='#211e32' && /^P[1-4](?: · |$)/.test(label) && window.matchSample?.known.matchFrames>60)
        window.followedSeat=String(label).slice(0,2);
      if(this.canvas.id==='ring' && String(label).startsWith('YOU · ')){
        const matrix=this.getTransform(),half=this.measureText(label).width*matrix.a/2;
        const center=matrix.a*x+matrix.e;
        window.youTag={size:parseFloat(this.font.match(/([\d.]+)px/)[1])*matrix.d,left:center-half,right:center+half,width:this.canvas.width};
      }
      return draw.call(this,label,x,y,...rest);
    };
    const battle=DogPack.PackBattle.prototype,frame=battle.frame;
    battle.frame=function(inputs){
      const far=this.dogs[2]?.grip,elapsed=far?.elapsed;
      const observing=window.matchSample?.known===this && this.dogs[0].contactTime>0 && far;
      const result=frame.call(this,inputs);
      if(window.matchSample?.known===this && this.dogs[2]?.attack?.moveId==='noodleLoopLift')window.sawTilt=true;
      if(this===window.matchSample?.known && this!==window.firstMatch?.known && window.firstMatch){
        const seen=window.runbackAttacks??=new Set();
        for(const f of this.dogs)if(f.attack?.dashAttack)seen.add(f.attack.moveId);
      }
      if(observing && far.elapsed>elapsed)window.independentHold=true;
      return result;
    };
    const begin=DogPack.PackRoom.prototype.begin;
    DogPack.PackRoom.prototype.begin=function(...args){window.activeRoom=this;return begin.apply(this,args);};
    const proto=DogPack.PackRollback.prototype,tick=proto.tick;
    proto.tick=function(...a){
      if(this.known.timePoints && !this.timeFixture){
        this.timeFixture=true;
        for(const w of [this.known,this.world]){
          w.clockFrames=70;
          const [red,blue]=w.dogs;
          w.creditContact(blue,red,'pipJab');
          Object.assign(blue,{ground:-1,x:w.blastBounds().right+40,y:365});
        }
      }
      if(this.count===4 && this.world.teamPartner && !this.teamFixture && !this.known.timePoints){
        this.teamFixture=true;
        window.openingStocks=[this.world,this.known].map(w=>w.dogs.map(f=>f.stocks));
        for(const w of [this.world,this.known]){
          const [f,blue,ally,other]=w.dogs;f.stocks=blue.stocks=other.stocks=1;
          if(window.clockRunback){ally.stocks=2;w.clockFrames=65;}
          Object.assign(f,{ground:-1,x:w.blastBounds().right+40,y:365});
        }
      }
      if(!window.seededPairs && this.count===4 && !this.world.teamPartner){
        window.seededPairs=true;
        // Give all four isolated clients the same repeatable starting positions.
        for(const world of [this.world,this.known])for(const [i,f] of world.dogs.entries())
          Object.assign(f,{x:[565,615,1045,1095][i],face:i%2?-1:1,invuln:0,respawning:0,damage:i%2?80:0});
        window.heardPummels=[];const cue=FightAudio.cue;
        FightAudio.cue=function(tone,type,e){
          if(type==='pummelHit')heardPummels.push([e.f.index,e.target.index]);
          return cue(tone,type,e);
        };
        window.pairEvents=[];window.independentHold=false;const emit=this.known.emit;
        this.known.emit=(type,e)=>{
          if(['grabCatch','pummelHit','throwRelease'].includes(type))pairEvents.push([type,e.f.index,e.target.index,e.direction||'']);
          emit(type,e);
        };
      }
      if(document.querySelector('#break').open && this===window.matchSample){
        window.menuTicks=(window.menuTicks || 0)+1;
        if(a[0].x || a[0].attack || a[0].jump)window.menuInputLeak=true;
      }
      window.matchSample=this;return tick.apply(this,a);
    };
  }
  async function client(i,route='pack.html'){
    const context=await browser.newContext({viewport:i===3?{width:390,height:844}:{width:1100,height:700},hasTouch:i===3});
    if(i===2)await context.addInitScript(()=>localStorage.setItem('dog-fight-3.config',JSON.stringify({tiltStick:true})));
    const p=await context.newPage();p.setDefaultTimeout(12000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    if(!live&&!process.argv.includes('--cloud'))await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{const res=await r.fetch();await r.fulfill({response:res,body:await res.text()+
      "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}})}};"});});
    await p.goto(root+route);await p.locator('#roster [data-dog=fern]').waitFor({state:'attached'});
    await p.evaluate(observeMatch);
    return p;
  }
  try{
    const pages=await Promise.all([0,1,2,3].map(i=>client(i)));
    for(const [i,p] of pages.entries()){await p.locator('#tag').fill('Tester '+(i+1));
      await p.locator('[data-dog='+['fern','otis','noodle','clover'][i]+']').click();}
    const host=pages[0],camera=host.locator('#camera-mode');
    await camera.click();assert.equal(await camera.getAttribute('aria-pressed'),'true');
    assert(await host.evaluate(()=>JSON.parse(localStorage.getItem('dog-fight-3.config')).fixedCamera));
    await pages[1].emulateMedia({reducedMotion:'reduce'});
    await pages[1].waitForFunction(()=>document.querySelector('#camera-mode').disabled);
    assert.match(await pages[1].locator('#camera-mode').textContent(),/Wide/);
    await host.locator('#create').click();await host.locator('#address').waitFor();
    const code=await host.locator('#address').innerText();assert.match(code,/^[A-Z2-9]{6}$/);
    const layout=process.argv.includes('--layout');
    for(const [index,p] of pages.slice(1).entries()){
      if(index===1 && layout){
        await host.locator('#stage').click();
        assert.equal(await host.locator('[data-vote=random-duel] strong').innerText(),'Random duel');
        assert.equal(await host.locator('[data-vote=random] strong').innerText(),'Random all');
        await host.locator('[data-vote=canal]').click();
        const guest=pages[1];await guest.locator('#stage').click();
        await guest.locator('#stage-update').filter({hasText:'Canal Lock'}).waitFor();
        await guest.locator('[data-vote=random-duel]').click();
        await host.locator('#stage').click();
        await host.locator('#stage-update').filter({hasText:'Tied'}).waitFor();
        await host.locator('[data-filter=duel]').focus();
        await host.screenshot({path:'room-vote-tie.png'});
      }
      if(index===2){
        await p.goto(root+'pack.html?room='+code);
        await p.locator('#roster [data-dog=fern]').waitFor();
        await p.evaluate(observeMatch);
      }
      else{await p.locator('#code').fill(root+'pack.html?room='+code);await p.locator('#join').click();}
      await p.locator('#address').waitFor();
      if(index===1 && layout){
        await host.locator('#stage-update').filter({hasText:'3–4 players need a large stage'}).waitFor();
        await host.locator('[data-vote=random]:focus').waitFor();
        await pages[1].locator('#vote-summary').filter({hasText:'Vote cleared'}).waitFor();
        assert.equal(await host.locator('[data-vote]').count(),6);
        await host.screenshot({path:'room-vote-cleared.png'});
        await host.keyboard.press('Escape');
      }
    }
    for(const p of pages){await p.waitForFunction(()=>document.querySelectorAll('#seats li').length===4);
      assert(await p.locator('#arena').isHidden());assert.match(await p.locator('#seats').innerText(),/Tester 4 · Clover/);}
    assert.match(code,/^G/);
    await host.locator('#hide-names').check();
    assert.doesNotMatch(await host.locator('#seats').innerText(),/Tester 4/);
    assert.match(await host.locator('#seats').innerText(),/Tester 1/);
    assert.equal(await host.locator('.remove-seat').count(),3);
    assert.equal(await pages[1].locator('.remove-seat').count(),0);
    await host.locator('#hide-names').uncheck();
    const roomFit=async (p,guest,fit)=>{
      await p.evaluate(()=>document.fonts.ready);
      const m=await p.evaluate(()=>{
        const box=id=>document.querySelector(id).getBoundingClientRect();
        const ids=['#ready','#stage','#roster','#address','#hero'];
        return {width:innerWidth,height:innerHeight,side:document.documentElement.scrollWidth-innerWidth,
          bottom:Math.ceil(Math.max(...ids.map(id=>box(id).bottom))+scrollY),heightAll:document.documentElement.scrollHeight,
          overlaps:box('#roster').top<box('#dog-name').bottom,
          cuts:[...document.querySelectorAll('#roster strong,#ready,#stage,#seats .seat-name')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.textContent)};
      });
      console.log('Lobby fit',guest?'guest':'host',JSON.stringify(m));
      assert(m.side<=1);assert(!m.overlaps);assert.deepEqual(m.cuts,[]);
      if(fit)assert(m.bottom<=m.height,'Ready or roster landed below the fold '+m.bottom);
      assert.equal(await p.locator('#room-settings').isHidden(),guest);
      if(guest)assert.match(await p.locator('#guest-rules').innerText(),/3 stocks/);
    };
    if(!process.argv.includes('--layout')){
      await roomFit(host,false,true);await roomFit(pages[3],true,true);
    }
    await host.screenshot({path:'pack-select-desktop.png'});await pages[3].screenshot({path:'pack-select-phone.png',fullPage:true});
    await pages[3].locator('#leave').click();await host.waitForFunction(()=>document.querySelectorAll('#seats li').length===3);
    await pages[3].locator('#join').click();await host.waitForFunction(()=>document.querySelectorAll('#seats li').length===4);
    const format=host.locator('#room-format');
    await format.selectOption('2');
    const stocks=host.locator('#room-stocks');assert.equal(await stocks.inputValue(),'3');
    assert(await pages[3].locator('#room-stocks').isDisabled());
    const clock=host.locator('#room-clock');assert.equal(await clock.inputValue(),'7');
    await clock.selectOption('3');
    await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelector('#room-clock').value==='3')));
    assert(await pages[3].locator('#room-clock').isDisabled());
    await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelector('#room-format').value==='2' &&
      document.querySelectorAll('#seats li')[2].innerText.includes('Red'))));
    assert(await pages[1].locator('#room-format').isDisabled());
    assert.match(await pages[3].locator('#guest-rules').innerText(),/2v2.*3 stocks.*3 min/);
    if(process.argv.includes('--layout')){
      const other=pages[3];
      await host.locator('#tag').fill('CinnamonRoll8888');
      await other.locator('#tag').fill('PassengerWWWWWWW');
      await host.locator('#stage').click();await host.locator('[data-vote=garden]').click();
      await host.locator('#vote-summary').filter({hasText:'Leading'}).waitFor();
      assert.doesNotMatch(await host.locator('#vote-summary').innerText(),/cleared/i);
      const failures=[];
      for(const [width,height] of [[1100,700],[1366,768],[844,390],[681,580],[320,670],[390,844],[430,920]]){
        for(const p of [host,other]){
          await p.setViewportSize({width,height});await p.evaluate(()=>window.scrollTo(0,0));
          const guest=p===other;
          await p.screenshot({fullPage:true,path:'room-'+(guest?'guest':'host')+'-'+width+'.png'});
          try{await roomFit(p,guest,width>=1100||guest&&width===390);}
          catch(e){failures.push([width,guest,e.message]);}
        }
      }
      assert.deepEqual(failures,[]);assert.deepEqual(errors,[]);return;
    }
    await host.locator('#ready').click();await pages[1].waitForFunction(()=>document.querySelector('#status').textContent.includes('Fight starts'));
    await stocks.selectOption('5');await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelector('#room-stocks').value==='5' &&
      !document.querySelector('#seats [data-ready=true]'))));
    await format.selectOption('3');await pages[1].waitForFunction(()=>document.querySelector('#room-format').value==='3' &&
      !document.querySelector('#seats [data-ready=true]'));await format.selectOption('2');
    await host.locator('#stage').click();await host.locator('[data-vote=garden]').click();
    await pages[3].waitForFunction(()=>document.querySelector('#vote-summary').textContent.includes('Thistle Steps'));
    for(const p of [...pages.slice(1),host])await p.locator('#ready').click();
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.matchSample?.known.teamPartner===2 && matchSample.known.dogs[0].shareArmed)));
    for(const p of pages)assert(await p.evaluate(()=>matchSample.known.layout.id==='garden' && matchSample.world.layout.id==='garden' &&
      matchSample.known.combatRevision===2 && matchSample.known.fighterTilts && matchSample.known.fighterAerials && matchSample.known.fighterSmashes && matchSample.known.shoulderContact && matchSample.known.fighterFootwork));
    for(const p of pages)assert.deepEqual(await p.evaluate(()=>openingStocks),[Array(4).fill(5),Array(4).fill(5)]);
    await host.screenshot({path:'pack-garden-teams.png'});
    const teamKeys=await host.evaluate(()=>FightControls.load(null).keyboard[0]);
    await host.keyboard.down(teamKeys.attack);await host.keyboard.down(teamKeys.special);
    try{
      await Promise.all(pages.map(p=>p.waitForFunction(()=>matchSample.known.dogs[0].stocks===1 && matchSample.known.dogs[2].stocks===4)));
    }finally{await host.keyboard.up(teamKeys.special);await host.keyboard.up(teamKeys.attack);}
    await host.keyboard.press('Escape');await host.locator('#resume:focus').waitFor();
    assert(await host.locator('#review-pause').isHidden());
    assert.equal(await host.locator('#break-note').innerText(),'The fight continues online.');
    assert.equal(await host.locator('#exit').innerText(),'Leave room');
    const confirmed=await host.evaluate(()=>matchSample.confirmed);
    await host.keyboard.down(teamKeys.right);await host.keyboard.down(teamKeys.attack);
    try{
      await Promise.all(pages.map(p=>p.waitForFunction(n=>matchSample.confirmed>n+12,confirmed)));
      assert(await host.evaluate(()=>menuTicks>0 && !window.menuInputLeak));
    }finally{await host.keyboard.up(teamKeys.right);await host.keyboard.up(teamKeys.attack);}
    await host.keyboard.press('Escape');await host.locator('#ring:focus').waitFor();
    await host.locator('#fight-menu').click();
    // Blue fighters run from their own half to the blast line using their regular controls.
    for(const p of [pages[1],pages[3]])await p.keyboard.down(teamKeys.right);
    try{
      await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelector('#result').open &&
        document.querySelector('#winner').textContent==='Red team wins',null,{timeout:45000})));
    }finally{for(const p of [pages[1],pages[3]])await p.keyboard.up(teamKeys.right);}
    assert(await host.locator('#break').isHidden());assert.equal(await host.locator('#fight-menu').getAttribute('aria-expanded'),'false');
    for(const p of pages)assert.deepEqual(await p.locator('#standings tbody td:first-child').allTextContents(),['Red','Red','Blue','Blue']);
    for(const p of pages)await p.evaluate(()=>{window.clockRunback=true;});
    for(const p of pages)await p.locator('#rematch:enabled').click();
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.matchSample?.known.suddenDeath && document.querySelector('#call').textContent==='Sudden Death')));
    for(const p of pages)assert.deepEqual(await p.evaluate(()=>matchSample.known.dogs.filter(f=>!f.absent).map(f=>[f.index,f.stocks,f.damage])),[[1,1,300],[2,1,300],[3,1,300]]);
    await pages[3].screenshot({path:'pack-room-tiebreak-phone.png'});
    await host.waitForFunction(()=>matchSample.known.suddenDeath.frames>=18 && document.querySelector('#match-clock').textContent==='Sudden Death');
    for(const p of [pages[1],pages[3]])await p.keyboard.down(teamKeys.right);
    try{await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelector('#result').open &&
      document.querySelector('#winner').textContent==='Red team wins' && matchSample.known.endReason==='sudden',null,{timeout:45000})));}
    finally{for(const p of [pages[1],pages[3]])await p.keyboard.up(teamKeys.right);}
    // The eliminated host can watch the team's deciding stock, then revisit their own earlier fall.
    await host.locator('#review-result').click();await host.locator('#review-switch').waitFor();
    assert.equal(await host.locator('#review-title').innerText(),'Match finish');
    await host.locator('#review-switch').click();assert.equal(await host.locator('#review-title').innerText(),'My last exchange');
    assert.equal(await host.locator('#review-try').innerText(),'Play as Tester 1');
    await host.keyboard.press('Escape');await host.locator('#review-result:focus').waitFor();
    for(const p of pages)await p.evaluate(()=>{window.clockRunback=false;});
    await host.locator('#again').click();await clock.selectOption('0');await stocks.selectOption('time');
    await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelector('#room-clock').value==='3' &&
      document.querySelector('#room-stocks').value==='time' && document.querySelector('#room-clock [value="0"]').disabled)));
    for(const p of [...pages.slice(1),host])await p.locator('#ready').click();
    for(const p of pages){
      await p.waitForFunction(()=>window.matchSample?.known.timePoints && document.querySelector('#result').open);
      assert.deepEqual(await p.evaluate(()=>matchSample.known.timePoints),[1,-1,0,0]);
      assert(await p.locator('#time-points').isVisible());
      assert.match(await p.locator('#outcome').innerText(),/1 point to -1/);
      assert.equal(await p.locator('#winner').innerText(),'Red team wins');
    }
    const reviewers=[host,pages[3]];
    await Promise.all(reviewers.map(p=>p.getByRole('button',{name:'Watch lead change',exact:true}).click()));
    for(const p of reviewers){
      await p.waitForFunction(()=>document.querySelector('#review-state').textContent==='End of the scoring exchange.');
      assert.match(await p.locator('#review-contact').innerText(),/Red takes the lead/);
      assert.match(await p.locator('#review-score').innerText(),/Red leads · 1 to -1/);
    }
    assert.equal(await pages[3].locator('#review-try').innerText(),'Play as Tester 4');
    await Promise.all(reviewers.map(p=>p.locator('#review-close').click()));
    await host.locator('#again').click();await format.selectOption('0');await stocks.selectOption('3');await clock.selectOption('0');
    await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelector('#room-clock').value==='0')));
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!document.querySelector('#room-format-row').hidden && document.querySelector('#room-format').value==='0')));
    for(const p of pages)await p.evaluate(()=>{window.matchSample=null;});
    for(const [i,p] of pages.entries()){
      await p.locator('#stage').click();
      assert.equal(await p.locator('#stage-ballot [data-vote]').count(),6);
      assert.equal(await p.locator('[data-vote=random] .draw-scope').textContent(),'5 large arenas');
      assert(await p.locator('[data-vote=signal] .stage-feature').isVisible());
      assert.match(await p.locator('[data-vote=foundry]').innerText(),/furnace gap/i);
      assert(await p.locator('[data-vote=viaduct] small').isHidden());
      if(i<=1){
        const tile=p.locator('[data-vote=signal] canvas'),before=await tile.evaluate(c=>c.toDataURL());
        if(!i)await p.waitForFunction(old=>document.querySelector('[data-vote=signal] canvas').toDataURL()!==old,before);
        else{await p.waitForTimeout(350);assert.equal(await tile.evaluate(c=>c.toDataURL()),before);}
      }
      if(i===3)await p.screenshot({path:'pack-stage-ballot-phone.png'});
      await p.locator('[data-vote='+ (i===1?'random':'signal') +']').click();
      await p.waitForFunction(()=>document.querySelector('#stage').textContent.includes('Your vote'));
      if(i===1)await p.waitForFunction(()=>document.querySelector('#vote-summary').textContent.includes('Random stage') &&
        document.querySelector('#vote-summary').textContent.includes('Signal Crossing'));
    }
    await host.waitForFunction(()=>document.querySelector('#vote-summary').textContent.includes('Signal Crossing'));
    await host.locator('#ready').click();await pages[1].waitForFunction(()=>document.querySelector('#status').textContent.includes('Fight starts'));
    await host.locator('#ready').click();
    for(const p of pages.slice(1))await p.locator('#ready').click();
    assert(await host.locator('#arena').isHidden());await host.locator('#ready').click();
    for(const p of pages){await p.waitForFunction(()=>window.matchSample?.known.matchFrames>15);
      assert(await p.locator('#match-clock').isHidden());assert.equal(await p.locator('#hud div').count(),4);assert.equal(await p.evaluate(()=>matchSample.known.layout.id),'signal');}
    for(const [i,p] of pages.entries())assert(await p.locator('#hud [data-yours=true]').evaluate((el,slot)=>
      el.querySelector('.fighter-mug span').textContent==='P'+(slot+1) && el.getAttribute('aria-label').startsWith('You, P'+(slot+1)),i));
    const keys=await host.evaluate(()=>FightControls.load(null).keyboard[0]);
    await Promise.all([host,pages[2]].map(p=>p.keyboard.press(keys.grab)));
    await host.waitForFunction(()=>matchSample.known.dogs[0].grip?.target===1 && matchSample.known.dogs[2].grip?.target===3);
    await host.keyboard.press(keys.attack);
    await host.waitForFunction(()=>window.independentHold);
    await pages[2].keyboard.down(keys.up);
    try{
      await host.keyboard.down(keys.down);
      try{await Promise.all(pages.map(p=>p.waitForFunction(()=>pairEvents.filter(e=>e[0]==='throwRelease').length===2)));}
      finally{await host.keyboard.up(keys.down);}
    }finally{await pages[2].keyboard.up(keys.up);}
    for(const p of pages){
      assert(await p.evaluate(()=>window.independentHold));
      const sound=await p.evaluate(()=>({heard:heardPummels,confirmed:pairEvents.filter(e=>e[0]==='pummelHit').map(e=>e.slice(1,3))}));
      assert(sound.confirmed.length>0);assert.deepEqual(sound.heard,sound.confirmed);
      const throws=await p.evaluate(()=>pairEvents.filter(e=>e[0]==='throwRelease').sort((a,b)=>a[1]-b[1]));
      assert.deepEqual(throws,[['throwRelease',0,1,'down'],['throwRelease',2,3,'up']]);
    }
    await pages[2].waitForFunction(()=>!matchSample.known.dogs[2].attack && matchSample.known.dogs[2].ground>=0);
    await pages[2].keyboard.down('Space');
    try{await Promise.all(pages.map(p=>p.waitForFunction(()=>matchSample.known.dogs[2].ground<0)));}finally{await pages[2].keyboard.up('Space');}
    await host.screenshot({path:'pack-fight.png'});
    await Promise.all(pages.map(p=>p.evaluate(()=>{
      const radar=document.querySelector('#group-radar');
      const watch=new MutationObserver(()=>{
        if(!radar.hidden && /near the (left|bottom) boundary/.test(radar.getAttribute('aria-label'))){
          window.roomRadarLabel=radar.getAttribute('aria-label');watch.disconnect();
        }
      });
      watch.observe(radar,{attributes:true});
    })));
    // Fern's Cut throws Otis behind her. Clear his body before running off the left lip.
    await host.waitForFunction(()=>{
      const [fern,otis]=matchSample.known.dogs;
      return !fern.attack && fern.ground===0 && otis.ground===0 && otis.x<fern.x && !otis.stun;
    });
    await host.keyboard.down(keys.jump);
    await host.keyboard.down(keys.left);
    try{
      try{
        await host.waitForFunction(()=>{
          const [fern,otis]=matchSample.known.dogs;
          return fern.ground<0 && fern.x<otis.x;
        });
      }finally{await host.keyboard.up(keys.jump);}
      // Hold through a real KO. Only a fresh Jump should choose the exit.
      await Promise.all(pages.map((p,i)=>p.waitForFunction(label=>
        document.querySelector('#hud .return-cue').textContent===label,i===0?'Move / jump':'On lift')));
      const xs=await Promise.all(pages.map(p=>p.evaluate(()=>matchSample.known.dogs[0].stockLift.x)));
      assert(xs.every(x=>x===xs[0]));await pages[3].screenshot({path:'pack-return-phone.png'});
    }finally{await host.keyboard.up(keys.left);}
    for(const [i,p] of pages.entries()){
      const label=await p.evaluate(()=>window.roomRadarLabel);
      assert(label && label.includes('You, P'+(i+1)+' Tester '+(i+1)) && label.includes('The bright outline marks you.'),label);
    }
    await host.keyboard.press(keys.jump);
    await Promise.all(pages.map(p=>p.waitForFunction(()=>matchSample.known.dogs[0].stocks===2 &&
      document.querySelector('#hud .return-cue').textContent==='Protected')));
    await Promise.all(pages.map(p=>p.waitForFunction(()=>matchSample.known.dogs[0].stockGuard===0 &&
      document.querySelector('#hud .return-cue').hidden)));
    for(const width of [320,390]){
      const phone=pages[3];await phone.setViewportSize({width,height:844});
      const fits=await phone.locator('#hud>div').evaluateAll(tiles=>tiles.every(tile=>{
        const el=tile.querySelector('strong'),[damage,stock]=el.children,prior=[damage.textContent,stock.textContent];
        damage.textContent='999%';stock.textContent='5♥';
        const a=damage.getBoundingClientRect(),b=stock.getBoundingClientRect(),r=tile.getBoundingClientRect();
        damage.textContent=prior[0];stock.textContent=prior[1];
        return a.left>=r.left && a.right<=b.left && b.right<=r.right+.5 && b.top<a.bottom;
      }));
      assert(fits,'Four stock counters fit at '+width+' pixels');
    }
    // Render the same offscreen exchange from each joined seat without altering the rollback match.
    for(const [slot,p] of pages.entries()){
      const labels=await p.evaluate(()=>{
        const {seats}=matchSample.world,seat=matchSample.mine,world=new DogPack.PackBattle(seats,'viaduct',37);
        const canvas=document.createElement('canvas');canvas.width=390;canvas.height=844;
        const ctx=canvas.getContext('2d'),fill=ctx.fillText.bind(ctx),footers=[];
        ctx.fillText=(label,...args)=>{if(ctx.textBaseline==='middle')footers.push(label);fill(label,...args);};
        for(const f of world.dogs)Object.assign(f,{ground:-1,x:-80,y:510+f.index*5,face:1});
        DogPack.scene(ctx,390,844,world,0,seats,[],0,null,1<<seat,160,seat,true,84);
        return footers;
      });
      assert.equal(labels.length,4);assert.equal(labels.filter(label=>label.startsWith('YOU')).length,1);
      assert(labels.includes('YOU · P'+(slot+1)),labels);
    }
    await pages[2].waitForFunction(()=>matchSample.known.dogs[2].ground>=0 && !matchSample.known.dogs[2].attack);
    await pages[2].keyboard.press(keys.aimUp);
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.sawTilt)));
    // Drop one real RTC data channel, then let the same tab dial again after all clocks have held.
    await Promise.all(pages.map(p=>p.evaluate(()=>{
      window.beforeLoss=matchSample;
      const run=matchSample.run;
      matchSample.run=function(world,row,n,review){
        run.call(this,world,row,n,review);
        if(world===this.known && n===window.returnFrame)
          window.afterReturn=[world.matchFrames,world.clockFrames,world.random.state,
            world.dogs.map(f=>[f.x,f.y,f.vx,f.vy,f.damage,f.stocks])];
      };
    })));
    const returning=pages[3],round=await host.evaluate(()=>activeRoom.round);
    await returning.evaluate(()=>{
      const peer=activeRoom.peer,connect=peer.connect;
      peer.connect=()=>{throw Error('Playtest radio offline');};
      window.restoreRadio=()=>{peer.connect=connect;};
      // A real send failure closes the channel in the middle of the rollback tick.
      // Keep the normal PeerJS close, reservation and reconnection paths intact.
      const link=activeRoom.link,send=link.send;
      link.send=function(message){
        if(message[0]!=='frame')return send.call(this,message);
        this.send=send;
        throw Error('Playtest transport lost during input send');
      };
    });
    await Promise.all(pages.map((p,i)=>p.waitForFunction(guest=>{
      const el=document.querySelector('#ledge-cue');
      return activeRoom.holding && !el.hidden &&
        el.textContent.includes(guest?'Reconnecting to room':'Tester 4');
    },i===3)));
    const held=await Promise.all(pages.map(p=>p.evaluate(()=>matchSample.head)));
    const frame=Math.max(...held)+25;
    await Promise.all(pages.map(p=>p.evaluate(n=>{window.returnFrame=n;},frame)));
    await host.waitForTimeout(250);
    assert.deepEqual(await Promise.all(pages.map(p=>p.evaluate(()=>matchSample.head))),held);
    await returning.evaluate(()=>restoreRadio());
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.afterReturn)));
    const states=await Promise.all(pages.map(p=>p.evaluate(()=>afterReturn)));
    for(const [i,p] of pages.entries()){
      assert.deepEqual(states[i],states[0]);
      assert(await p.evaluate(seed=>activeRoom.phase==='fight' && activeRoom.round===seed &&
        !activeRoom.holding && matchSample===beforeLoss && !document.querySelector('#arena').hidden,round));
    }
    assert.equal(await returning.evaluate(()=>activeRoom.id),3);
    // Finish the four-player fight with ordinary movement, then vote from the actual scorecards.
    assert((await Promise.all(pages.map(p=>p.evaluate(()=>matchSample.known.crowdHits && matchSample.world.crowdHits)))).every(Boolean));
    const runners=pages.slice(1);
    for(const p of pages)await p.evaluate(()=>{window.firstMatch=matchSample;});
    // Each new lift can now put the runner on either side of Fern. Running all
    // three to the right can pin a runner against her on the short left lift.
    async function runOut(p,index){
      for(let life=3;life>0;life--){
        const side=await p.evaluate(i=>{
          const {dogs,end}=matchSample.known;
          if(end!==null || !dogs[i].stocks)return 0;
          return dogs[i].x<dogs[0].x?-1:1;
        },index);
        if(!side)return;
        const key=side<0?keys.left:keys.right;
        await p.keyboard.down(key);
        try{
          await p.waitForFunction(([i,n])=>{
            const {dogs,end}=matchSample.known;
            return end!==null || dogs[i].stocks<n;
          },[index,life],{timeout:22000});
        }finally{await p.keyboard.up(key);}
        if(life>1)await p.waitForFunction(i=>{
          const {dogs,end}=matchSample.known;
          return end!==null || dogs[i].stockLift?.ready;
        },index);
      }
    }
    await Promise.all([...runners.map((p,i)=>runOut(p,i+1)),
      ...pages.map(p=>p.locator('#result[open] #rematch:enabled').waitFor({timeout:55000}))]);
    const boards=await Promise.all(pages.map(p=>p.locator('#standings tbody').innerText().then(text=>text.replace('You · ',''))));assert(boards.every(b=>b===boards[0]));
    await pages[3].locator('#rematch').click();await host.getByText('1 of 4 ready to play again',{exact:true}).waitFor();
    await pages[3].locator('#rematch').click();await host.getByText('0 of 4 ready to play again',{exact:true}).waitFor();
    await host.locator('#rematch').click();
    await pages[3].locator('#next-stage').click();await pages[3].locator('[data-vote=wharf]').tap();
    await host.waitForFunction(()=>document.querySelector('#rematch-state').textContent.includes('Saltwind Wharf') &&
      document.querySelector('#rematch').getAttribute('aria-pressed')==='false');
    assert(await host.locator('#result[open]').isVisible());
    await host.locator('#next-stage').click();assert.match(await host.locator('[data-vote=wharf] small').innerText(),/P4/);
    await host.locator('[data-vote=wharf]').click();
    for(const p of pages.slice(0,3))await p.locator('#rematch').click();
    await pages[3].waitForFunction(()=>document.querySelector('#rematch-state').textContent.endsWith('Waiting for Tester 4…'));
    await host.locator('#review-result').click();
    assert.match(await host.locator('#review-room').innerText(),/Waiting for Tester 4/);
    await pages[3].screenshot({path:'pack-rematch-phone.png'});
    await pages[3].locator('#rematch').click();
    await Promise.all(pages.map(p=>p.waitForFunction(()=>matchSample!==firstMatch && matchSample.known.matchFrames>=2)));
    for(const p of pages){
      assert(await p.locator('#stock-review').isHidden());assert.equal(await p.locator('#arena #touch').count(),1);
      assert(await p.locator('#result').isHidden());assert.equal(await p.locator('#stage-title').innerText(),'Saltwind Wharf');
      assert(await p.evaluate(()=>matchSample.known.dogs.every(f=>f.stocks===3 && f.damage===0) &&
        matchSample.known.seats.every((s,i)=>s.name===firstMatch.known.seats[i].name && s.dog===firstMatch.known.seats[i].dog)));
    }
    for(const p of pages)await p.waitForFunction(()=>matchSample.known.terrain[2].x1>588 && matchSample.known.terrain[3].x1<904);
    const tag=await pages[3].evaluate(()=>window.youTag);
    assert(tag && tag.size>=11.9 && tag.left>=0 && tag.right<=tag.width,'Local fighter tag stays legible in the phone shot');
    await pages[3].screenshot({path:'pack-runback-phone.png'});
    await Promise.all([host.keyboard.down(keys.left),pages[1].keyboard.down(keys.right)]);
    try{
      await host.waitForFunction(()=>matchSample.known.dogs[0].run && matchSample.known.dogs[1].run);
      await Promise.all([host,pages[1]].map(p=>p.keyboard.press(keys.attack)));
      await Promise.all(pages.map(p=>p.waitForFunction(()=>window.runbackAttacks?.has('fernHurdle') && runbackAttacks.has('otisHeelBrake'))));
    }finally{await Promise.all([host.keyboard.up(keys.left),pages[1].keyboard.up(keys.right)]);}
    await pages[2].locator('#fight-menu').click();await pages[2].locator('#exit').click();await host.waitForFunction(()=>!document.querySelector('#select').hidden && document.querySelectorAll('#seats li').length===3);
    await pages[1].locator('#leave').click();await host.waitForFunction(()=>document.querySelectorAll('#seats li').length===2);
    await pages[3].locator('#stage').click();
    assert.equal(await pages[3].locator('#stage-ballot [data-vote]').count(),12);
    const voter=pages[3];
    assert.equal(await voter.locator('[data-vote=random-duel] .draw-scope').textContent(),'5 duel maps');
    assert.equal(await voter.locator('[data-vote=random] .draw-scope').textContent(),'10 arenas');
    assert(await voter.locator('#stage-cards').evaluate(grid=>{
      const choice=grid.querySelector('[data-vote][aria-pressed="true"]') || grid.querySelector('[data-vote=random]');
      return document.activeElement===choice;
    }));
    await voter.locator('[data-filter=large]').click();
    assert.equal(await voter.locator('.stage-grid[data-family=large] button:visible').count(),5);
    assert(await voter.locator('[data-vote=canal]').isHidden());
    await voter.locator('[data-vote=wharf]').click();await host.waitForFunction(()=>document.querySelector('#vote-summary').textContent.includes('Saltwind Wharf'));
    await voter.locator('#stage').click();assert(await voter.locator('[data-vote=wharf]').isVisible());
    await voter.locator('[data-filter=duel]').click();
    assert.equal(await voter.locator('.stage-grid[data-family=duel] button:visible').count(),5);
    await voter.locator('[data-vote=random-duel]').click();
    await host.waitForFunction(()=>document.querySelector('#vote-summary').textContent.includes('Random duel stage'));
    await host.locator('#stage').click();assert.equal(await host.locator('[data-vote=random-duel] .voter-pins').innerText(),'P2');
    await host.keyboard.press('Escape');await pages[3].locator('#stage').click();
    assert.equal(await pages[3].locator('[data-vote=random-duel] .voter-pins').innerText(),'You');
    await pages[3].screenshot({path:'pack-duel-ballot-phone.png'});
    await pages[3].locator('[data-vote=canal]').click();
    await host.waitForFunction(()=>document.querySelector('#vote-summary').textContent.includes('Canal Lock'));
    await host.locator('#stage').click();await host.keyboard.press('Escape');assert(await host.locator('#stage').evaluate(b=>document.activeElement===b));
    await pages[3].locator('[data-dog=fern]').click();
    for(const p of [host,pages[3]])await p.waitForFunction(()=>document.querySelectorAll('#seats li')[1]?.textContent.includes('Tester 4 · Fern'));
    await pages[3].waitForFunction(()=>document.querySelector('[data-dog=fern] img').src===DogArt.portrait('fern',1) && document.querySelector('#breed').textContent.includes('Rose'));
    await host.locator('#ready').click();await host.waitForFunction(()=>window.matchSample?.count===2 && matchSample.confirmed>5,{},{timeout:19000});
    for(const p of [host,pages[3]])await p.waitForFunction(()=>window.matchSample?.known.stage==='canal'&&matchSample.known.terrain.length===2);
    for(const p of [host,pages[3]])assert(await p.locator('#hud .fighter-mug img').evaluateAll(imgs=>imgs.every((img,i)=>img.src===DogArt.portrait('fern',i))));
    await pages[3].waitForFunction(()=>matchSample.known.matchFrames>65);
    await pages[3].waitForFunction(()=>window.followedSeat==='P2');
    await pages[3].screenshot({path:'pack-mirror-online.png'});
    await host.keyboard.down(keys.left);
    try{await Promise.all([host,pages[3]].map(p=>p.locator('#result[open] #standings').waitFor({timeout:65000})));}
    finally{await host.keyboard.up(keys.left);}
    const results=await Promise.all([host,pages[3]].map(p=>p.locator('#standings tbody').innerText().then(text=>text.replace('You · ',''))));
    assert.equal(results[0],results[1]);assert.match(results[0],/Tester 4/);
    assert.deepEqual(await host.locator('#standings tbody tr td:last-child').allTextContents(),['0','3']);
    const duel=[host,pages[3]];
    const capture=p=>p.evaluate(()=>[matchSample.known.matchFrames,matchSample.known.end,matchSample.known.dogs.map(f=>[f.stocks,f.damage]),matchSample.known.random.state]);
    const original=await capture(host);
    await Promise.all(duel.map(p=>p.locator('#review-result').click()));
    for(const [i,p] of duel.entries()){
      assert.equal(await p.locator('#review-try').innerText(),'Play as Tester '+(i?4:1));
      assert.equal(await p.locator('#review-title').innerText(),'Match finish');
      assert(await p.locator('#review-switch').isHidden());
    }
    assert.equal(await host.locator('#review-contact').innerText(),await pages[3].locator('#review-contact').innerText());
    await pages[3].locator('#review-try').tap();
    const takeover=await pages[3].evaluate(()=>({title:document.querySelector('#review-title').textContent,
      state:document.querySelector('#review-state').textContent,count:document.querySelector('#review-count').textContent,
      touch:!document.querySelector('#touch').hidden,coarse:matchMedia('(pointer:coarse)').matches}));
    assert(takeover.title==='Your turn · Tester 4' && takeover.touch,JSON.stringify(takeover));
    await pages[3].locator('#stock-review #touch [data-key=jump]').waitFor();
    await pages[3].waitForFunction(()=>document.querySelector('#review-state').textContent==='Playing as Tester 4');
    await pages[3].locator('#stock-review #touch [data-key=jump]').tap();
    await pages[3].locator('#review-close').tap();
    await pages[3].locator('#rematch').click();
    await host.waitForFunction(()=>document.querySelector('#review-room').textContent.includes('Waiting for Tester 1'));
    await host.locator('#review-watch').click();
    await host.waitForFunction(()=>document.querySelector('#review-state').textContent==='End of the recorded stock.');
    assert.deepEqual(await capture(host),original);assert.deepEqual(await capture(pages[3]),original);
    await host.keyboard.press('Escape');
    await pages[3].locator('#rematch').click();
    await host.waitForFunction(()=>document.querySelector('#rematch-state').textContent.includes('0 of 2'));

    await host.locator('#rematch').click();
    await pages[3].waitForFunction(()=>document.querySelector('#rematch-state').textContent.includes('Waiting for Tester 4'));
    await pages[3].locator('#next-stage').click();assert.equal(await pages[3].locator('#stage-ballot [data-vote]').count(),12);
    await pages[3].locator('[data-vote=random-duel]').tap();
    await host.waitForFunction(()=>document.querySelector('#rematch-state').textContent.includes('Random duel stage') &&
      document.querySelector('#rematch').getAttribute('aria-pressed')==='false');
    await host.locator('#next-stage').click();
    await pages[3].locator('#again').click();
    for(const p of [host,pages[3]]){
      await p.locator('#stage-ballot').waitFor({state:'hidden'});
      await p.locator('#stage').waitFor();assert.equal(await p.locator('#address').innerText(),code);
      assert.equal(await p.locator('#seats li[data-ready=true]').count(),0);
      assert.match(await p.locator('#status').innerText(),/Tester 4 returned to fighter select/);
    }
    const p=pages[2];await p.goto(root+'pack.html?story');await p.locator('#take-call').click();
    await p.locator('#film[open]').waitFor();await p.screenshot({path:'pack-story.png'});await p.locator('#roll').click();
    await p.waitForFunction(()=>document.querySelector('#hud').textContent.includes('Clover'));await p.keyboard.press('j');await p.locator('#fight-menu').click();await p.locator('#exit').click();
    await p.goto(root+'pack.html?solo');
    await p.evaluate(()=>{
      const update=YardScore.Player.prototype.update;
      YardScore.Player.prototype.update=function(...args){window.soundtrack=this;return update.apply(this,args);};
    });
    const full=await p.evaluate(()=>document.fullscreenEnabled);
    if(full){
      await p.locator('#select-full').click();
      await p.waitForFunction(()=>!!document.fullscreenElement);
    }
    await p.locator('[data-dog=otis]').click();await p.locator('#rival').selectOption('fern');await p.locator('#spar').click();
    assert.match(await p.locator('#hud').innerText(),/Tester 3 · Otis/);
    await p.waitForFunction(()=>window.soundtrack?.bus && soundtrack.step>0);
    await p.locator('#fight-menu').click();
    await p.waitForFunction(()=>!soundtrack.bus);
    await p.locator('#fight-music').click();
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('dog-fight-3.config')).musicVolume),0);
    if(full){
      await p.locator('#fight-full').click();
      await p.waitForFunction(()=>!document.fullscreenElement);
    }
    await p.locator('#fight-music').click();await p.locator('#resume').click();
    await p.waitForFunction(()=>!!soundtrack.bus);
    await p.locator('#fight-menu').click();await p.locator('#exit').click();
    await p.waitForFunction(()=>!soundtrack.bus);
    if(!live && !process.argv.includes('--cloud')){
      const a=pages[0],b=pages[1];await Promise.all([a,b].map(p=>p.goto(root+'pack.html')));
      await a.locator('#quick').click();await a.locator('#address').waitFor();await b.locator('#quick').click();
      await a.waitForFunction(()=>document.querySelectorAll('#seats li').length===2);
      assert(await a.locator('#arena').isHidden());
      for(const p of [a,b]){await p.locator('#stage').click();await p.locator('[data-vote=random-duel]').click();}
      await b.locator('#ready').click();await a.locator('#ready').click();
      await Promise.all([a,b].map(p=>p.locator('#hud div').first().waitFor()));
      assert.equal(await a.locator('#stage-title').innerText(),await b.locator('#stage-title').innerText());
      assert(await a.evaluate(()=>Object.values(DogFight.arenas).some(s=>s.name===document.querySelector('#stage-title').textContent)));
      await a.goto(root+'pack.html');await a.locator('#code').fill(root+'#room/ABC234');await a.locator('#join').click();
      await a.locator('#online-join').waitFor();assert.equal(await a.locator('#online-code').inputValue(),'ABC234');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
