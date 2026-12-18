'use strict';
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core');
async function check(browser,pad){
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  page.setDefaultTimeout(9000);
  const errors=[],path=[];let describe;
  try{
    page.on('pageerror',e=>errors.push(e.message));
    if(pad)await page.addInitScript(()=>{
      const virtual=window.virtual={id:'Standard',mapping:'standard',index:0,connected:true,axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[virtual]});
    });
    await page.clock.install({time:new Date('2031-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-01-01T00:00:05Z'));
    const advance=t=>page.clock.runFor(t);
    describe=()=>page.evaluate(()=>{const a=document.activeElement;
      return [document.querySelector('dialog[open]')?.dataset.view||'outside',a.id||a.dataset.do||a.tagName,a.dataset.latestFall,a.getBoundingClientRect().top];});
    const press=async(n,down)=>{await page.evaluate(([n,down])=>{virtual.buttons[n]={pressed:down,value:+down};},[n,down]);await advance(48);};
    const tap=async(n,key)=>{if(pad){await press(n,true);await press(n,false);}else{await page.keyboard.press(key);await advance(48);}path.push(await describe());};
    const seek=async(selector,direction=13,reverse=false)=>{
      for(let i=0;i<58;i++){
        if(await page.evaluate(s=>document.activeElement.matches(s),selector))return;
        await tap(direction,reverse?'Shift+Tab':'Tab');
      }
      throw Error('Could not reach '+selector);
    };
    await page.goto('http://127.0.0.1:8080/#solo');
    await page.locator('#lobby #start').waitFor();
    if(!pad)await seek('#start');
    await tap(9,'Enter');await page.locator('#match').waitFor();
    await advance(2850);await tap(9,'p');
    await page.locator('#dialog[data-view=pause][open]').waitFor();
    await tap(1,'Escape');assert(!await page.locator('#dialog').isVisible());
    await advance(2600);
    if(pad)await press(14,true);else await page.keyboard.down('a');
    for(let n=0;n<90&&!await page.locator('#dialog[open]').count();n++)await advance(500);
    if(pad)await press(14,false);else await page.keyboard.up('a');
    await advance(1300);
    await page.locator('[data-do=rematch]:focus').waitFor();
    assert.equal(await page.locator('[data-latest-fall="0"] .final-score').innerText(),'0');
    if(pad){
      await tap(12); // Watch finish, above the rematch controls.
      if(!await page.locator('[data-latest-fall]:focus').count())await tap(15); // Scorecard on the right.
      await page.locator('[data-latest-fall]:focus').waitFor();
    }else await seek('[data-latest-fall]',12,true);
    const lost=await page.evaluate(()=>document.activeElement.dataset.latestFall);
    await tap(0,'Enter');await page.locator('[data-do=clip-back]').waitFor();
    assert.equal(await page.locator('#dialog-title').textContent(),'KO replay');
    await advance(400);await tap(1,'Escape');
    await page.locator('[data-latest-fall="'+lost+'"]:focus').waitFor();
    if(pad){
      await tap(14);await tap(13);
      if(!await page.locator('[data-do=rematch]:focus').count())await tap(14);
      await page.locator('[data-do=rematch]:focus').waitFor();
    }else await seek('[data-do=rematch]');
    await tap(0,'Enter');
    await advance(2800);assert(await page.locator('#match').isVisible());
    assert(!await page.locator('#dialog').isVisible());
    assert.deepEqual(errors,[]);console.log('::notice::'+(pad?'Pad':'Keyboard')+' solo to pause to loss to replay and rematch. '+path.length+' menu actions');
  }catch(err){console.log('Journey failed '+JSON.stringify({pad,path:path.slice(-12),now:await describe(),errors}));throw err;}
  finally{await page.close();}
}
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const done=await Promise.allSettled([check(b,false),check(b,true)]);
    for(const r of done)if(r.status==='rejected')console.error(r.reason);
    assert(done.every(r=>r.status==='fulfilled'));
    for(const device of ['keyboard','pad'])await require('./stock-review.js').stockReview(b,'http://127.0.0.1:8080/',device,true);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
