'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const {player}=require('./clean-adventure');
const {playCourse}=require('./first-fight');
async function graduate({page,hold,press}){
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dog-fight-3.school')));
  const title=()=>page.locator('#dialog-title').textContent();
  page.setDefaultTimeout(12000);
  try{
    // The real stock counter and loss breakdown must drive which review is offered.
    await hold(['left']);
    for(let n=0;n<45&&!(await page.locator('.school-result').isVisible());n++)await page.clock.runFor(1500);
    await hold([]);
    assert.equal(await title(),'First fight finished');
    const loss=await saved();
    assert(loss.firstFightDone&&!loss.firstFightWon);
    assert.equal(loss.rematch.id,'return');
    await page.reload();
    assert.match(await page.locator('#home-continue').textContent(),/Rematch practice/);
    await press('home-continue');
    assert.equal(await page.locator('#school-title').textContent(),'Get back onstage');
    await hold(['up','special'],80);await hold(['right'],1650);await hold([]);
    assert.equal(await page.locator('#school-coach').getAttribute('data-state'),'passed');
    await page.reload();
    assert.match(await page.locator('#home-continue').textContent(),/Rematch Brisket/);
    await page.evaluate(player,true);
    await press('home-continue');
    let state;
    for(let n=0;n<84;n++){
      await page.clock.runFor(3000);
      state=await page.evaluate(()=>firstState());
      if(state&&state.end!==null)break;
    }
    console.log('::notice::'+JSON.stringify({lessons:loss.passed.length,lesson:loss.rematch.id,rematch:state}));
    assert.equal(state.end,0);assert.equal(state.stocks[1],0);
    await page.clock.runFor(1600);
    assert.equal(await title(),'First fight won!');
    await page.reload();
    const win=await saved();
    assert(win.firstFightWon&&!win.rematch);
    assert.equal(win.passed.length,10);
    assert(await page.locator('#school-welcome').isHidden());
    assert(await page.locator('#home-continue').isHidden());
  }catch(e){
    console.error(await title(),await saved(),await page.evaluate(()=>window.firstState?.()));
    throw e;
  }
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{await playCourse(browser,false,graduate);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
