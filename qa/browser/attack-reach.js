const assert=require('node:assert/strict');

async function attackReach(browser,site,device,capture=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const touch=device==='touch',pad=device==='controller';
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    if(pad)await page.addInitScript(()=>{
      window.studyPad={index:0,id:'Reach pad',mapping:'standard',connected:true,axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[studyPad]});
    });
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await page.goto(site+'#training/attack-reach');
    const armed=page.locator('#frame-miss'),status=page.locator('#frame-status');
    await page.waitForFunction(()=>document.getElementById('frame-miss').getAttribute('aria-pressed')==='true',null,{polling:30});
    const cdp=touch && await page.context().newCDPSession(page);
    async function hold(action,ms,settle=200){
      const key={right:'d',left:'a',attack:'j'}[action];
      if(touch){
        const box=await page.locator('[data-touch='+action+']').boundingBox();
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
      }else if(pad){
        await page.evaluate(a=>{
          if(a!=='attack')studyPad.axes[0]=a==='right'?1:-1;
          else Object.assign(studyPad.buttons[2],{pressed:true,value:1});
        },action);
      }else await page.keyboard.down(key);
      await page.clock.runFor(ms);
      if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      else if(pad)await page.evaluate(()=>{studyPad.axes[0]=0;Object.assign(studyPad.buttons[2],{pressed:false,value:0});});
      else await page.keyboard.up(key);
      await page.clock.runFor(settle);
    }
    await page.clock.runFor(250);
    await hold('attack',40);
    await page.clock.runFor(450);
    assert.match(await status.innerText(),/Quick Paw missed by \d+ px on frame \d+\. Step right/);
    assert.equal(await page.locator('#frame-toggle').innerText(),'Resume play');
    const retry=page.locator('#reach-again');
    assert.equal(await retry.innerText(),'Retry moment');
    const box=await retry.boundingBox(),viewport=page.viewportSize();
    assert(box && box.x>=0 && box.x+box.width<=viewport.width && box.y>=0 && box.y+box.height<=viewport.height);
    if(capture)await page.screenshot({path:'attack-reach-'+device+'.png'});
    if(touch)await retry.tap();else await retry.click();
    assert(await retry.isHidden());
    assert.equal(await armed.getAttribute('aria-pressed'),'true');
    await hold('right',110);
    await hold('attack',40);await page.clock.runFor(450);
    assert.equal(await armed.getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('#hud .percentage').nth(1).textContent(),/4(?:\.0)?%/);
    await page.goto(site+'?first-approach#tutorial/first-match');
    await page.waitForFunction(()=>!!window.PracticeFeedback?.firstReach,null,{polling:20});
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(...args){
        if(this.mode==='solo'){
          window.liveStock??=this;
          window.lastStockStepped=this;
        }
        return step.apply(this,args);
      };
      window.stockState=()=>[liveStock.matchFrames,liveStock.clockFrames,liveStock.random.state,
        ...liveStock.dogs.flatMap(f=>[f.x,f.y,f.vx,f.vy,f.damage,f.stocks])];
    });
    await page.clock.runFor(2480);
    await hold('attack',45,310);
    assert.match(await page.locator('#corner-title').innerText(),/Quick Paw fell short/);
    assert.match(await page.locator('#corner-line').innerText(),touch?/tap Attack/:pad?/tap X/:/tap J/);
    if(capture)await page.screenshot({path:'first-approach-'+device+'.png'});
    const press=async selector=>{const b=page.locator(selector);if(touch)await b.tap();else await b.click();};
    await press('#pause');
    const frozen=await page.evaluate(()=>stockState());
    assert.match(await page.locator('[data-do=corner-practice]').innerText(),/Retry your approach/);
    await press('[data-do=corner-practice]');
    assert.match(await page.locator('#match-mode').textContent(),/Land the first hit/);
    for(let i=0;i<60 && !await page.locator('#dialog[open][data-view=reach-result]').count();i++){
      await page.clock.runFor(17);
      if(await page.locator('#dialog[open][data-view=reach-result]').count())break;
      const dx=await page.evaluate(()=>lastStockStepped.dogs[1].x-lastStockStepped.dogs[0].x);
      await hold(Math.abs(dx)>94?(dx>0?'right':'left'):'attack',Math.abs(dx)>94?50:20,17);
    }
    assert.match(await page.locator('#dialog-title').textContent(),/landed first|Both swings landed/);
    assert.deepEqual(await page.evaluate(()=>stockState()),frozen);
    await press('[data-do=rehearse]');
    assert.match(await page.locator('#match-mode').textContent(),/Land the first hit/);
    await press('#pause');await press('[data-do=return-fight]');
    assert.deepEqual(await page.evaluate(()=>stockState()),frozen);
    await page.clock.runFor(100);
    assert(await page.evaluate(()=>lastStockStepped===liveStock && liveStock.matchFrames>0));
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={attackReach};
