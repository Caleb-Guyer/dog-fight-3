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
    async function hold(action,ms){
      if(touch){
        const box=await page.locator('[data-touch='+action+']').boundingBox();
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
      }else if(pad){
        await page.evaluate(a=>{
          if(a==='right')studyPad.axes[0]=1;
          else Object.assign(studyPad.buttons[2],{pressed:true,value:1});
        },action);
      }else await page.keyboard.down(action==='right'?'d':'j');
      await page.clock.runFor(ms);
      if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      else if(pad)await page.evaluate(()=>{studyPad.axes[0]=0;Object.assign(studyPad.buttons[2],{pressed:false,value:0});});
      else await page.keyboard.up(action==='right'?'d':'j');
      await page.clock.runFor(200);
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
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={attackReach};
