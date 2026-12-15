const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const path=require('node:path');
if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux playtest runner.');
const {chromium}=require('playwright-core'),root='http://127.0.0.1:8080/';
async function play(browser,mobile){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const press=s=>mobile?page.locator(s).tap():page.locator(s).click();
  const lock=i=>'[data-seat="'+i+'"] [data-action=lock]';
  const snapshot=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('dog-fight-3.tournament.1')));
  async function start(){
    await press('#tourney-play');
    for(let n=0;n<2;n++)for(const i of [0,1])await press(lock(i));
    await press('#couch-start');
  }
  async function fall(until,key='a'){
    await page.keyboard.down(key);
    try{for(let i=0;i<17 && !await page.locator(until).isVisible();i++)await page.clock.runFor(1000);}
    finally{await page.keyboard.up(key);}
    assert(await page.locator(until).isVisible(),until);
  }
  async function winSet(){
    const before=(await snapshot()).results;
    await fall('[data-do=set-pick]');assert.deepEqual((await snapshot()).results,before);
    await press('[data-do=set-pick]');await press(lock(1));await press(lock(0));await press(lock(0));
    await fall('#rotation-handoff');
  }
  async function reopen(){
    await page.goto(root+'?bracket-return');
    const home=page.locator('#home-continue[data-save=tournament]');
    await home.waitFor({state:'visible'});
    assert.match(await home.innerText(),/Local tournament/);await press('#home-continue');
    // Continue loads the tournament panel on demand. Wait for its current row
    // before reading the two score cells, even on a cold cache.
    await page.locator('.bracket-match[aria-current]').waitFor({state:'visible'});
  }
  async function watchOpening(){
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(){
        if(!window.tourneyOpening && this.mode==='local'){
          window.tourneyOpening=[this.stage,this.form,this.random.state,this.clockFrames,this.dogs.map((d,i)=>
            [d.kind,this.coatFor(i),d.x,d.y,d.damage,d.stocks])];
        }
        return step.apply(this,arguments);
      };
    });
    await page.clock.runFor(3100);
    const result=await page.evaluate(()=>window.tourneyOpening);assert(result);return result;
  }
  async function resumeFinal(){
    await fall('[data-do=set-pick]');
    await press('[data-do=rotation]');assert.equal(await page.locator('#tourney-play').textContent(),'Counterpick for game 2');
    await reopen();
    assert.deepEqual(await page.locator('.bracket-match[aria-current] b').allTextContents(),['0','1']);
    await press('#tourney-play');assert.match(await page.locator('#couch-phase').textContent(),/P1/);
    assert.equal(await page.locator('#couch-back').textContent(),'Back to bracket');
    await press('#couch-back');await press('#tourney-play');
    assert(await page.locator('[data-seat="1"] [data-action=next]').isDisabled());
    await press('[data-seat="0"] [data-action=next]');await press('[data-seat="0"] [data-action=coat]');
    await press(lock(0));await press('[data-seat="0"] [data-action=next]');await press(lock(1));await press(lock(0));
    assert.equal(await page.locator('#match-set').textContent(),'Game 2 · 0–1');
    const opening=await snapshot();assert.equal(opening.progress.games.length,2);
    const firstFrame=await watchOpening();await reopen();
    assert.equal(await page.locator('#tourney-play').textContent(),'Restart game 2');
    await press('#tourney-play');
    await page.locator('#match-set').waitFor({state:'visible'});
    assert.equal(await page.locator('#match-set').textContent(),'Game 2 · 0–1');
    const restored=await snapshot();assert.deepEqual(restored.progress,opening.progress);assert.deepEqual(restored.players,opening.players);
    assert.deepEqual(await watchOpening(),firstFrame);
    await fall('[data-do=set-pick]','ArrowRight');await reopen();
    assert.deepEqual(await page.locator('.bracket-match[aria-current] b').allTextContents(),['1','1']);
    await press('#tourney-play');assert.match(await page.locator('#couch-phase').textContent(),/P2/);
    assert(await page.locator('[data-seat="0"] [data-action=next]').isDisabled());
    await press(lock(0));await press(lock(1));await press(lock(1));
    assert.equal(await page.locator('#match-set').textContent(),'Game 3 · 1–1');
    await fall('#rotation-handoff');
    await press('[data-do=match-card]');
    for(const i of [0,1,2]){await press('[data-card-game="'+i+'"]');assert.match(await page.locator('.card-stage').textContent(),new RegExp('Game '+(i+1)));}
    await press('[data-do=card-back]');
    assert.deepEqual((await snapshot()).results,[[0,2],[1,2]]);
  }
  try{
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    if(!mobile)await page.addInitScript(()=>{
      window.bracketPad={id:'Shared pad',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[bracketPad]});
    });
    await page.goto(root+'#local/rules/stock/1/0/single/flat/off');await press('#rules-use');
    if(!mobile)await page.route('**/tournament.js*',r=>r.abort(),{times:1});
    await press('#lobby-more');await press('#tournament');if(!mobile)await press('#dispatch-load-retry');
    for(let i=4;i<8;i++)await press('#tourney-add');
    assert(await page.locator('#tourney-add').isDisabled());
    assert.equal(await page.locator('#tourney-grid section').count(),3);
    const count=mobile?2:3;
    while(await page.locator('#tourney-roster input').count()>count)await page.locator('#tourney-roster li:last-child button').click();
    for(const [i,name] of ['Maple','Ash <3','Clover Club'].slice(0,count).entries())await page.locator('#tourney-roster input').nth(i).fill(name);
    if(!mobile)await press('#tourney-format');
    if(mobile)await press('#tourney-play');
    else{
      await page.locator('#tourney-play').focus();
      await page.evaluate(()=>{bracketPad.buttons[0]={pressed:true,value:1};});await page.clock.runFor(100);
      await page.evaluate(()=>{bracketPad.buttons[0]={pressed:false,value:0};});await page.clock.runFor(100);
    }
    assert.equal(await page.locator('#tourney-roster').count(),0);
    assert.match(await page.locator('#tourney-rules').textContent(),/1 stock · No clock/);
    await press('#tourney-play');await press('#couch-back');assert(await page.locator('#tourney-grid').isVisible());
    await start();
    if(!mobile){
      assert.match(await page.locator('#match-mode').textContent(),/Semifinal 2 · P1 Ash <3 \/ P2 Clover Club/);
      await winSet();
      assert.match(await page.locator('#rotation-handoff').textContent(),/Clover Club advances/);
      await press('[data-do=match-card]');await press('[data-do=card-back]');
      assert.deepEqual((await snapshot()).results,[[0,2]]);
      await page.goto(root+'?resume#local/tournament');
      assert.match(await page.locator('#tourney-call').textContent(),/Final · Maple vs. Clover Club/);
      await start();await resumeFinal();
    }else await fall('#rotation-handoff');
    await press('[data-do=rotation]');
    const champion=mobile?'Ash <3':'Clover Club';
    assert.equal(await page.locator('#tourney-call strong').textContent(),champion+' wins the tournament!');
    assert.equal(await page.locator('#tourney-grid [aria-current]').count(),0);
    assert(await page.locator('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(mobile)assert(await page.locator('.bracket-match').evaluate(el=>el.offsetWidth>=el.parentElement.clientWidth-2));
    assert.equal(await page.locator('#tourney-status').textContent(),'Results saved in this tab.');
    await page.locator('#dialog').screenshot({path:path.join(process.env.RUNNER_TEMP,'bracket-'+(mobile?'phone':'desktop')+'.png')});
    const completed=await snapshot();await page.goto(root+'?champion#local/tournament');
    await page.locator('#tourney-end').waitFor();
    assert.deepEqual(await snapshot(),completed);
    await press('#tourney-end');assert.equal(await page.locator('#tourney-roster input').count(),4);
    await press('#tourney-back');await press('#winner-stays');
    assert.match(await page.locator('#rotation-play').textContent(),/Bout 1/);
    if(mobile){
      await page.goto(root+'?touch-set#local/tournament');
      await press('#tourney-format');await press('#tourney-play');await start();
      await fall('[data-do=set-pick]');await reopen();
      assert.equal(await page.locator('#tourney-play').textContent(),'Counterpick for game 2');
      assert(await page.locator('#dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await press('#tourney-play');await press(lock(1));await press(lock(0));await press(lock(0));
      assert.equal(await page.locator('#match-set').textContent(),'Game 2 · 0–1');
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{await play(browser,false);await play(browser,true);}finally{await browser.close();}
})().catch(e=>{console.error(e);console.log('::error::'+e.stack.replaceAll('\n','%0A'));process.exitCode=1;});
