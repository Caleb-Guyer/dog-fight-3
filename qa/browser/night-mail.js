const assert=require('node:assert/strict');
if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')
  throw Error('Browser playtests run on hosted Linux only.');
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const root='http://127.0.0.1:8080/';
const yard='dog-fight-3.last-dispatch.v1', night='dog-fight-3.night-mail.v1';
async function delayedSelect(browser,mobile){
  const page=await browser.newPage({viewport:mobile?{width:360,height:700}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  let release;const gate=new Promise(resolve=>{release=resolve;});
  const press=sel=>mobile?page.locator(sel).tap():page.locator(sel).click();
  await page.addInitScript(()=>{
    window.ballots=0;
    const show=HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal=function(){
      if(this.id==='stage-ballot')window.ballots++;
      return show.call(this);
    };
  });
  await page.route('**/pack-play.js*',async route=>{await gate;await route.continue();},{times:1});
  await page.goto(root+'pack.html?local',{waitUntil:'commit'});
  await page.locator('#opening-start').waitFor();
  await page.locator('#switch-mode').waitFor({state:'attached'});
  assert(await page.locator('#switch-mode').isHidden());
  if(mobile)await press('#opening-start');else await page.keyboard.press('Enter');
  assert(await page.locator('#opening-start').isDisabled());
  release();
  await page.locator('#stage-ballot[open]').waitFor();
  assert.equal(await page.evaluate(()=>window.ballots),1);
  assert.equal(await page.locator('#select:not([inert]) #switch-mode').getAttribute('href'),'./index.html#local');
  await page.keyboard.press('Escape');
  await press('#couch-slots [data-slot="2"]');
  await page.locator('#couch-source').selectOption('cpu');
  await press('[data-dog=clover]');
  await page.locator('#couch-level').selectOption('rival');
  await page.locator('#couch-stocks').selectOption('5');
  await page.locator('#couch-clock').selectOption('3');
  await press('#control-link');
  await page.locator('#dialog[open][data-view=bindings]').waitFor();
  if(mobile)await press('#dialog-close');else await page.keyboard.press('Escape');
  await page.locator('#couch-start').waitFor();
  await page.waitForFunction(()=>document.activeElement.id==='control-link');
  assert.equal(await page.locator('#couch-level').inputValue(),'rival');
  assert.equal(await page.locator('#couch-stocks').inputValue(),'5');
  assert.equal(await page.locator('#couch-clock').inputValue(),'3');
  assert.match(await page.locator('#couch-slots [data-slot="2"]').textContent(),/Clover/i);
  await page.route('**/pack-play.js*',route=>route.abort(),{times:1});
  await page.goto(root+'pack.html?local');
  assert.equal(await page.locator('#opening-start').textContent(),'Retry');
  assert.equal(await page.evaluate(()=>document.querySelector('#select').inert),true);
  await press('#opening-start');await page.locator('#couch-start').waitFor();
  await press('#couch-start');await page.locator('#stage-ballot[open]').waitFor();
  await page.route('**/pack-score.js*',route=>route.abort(),{times:1});
  await page.goto(root+'pack.html?local');
  await press('#couch-start');await press('[data-vote=picnic]');
  await page.locator('#fight-menu').waitFor();
  assert.deepEqual(errors,[]);await page.close();
}
async function story(browser,mobile){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:2304,height:960},
    hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log('::error::'+e.stack.replaceAll('\n','%0A'));});
  const act=async sel=>{
    const control=page.locator(sel);
    await control.waitFor({state:'visible'});
    if(mobile)await control.tap();
    else { await control.focus(); await page.keyboard.press('Enter'); }
  };
  const get=sel=>page.locator(sel).textContent();
  const visible=sel=>page.locator(sel).first().waitFor({state:'visible'});
  await page.goto(root+'#adventure');
  await visible('#route-stops button');
  assert.equal(await page.locator('#route-switch').isVisible(),false);
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({version:2,started:true,complete:true,room:4,stamps:31,pending:'ending'})),yard);
  await page.reload();
  if(mobile){
    await page.route('**/film-ending.js*',r=>r.abort(),{times:1});
    await act('#dispatch-start');
    await page.waitForFunction(()=>document.querySelector('#story-next').textContent==='Retry cutscene');
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).pending,yard),'ending');
    await act('#story-next');
    await page.waitForFunction(()=>window.DispatchFilms?.ending&&!document.querySelector('#film-pause').disabled);
    await act('#story-skip');
  }
  else{
    // The film may arrive after a keyboard player has chosen Skip.
    let release;const held=new Promise(resolve=>{release=resolve;});
    await page.route('**/film-ending.js*',async r=>{await held;await r.continue();},{times:1});
    await act('#dispatch-start');await page.locator('#story-skip').focus();release();
    await page.waitForFunction(()=>!document.querySelector('#story-next').disabled);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'story-skip');
    await page.keyboard.press('Enter');
  }
  await act('#next-chapter');
  assert.equal(await get('#route-runner-name'),'Clover');assert.equal(await page.locator('#route-stops button').count(),2);
  await act('#dispatch-start');
  await page.waitForFunction(()=>window.DispatchFilms?.nightmail && !document.querySelector('#film-pause').disabled);
  const still=()=>page.locator('#story-cover').evaluate(c=>c.toDataURL());
  const departure=await still();
  await act('#story-next');assert.notEqual(await still(),departure);
  await act('#story-next');await visible('#dispatch-hud');
  assert.equal(await get('#runner-name'),'Clover');
  assert.equal(await get('#match-stage'),'Night Mail Roof');
  await page.evaluate(()=>{
    const step=DispatchRun.prototype.step;
    DispatchRun.prototype.step=function(dt,input){
      window.activeRun=this;
      if(window.rail){
        const f=this.dogs[0];
        window.restoreRail??={x:f.x,y:f.y,ground:f.ground,jumps:f.jumps};
        Object.assign(f,{x:this.terrain[0].x1-148,y:this.terrain[0].y+17,ground:-1,jumps:0});
        return;
      }
      if(window.restoreRail){Object.assign(this.dogs[0],window.restoreRail);window.restoreRail=null;}
      if(input.x)window.steered=true;
      if(window.trimWave && this.wave===0){this.knockouts(this.foes.filter(e=>!e.f.absent).map(e=>e.f));window.trimWave=false;}
      if(window.clear && !this.finished && !this.clearDelay){
        const live=this.foes.filter(e=>!e.f.absent && e.f.stocks);
        if(live.length)this.knockouts(live.map(e=>e.f));
      }
      return step.call(this,dt,input);
    };
    window.rail=true;
  });
  await page.waitForFunction(()=>document.querySelector('#dispatch-objective').textContent.includes('Disc Sail'));
  assert.match(await get('#dispatch-objective'),mobile?/Up \+ Special/:/W \+ K/i);
  await page.evaluate(()=>{window.rail=false;window.trimWave=true;});
  await page.waitForFunction(()=>window.activeRun?.wave===1);
  if(!mobile){await page.keyboard.down('d');await page.waitForFunction(()=>window.steered);await page.keyboard.up('d');}
  await act('#pause');await act('[data-do=home]');await page.goto(root+'?resume');
  await visible('#home-continue');assert.match(await get('#home-continue'),/brake van/);
  await act('#home-continue');await visible('#dispatch-hud');
  assert.match(await get('#dispatch-objective'),/Wave 2/);
  await page.evaluate(()=>{
    const step=DispatchRun.prototype.step;
    DispatchRun.prototype.step=function(dt,input){
      if(!this.finished && !this.clearDelay && (this.roomIndex!==1 || this.foes[0].f.stocks>1 || window.finishSignal)){
        const live=this.foes.filter(e=>!e.f.absent && e.f.stocks);
        if(live.length)this.knockouts(live.map(e=>e.f));
      }
      return step.call(this,dt,input);
    };
  });
  await act('[data-next-stop="1"]');await visible('#dispatch-hud');
  assert.equal(await get('#machine-name'),'Noodle');
  await page.waitForFunction(()=>document.querySelector('#dispatch-objective').textContent.includes('bridge'));
  await page.waitForTimeout(1000);
  await page.screenshot({path:mobile?'adventure-credits-signal-phone.png':'adventure-credits-signal-wide.png'});
  await page.evaluate(()=>window.finishSignal=true);
  await page.waitForFunction(()=>window.DispatchFilms?.firstlight && document.querySelector('#story-title').textContent==='Two short rings' && !document.querySelector('#film-pause').disabled);
  const signal=await still();await act('#story-next');assert.notEqual(await still(),signal);
  assert.equal(await get('#story-speaker'),'Pip');
  await act('#story-next');assert.match(await get('#story-text'),/clocks down/);
  await act('#story-next');assert.match(await get('#story-text'),/Six on the dot/);
  const dawn=await still();
  await act('#story-next');assert.match(await get('#story-speaker'),/Credits/);
  assert.notEqual(await still(),dawn);assert.match(await get('#film-time'),/0:40/);
  await page.screenshot({path:mobile?'adventure-credits-phone.png':'adventure-credits-wide.png'});
  await act('#story-next');assert.equal(await get('#dialog-title'),'Adventure complete');await act('[data-do=close]');
  assert.match(await get('#route-marks'),/2 \/ 2/);
  await act('#route-films');assert.equal(await page.locator('[data-reel]:enabled').count(),2);
  await act('#dialog-close');await act('#route-switch');
  assert.equal(await get('#route-chapter'),'The Silent Yard');assert.match(await get('#route-marks'),/5 \/ 5/);
  assert.deepEqual(await page.evaluate(([a,b])=>[a,b].map(k=>JSON.parse(localStorage.getItem(k)).complete),[yard,night]),[true,true]);
  assert.deepEqual(errors,[]);await context.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true});
  try{for(const mobile of [false,true]){await story(browser,mobile);await delayedSelect(browser,mobile);}}finally{await browser.close();}
})().catch(e=>{console.error(e);console.log('::error::'+e.stack.replaceAll('\n','%0A'));process.exitCode=1;});
