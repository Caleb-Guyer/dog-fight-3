const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const {lastStockPractice}=require('./cup-relay.js');

async function reopenSavedRound(browser,game){
  const context=await browser.newContext({offline:true});
  const errors=[];
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  context.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Offline save requested '+r.url());});
  async function open(url){
    const page=await context.newPage();
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await page.goto(url);
    await page.waitForFunction(()=>!!window.DogFightView);
    await page.evaluate(()=>{
      const view=DogFightView.FightView.prototype,draw=view.draw;
      view.draw=function(canvas,w,...args){window.cupFight=w;return draw.call(this,canvas,w,...args);};
    });
    return page;
  }
  const moment=page=>page.evaluate(()=>[cupFight.matchFrames,cupFight.clockFrames,cupFight.random.state,
    cupFight.dogs.map(f=>[f.kind,f.x,f.y,f.damage,f.stocks])]);
  try{
    const first=await open(game+'#arcade/pip');
    await first.locator('[data-do=cup-start]').click();await first.locator('#pause').waitFor();
    await first.clock.runFor(2650);await first.keyboard.down('d');await first.clock.runFor(450);await first.keyboard.up('d');
    await first.locator('#pause').click();const before=await moment(first);
    assert(before[0]>0);
    await first.locator('#cup-pause-tools summary').click();await first.locator('[data-do=cup-save]').click();
    await first.locator('#home-continue[data-save=pip]').waitFor();await first.close();
    const next=await open(game);
    await next.locator('#home-continue[data-save=pip]').click();
    await next.getByRole('heading',{name:'Arcade Cup paused'}).waitFor();
    assert.deepEqual(await moment(next),before);
    await next.locator('[data-do=resume]').click();await next.clock.runFor(180);
    assert((await moment(next))[0]>before[0]);
    assert.deepEqual(errors,[]);
    const loaded=await next.evaluate(async()=>{
      try{return (await document.fonts.load('20px "Brawl Pixel"','PIP'))[0]?.status;}catch(e){return e.message;}
    });
    assert.equal(loaded,'loaded','The local build must display its arcade font');
  }finally{await context.close();}
}

(async()=>{
  const launcher=pathToFileURL(process.argv[2]).href;
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    await lastStockPractice(browser,'keyboard',launcher);
    console.log('::notice::Extracted launcher completed fighter select, loss, win and round two offline.');
    await reopenSavedRound(browser,new URL('docs/index.html',launcher).href);
    console.log('::notice::Reopened a saved Cup at the same frame from the local file. The pixel font loaded offline.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
