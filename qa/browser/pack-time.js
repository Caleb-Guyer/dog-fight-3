'use strict';
const assert=require('node:assert/strict');
async function timedCabinet(browser,site){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.clock.install({time:new Date('2031-02-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-02-01T00:00:02Z'));
    await page.goto(site+'pack.html?local&time');
    await page.evaluate(()=>{
      const frame=DogPack.PackBattle.prototype.frame;
      DogPack.PackBattle.prototype.frame=function(inputs){
        if(window.bout!==this && this.timePoints){
          window.bout=this;window.startClock=this.clockFrames;
          const [p,r]=this.dogs,lip=this.terrain[0].x2,y=this.terrain[0].y;
          Object.assign(p,{x:lip-96,y,ground:0,face:1,invuln:0});
          Object.assign(r,{x:lip-40,y,ground:0,face:-1,damage:128,invuln:0});
        }
        return frame.call(this,inputs);
      };
    });
    await page.locator('#couch-start:visible').waitFor();
    const [a,b]=await page.evaluate(()=>FightControls.defaults('keyboard'));
    await page.keyboard.press(a.attack);await page.keyboard.press(b.attack);
    await page.locator('#stage-ballot[open]').waitFor();
    assert.match(await page.locator('#ballot-rule').innerText(),/Time Battle · 3 min/);
    await page.locator('[data-vote=nightmail]').click();await page.clock.runFor(1350);
    assert.equal(await page.evaluate(()=>startClock),10800);
    await page.keyboard.down(a.right);await page.keyboard.down(a.smash);
    await page.clock.runFor(190);await page.keyboard.up(a.smash);await page.keyboard.up(a.right);
    await page.clock.runFor(1100);
    assert.deepEqual(await page.locator('#hud .stock-count').allTextContents(),['1 pt','-1 pt']);
    assert(await page.evaluate(()=>bout.stockLosses[0]?.contact?.move==='pipBoltKick' && !bout.dogs[1].absent));
    await page.evaluate(()=>{bout.clockFrames=2;});await page.clock.runFor(90);
    assert.match(await page.locator('#winner').innerText(),/wins/);
    assert.match(await page.locator('#outcome').innerText(),/1 point to -1/);
    assert.equal(await page.locator('#time-points').isVisible(),true);
    assert.deepEqual(await page.locator('#standings tbody tr td:last-child').allTextContents(),['1','-1']);
    await page.keyboard.press(b.attack);await page.clock.runFor(1400);
    assert.deepEqual(await page.locator('#hud .stock-count').allTextContents(),['0 pts','0 pts']);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={timedCabinet};
