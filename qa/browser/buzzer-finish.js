'use strict';
const assert=require('node:assert/strict');
async function buzzerFinish(browser,site,touch){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.clock.install({time:new Date('2031-03-05T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-03-05T00:00:02Z'));
    await page.goto(site+'#training/practice');await page.locator('#practice-query').fill('last three seconds');
    await page.getByRole('button',{name:'Last three seconds',exact:true}).click();
    await page.locator('#ledge-role').waitFor();
    if(touch)await page.locator('#ledge-role').selectOption('guard');
    await page.locator('#ledge-start').click();
    const keys=await page.evaluate(()=>FightControls.defaults('keyboard')[0]);
    if(!touch){
      await page.clock.runFor(1200);await page.keyboard.down(keys.right);await page.keyboard.down(keys.smash);
      await page.clock.runFor(80);await page.keyboard.up(keys.smash);await page.keyboard.up(keys.right);
    }
    await page.clock.runFor(4500);
    assert.deepEqual(await page.locator('#hud .stock-count').allTextContents(),touch?['-1 pt','0 pts']:['0 pts','-1 pt']);
    await page.getByRole('button',{name:'Watch lead change',exact:true}).click();
    assert.equal(await page.locator('#review-title').innerText(),'Lead change');
    assert.match(await page.locator('#review-contact').innerText(),/takes the lead.*Bolt Kick/);
    await page.clock.runFor(2000);
    assert.match(await page.locator('#review-score').innerText(),/leads · 0 to -1/);
    await page.locator('#review-switch').click();assert.equal(await page.locator('#review-title').innerText(),'Match finish');
    await page.clock.runFor(6200);assert.equal(await page.locator('#review-state').innerText(),'End of the recorded round.');
    await page.locator('#review-switch').click();
    if(touch)await page.locator('#review-try').tap();else await page.locator('#review-try').click();
    await page.clock.runFor(850);
    if(touch){
      const cdp=await page.context().newCDPSession(page);
      const targets=['left','shield'];
      const points=await Promise.all(targets.map(async(key,i)=>{
        const b=await page.locator('#stock-review [data-key='+key+']').boundingBox();assert(b,key);
        return {x:b.x+b.width/2,y:b.y+b.height/2,id:i+1};
      }));
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
      await page.clock.runFor(420);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    await page.clock.runFor(2100);
    assert.match(await page.locator('#review-state').innerText(),/leads · 0 to -1 in this retry/);
    const text=await page.locator('#review-score').innerText();
    assert(touch?!text.includes('Pip leads'):text.includes('Brisket leads'),text);
    await page.locator('#review-close').click();
    assert.deepEqual(await page.locator('#hud .stock-count').allTextContents(),touch?['-1 pt','0 pts']:['0 pts','-1 pt']);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={buzzerFinish};
