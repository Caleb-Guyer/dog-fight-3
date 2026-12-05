'use strict';
const assert=require('node:assert/strict');

async function ropeSpacing(browser,site,touch){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux for browser input.');
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
  const select=id=>touch?page.locator(id).tap():page.locator(id).press('Enter');
  const frames=ms=>page.clock.runFor(ms);
  const cdp=touch && await page.context().newCDPSession(page);
  async function hold(selector,key,on){
    if(!touch)return on?page.keyboard.down(key):page.keyboard.up(key);
    const box=await page.locator(selector).boundingBox();assert(box,selector);
    await cdp.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',touchPoints:on?[{id:1,x:box.x+box.width/2,y:box.y+box.height/2}]:[]});
  }
  try{
    await page.clock.install({time:new Date('2031-05-01Z')});await page.clock.pauseAt(new Date('2031-05-01T00:00:02Z'));
    await page.goto(site+(touch?'#solo/lead-snap':'#moves/noodle/lead-snap'));
    if(!touch)await select('#move-rival');
    await page.locator('#pause').waitFor();
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;window.ropeContacts=[];
      DogFight.Battle.prototype.step=function(...args){
        if(!this.trackedRope){
          this.trackedRope=true;const emit=this.emit;
          this.emit=(type,e)=>{if(e?.moveId==='noodleLeadSnap')ropeContacts.push([type,this.dogs[0].damage,this.dogs[0].stocks]);emit.call(this,type,e);};
        }
        return step.apply(this,args);
      };
    });
    if(touch)await hold('[data-touch=shield]','l',true);
    await frames(4200);
    assert(await page.evaluate(block=>ropeContacts.some(([type,damage,stocks])=>type===(block?'block':'hit') && damage===(block?80:96) && stocks===3),touch));
    if(touch)await hold('[data-touch=shield]','l',false);
    await page.goto(site+'#training/practice');await page.reload();
    await page.locator('#practice-query').fill('rope tip');
    await select('[data-exercise=poke-rope]');
    await page.waitForURL(/pack\.html\?local&duel=rope$/,{waitUntil:'domcontentloaded'});
    await page.locator('#couch-start').filter({hasText:'Start edge duel'}).waitFor();
    if(touch)await select('#couch-start');
    else{await page.keyboard.press('j');await page.keyboard.press(',');}
    await page.locator('#arena').waitFor();
    assert.deepEqual(errors,[]);
    for(const tip of [true,false]){
      await frames(1700);
      assert.match(await page.locator('#stage-title').innerText(),tip?/Rope tip/:/Close range/);
      await hold('#touch [data-key=smash]','i',true);await hold('#touch [data-key=smash]','i',false);
      await frames(380);
      assert.match(await page.locator('#stage-title').innerText(),tip?/Lead Snap · 16% · Rope tip/:/Lead Snap · 11%$/);
      if(tip){
        await select('#fight-menu');assert.equal(await page.locator('#edge-range').getAttribute('aria-pressed'),'true');
        await select('#edge-range');await select('#retry-drill');
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={ropeSpacing};
