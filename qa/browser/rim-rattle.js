'use strict';
const assert=require('node:assert/strict');

async function rimRattle(browser,site){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Run on hosted Linux.');
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.clock.install({time:new Date('2031-02-10T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-02-10T00:00:04Z'));
    await page.goto(site+'#training/practice');
    await page.locator('#practice-query').fill('Rim Rattle');
    await page.getByRole('button',{name:'Slip the rim',exact:true}).click();
    await page.locator('#ledge-start').click();await page.clock.runFor(2000);
    const keys=await page.evaluate(()=>FightControls.defaults('keyboard')[0]);
    await page.keyboard.down(keys.down);await page.keyboard.down(keys.smash);await page.clock.runFor(52);
    await page.keyboard.up(keys.smash);await page.keyboard.up(keys.down);await page.clock.runFor(1100);
    assert.equal(await page.locator('#winner').innerText(),'Both hits landed');
    await page.getByRole('button',{name:'Play as Fern',exact:true}).click();await page.clock.runFor(3200);
    assert.match(await page.locator('#ledge-cue').innerText(),/Flick right now/);
    await page.keyboard.down(keys.right);await page.clock.runFor(70);await page.keyboard.up(keys.right);
    await page.clock.runFor(1300);
    assert.equal(await page.locator('#winner').innerText(),'Slipped the rim');
    await page.getByRole('button',{name:'Try at full speed',exact:true}).click();
    await page.clock.runFor(4400);
    assert.equal(await page.locator('#winner').innerText(),'Caught by the second hit');
    await page.getByRole('button',{name:'Fight Clover · 3 stocks',exact:true}).click();
    await page.locator('#game:visible').waitFor();assert(new URL(page.url()).hash==='#solo/slip-the-rim');
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
  const phone=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  phone.on('pageerror',e=>errors.push(e.message));
  try{
    await phone.addInitScript(()=>{
      window.pad={index:0,id:'Arcade pad',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    });
    await phone.clock.install({time:new Date('2031-02-10T00:00:00Z')});
    await phone.clock.pauseAt(new Date('2031-02-10T00:00:04Z'));
    for(const device of ['touch','pad']){
      await phone.goto(site+'pack.html?rim=guide');await phone.locator('#ledge-start').tap();await phone.clock.runFor(3200);
      assert.match(await phone.locator('#ledge-cue').innerText(),/Flick right now/);
      if(device==='touch')await phone.locator('#touch [data-key="right"]').tap();
      else await phone.evaluate(()=>Object.assign(pad.buttons[15],{pressed:true,value:1}));
      await phone.clock.runFor(1600);
      assert.equal(await phone.locator('#winner').innerText(),'Slipped the rim');
    }
    assert.deepEqual(errors,[]);
  }finally{await phone.close();}
}
module.exports={rimRattle};
