'use strict';
const assert=require('node:assert/strict');
async function stockReview(browser,site,device,alternate=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux.');
  const touch=device==='touch',pad=device==='pad';
  const page=await browser.newPage({viewport:touch?{width:360,height:740}:{width:1100,height:700},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6000);
  const select=id=>touch?page.locator(id).tap():page.locator(id).press('Enter');
  const step=ms=>page.clock.runFor(ms);
  async function padButton(i,on){await page.evaluate(([i,on])=>Object.assign(pad.buttons[i],{pressed:on,value:+on}),[i,on]);await step(36);}
  async function pulse(i){await padButton(i,true);await padButton(i,false);}
  try{
    await page.clock.install({time:new Date('2031-06-01T00:00:00Z')});await page.clock.pauseAt(new Date('2031-06-01T00:00:04Z'));
    if(pad)await page.addInitScript(()=>{
      window.pad={index:0,id:'Xbox Wireless Controller',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    });
    if(alternate)await page.addInitScript(()=>localStorage.setItem('dog-fight-3.controls',JSON.stringify({
      keyboard:[{shield:'KeyB'}],pad:[{shield:3,grab:4},{shield:3,grab:4}]
    })));
    await page.goto(site+'pack.html?local&review=haymaker');
    await page.evaluate(()=>{
      const before=DogPack.StockReview.prototype.before;
      DogPack.StockReview.prototype.before=function(world){window.original=world;before.call(this,world);};
      window.fightState=()=>[original.matchFrames,original.random.state,original.clockFrames,original.end,
        original.dogs.map(f=>[f.x,f.y,f.damage,f.stocks]),original.stockLosses];
    });
    if(device==='keyboard')await page.locator('#couch-stocks').selectOption('1');
    if(pad){await pulse(9);await pulse(3);}else await select('#couch-spar');
    await step(2900);
    if(device!=='keyboard'){if(pad)await pulse(9);else await select('#fight-menu');await page.locator('#break[open]').waitFor();}
    const source=device==='keyboard'?'#review-result':'#review-pause';await page.locator(source+':visible').waitFor();
    const saved=await page.evaluate(()=>fightState());await select(source);
    await page.locator('#stock-review[open]').waitFor();assert.match(await page.locator('#review-contact').innerText(),/Haymaker at 130%/);
    await step(3000);assert.match(await page.locator('#review-state').innerText(),/End of the recorded stock/);
    assert(await page.locator('#stock-review').evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight));
    if(pad)await pulse(0);else await select('#review-try');
    const cdp=touch && await page.context().newCDPSession(page);
    if(touch){
      const box=await page.locator('#stock-review [data-key=shield]').boundingBox();assert(box);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:1}]});
    }else if(pad)await padButton(alternate?3:4,true);else await page.keyboard.down(alternate?'b':'l');
    await step(3200);
    if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else if(pad)await padButton(alternate?3:4,false);else await page.keyboard.up(alternate?'b':'l');
    assert.match(await page.locator('#review-state').innerText(),/kept the stock through this exchange/);
    assert.deepEqual(await page.evaluate(()=>fightState()),saved);
    if(pad)await pulse(1);else if(touch)await select('#review-close');else await page.keyboard.press('Escape');
    await page.locator(source+':focus').waitFor();assert.deepEqual(await page.evaluate(()=>fightState()),saved);
    assert(await page.locator('#arena > #touch').count());assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={stockReview};
