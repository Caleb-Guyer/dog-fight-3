'use strict';
const assert=require('node:assert/strict');
async function lassoReturn(browser,site,touch){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Run on hosted Linux.');
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.clock.install({time:new Date('2031-03-02T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-03-02T00:00:03Z'));
    await page.goto(site+'#training/practice');
    await page.locator('#practice-query').fill('noodle lasso');
    await page.getByRole('button',{name:'Last-rope return',exact:true}).click();
    const role=page.locator('#ledge-role');
    await role.waitFor();assert.equal(await page.locator('#heading').innerText(),'Play as Noodle');
    if(touch)await page.locator('#ledge-roof').selectOption('1');
    await page.getByRole('button',{name:'Try the return',exact:true}).click();await page.clock.runFor(1900);
    const keys=await page.evaluate(()=>FightControls.defaults('keyboard')[0]);
    const side=touch?'left':'right',cdp=touch?await page.context().newCDPSession(page):null;
    async function chord(buttons,ms){
      if(touch){
        const points=await Promise.all(buttons.map(async(name,id)=>{
          const b=await page.locator('[data-key='+name+']').boundingBox();assert(b,name);
          return {x:b.x+b.width/2,y:b.y+b.height/2,id:id+1};
        }));
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
      }else for(const name of buttons)await page.keyboard.down(keys[name]);
      await page.clock.runFor(ms);
      if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      else for(const name of buttons)await page.keyboard.up(keys[name]);
    }
    await chord([side],400);
    assert.match(await page.locator('#ledge-cue').innerText(),/In reach/);
    await chord(['up','special'],65);await page.clock.runFor(650);
    assert.equal(await page.locator('#winner').innerText(),'Caught the ledge');
    await page.getByRole('button',{name:'Try at full speed'}).click();
    await page.clock.runFor(4000);
    assert.equal(await page.locator('#winner').innerText(),'Missed the return');
    await page.getByRole('button',{name:'Change drill'}).click();
    await role.selectOption('guard');await page.getByRole('button',{name:'Fight Noodle'}).click();
    await page.clock.runFor(1600);
    assert.match(await page.locator('#stage-title').innerText(),/Guard the return/);
    assert.equal(await page.locator('#ledge-cue').isVisible(),false);
    assert.equal(await page.locator('#hud .stock-count').count(),2);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={lassoReturn};
