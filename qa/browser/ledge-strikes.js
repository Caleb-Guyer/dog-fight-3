'use strict';
const assert=require('node:assert/strict');
async function ledgeStrike(browser,site,kind,device){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux for browser input.');
  const touch=device==='touch',pad=device==='controller';
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    if(pad)await page.addInitScript(()=>{
      const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{id:'Hosted pad',index:0,mapping:'standard',axes:[0,0,0,0],buttons}]});
      window.padAttack=on=>Object.assign(buttons[2],{pressed:on,value:Number(on)});
    });
    await page.clock.install({time:new Date('2031-02-01Z')});await page.clock.pauseAt(new Date('2031-02-01T00:00:02Z'));
    const enter=async selector=>touch?page.locator(selector).tap():page.locator(selector).press('Enter');
    await page.goto(site+'#moves/'+kind+'/ledge-attack');await page.locator('#move-arena').waitFor();
    assert.equal(await page.locator('#dialog-title').textContent(),kind==='fern'?'Rail Sweep':'Bell Hoist');
    await enter('#move-play');await page.clock.runFor(3400);
    assert.match(await page.locator('#move-caption').textContent(),/dealt .*%/);
    await enter('#move-edge');await enter('#move-guard');await enter('#move-play');await page.clock.runFor(3400);
    assert.match(await page.locator('#move-caption').textContent(),/blocked the climb/);
    await enter('#move-try');await page.locator('#school-coach[data-state=playing]').waitFor();
    if(touch){
      const b=await page.locator('[data-touch=attack]').boundingBox();assert(b);
      const c=await page.context().newCDPSession(page);
      await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
      await page.clock.runFor(48);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else if(pad){
      await page.evaluate(()=>padAttack(true));await page.clock.runFor(48);await page.evaluate(()=>padAttack(false));
    }else{
      await page.keyboard.down('j');await page.clock.runFor(48);await page.keyboard.up('j');
    }
    await page.clock.runFor(1400);
    assert.equal(await page.locator('#school-coach').getAttribute('data-state'),'passed',await page.locator('#school-task').textContent());
    assert.match(await page.locator('#school-task').textContent(),/blocked/);
    await enter('#school-next');
    const row=page.locator('[data-watch-move="ledge-attack"]');await row.waitFor();
    assert(await row.evaluate(b=>document.activeElement===b));
    await enter('[data-guide-section="specials"]');await enter('[data-watch-move="ledge-attack"]');await enter('#move-back');
    assert.equal(await page.locator('[data-guide-section="specials"]').getAttribute('aria-pressed'),'true');
    assert(await row.evaluate(b=>document.activeElement===b));
    await enter('[data-watch-move="ledge-attack"]');await enter('#move-edge');
    await page.evaluate(()=>{
      const original=DogFight.Battle.prototype.step;window.ledgeOpening={};
      DogFight.Battle.prototype.step=function(...args){
        const result=original.apply(this,args),f=this.dogs[1];
        if(this.mode==='solo' && this.cpuLevel==='rival' && f.attack?.ledgeAttack)
          window.ledgeOpening={move:f.attack.moveId,side:f.face,stocks:f.stocks};
        return result;
      };
    });
    await enter('#move-guard-fight');await page.clock.runFor(4300);
    assert.deepEqual(await page.evaluate(()=>window.ledgeOpening),{move:kind==='fern'?'fernRailSweep':'otisBellHoist',side:-1,stocks:3});
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
if(require.main===module)(async()=>{
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux for browser input.');
  const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    for(const touch of [false,true])await require('./rope-punish.js').ropeSpacing(browser,'http://127.0.0.1:8080/',touch);
    for(const [kind,device] of [['fern','keyboard'],['otis','touch'],['otis','controller']]){
      await require('./jab-lessons.js').jabLesson(browser,'http://127.0.0.1:8080/',kind,device);
      await ledgeStrike(browser,'http://127.0.0.1:8080/',kind,device);
      console.log(kind+' ledge attack passed on '+device);
    }
    await require('./shared-stock.js').fourStations(browser,'http://127.0.0.1:8080/');
    for(const touch of [false,true])await require('./shared-stock.js').sharedStock(browser,'http://127.0.0.1:8080/',touch);
    for(const device of ['keyboard','touch','controller'])await require('./underfoot.js').underfoot(browser,'http://127.0.0.1:8080/',device);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={ledgeStrike};
