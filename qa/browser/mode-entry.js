'use strict';
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core');
const root=process.argv.includes('--public')?'https://caleb-guyer.github.io/dog-fight-3/':'http://127.0.0.1:8080/';
async function check(browser,touch){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},isMobile:touch,hasTouch:touch});
  page.setDefaultTimeout(12500);
  const errors=[];page.on('pageerror',e=>errors.push(e.stack));
  const el=selector=>page.locator(selector);
  const choose=async selector=>{
    await el(selector).waitFor();
    if(touch)return el(selector).tap();
    await el(selector).press('Enter');
  };
  const setup=async()=>{
    await el('#roster [data-kind=fern]').waitFor();
    assert.deepEqual(await el('#slots .slot-name').allTextContents(),['Fern','Otis']);
    assert.match(await el('#cpu-level').textContent(),/Rival/);
    assert.match(await el('#rules-label').textContent(),/3 stocks/);
    assert.equal(await el('#stage-title').textContent(),'Canal Lock');
    assert(await el('#lobby-options').isHidden());
  };
  try{
    await page.goto(root);await choose('#welcome-dismiss');await choose('[data-enter-mode=solo]');
    await choose('#roster [data-kind=fern]');await choose('#slots [data-index="1"]');await choose('#roster [data-kind=otis]');
    await choose('#cpu-level');await choose('[data-cpu=rival]');
    await choose('#choose-stage');await choose('[data-stage=canal]');await choose('#arena-confirm');
    await setup();await page.goto(root+'#solo');await page.reload();await setup();
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(...args){
        window.started??=[this.stage,this.cpuLevel,this.dogs.map(f=>[f.kind,f.stocks])];
        return step.apply(this,args);
      };
    });
    await choose('#start');await page.waitForFunction(()=>window.started);
    assert.deepEqual(await page.evaluate(()=>started),['canal','rival',[['fern',3],['otis',3]]]);
    await choose('#pause');await choose('[data-do=lobby]');await setup();
    await page.goto(root+'?modes');await choose('[data-enter-mode=local]');
    await el('#select:not([inert]) #switch-mode').waitFor();assert.match(page.url(),/pack\.html\?local/);
    assert.match(await el('#switch-mode').textContent(),/Two-player/);
    assert.equal(await el('#switch-mode').getAttribute('href'),'./index.html#local');
    await choose('#switch-mode');await el('#pick-together').waitFor();assert.match(page.url(),/#local$/);
    await choose('#couch-battle');await el('#select:not([inert]) #switch-mode').waitFor();assert.match(page.url(),/pack\.html\?local/);
    await choose('#home');await choose('#home-online');await el('#select:not([inert]) #quick').waitFor();
    assert.match(await el('#network-note').textContent(),/2–4 players/);
    await choose('#duel');await el('#online-create').waitFor();assert.match(page.url(),/#online\/duel$/);
    await page.goBack();await el('#select:not([inert]) #quick').waitFor();
    await page.goto(root+'#online');await el('#select:not([inert]) #quick').waitFor();assert.match(page.url(),/pack\.html/);
    await page.goto(root+'#room/abc234');await el('#online-join').waitFor();
    assert.equal(await el('#online-code').inputValue(),'ABC234');
    assert.deepEqual(errors,[]);console.log('Verified Solo setup and multiplayer entrances',touch?'touch':'keyboard');
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{for(const touch of [false,true])await check(browser,touch);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
