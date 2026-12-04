'use strict';
const assert=require('node:assert/strict');
async function wideReturn(browser,site,kind,touch=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.clock.install({time:new Date('2031-03-04T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-03-04T00:00:01Z'));
    const select=async locator=>touch?locator.tap():locator.click();
    await page.goto(site+'#tutorial/recovery/fern');
    async function route(){
      await page.locator('#recovery-back').waitFor();
      for(let i=0;i<30 && !await page.locator('#recovery-guide').isVisible();i++)await page.clock.runFor(80);
      assert(await page.locator('#recovery-guide').isVisible());
    }
    await route();
    if(kind==='otis'){
      await select(page.locator('#recovery-change'));
      assert.equal(await page.locator('[data-recover-as]').count(),7);
      await select(page.locator('[data-recover-as=otis]'));await route();
      await select(page.locator('#recovery-swap'));await route();
    }
    assert.equal(await page.locator('#recovery-change').getAttribute('aria-expanded'),'false');
    const isOtis=kind==='otis',side=isOtis?'left':'right';
    assert.match(await page.locator('#recovery-route').innerText(),isOtis?/Wool Bale.*Boiler Lift/:/Switchback/);
    const cdp=touch && await page.context().newCDPSession(page);
    let last=[];
    async function hold(controls){
      if(touch){
        if(last.length)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        const points=[];
        for(const [i,action] of controls.entries()){
          const b=await page.locator('[data-touch='+action+']').boundingBox();
          assert(b,action);points.push({id:i+1,x:b.x+b.width/2,y:b.y+b.height/2});
        }
        if(points.length)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
      }else{
        const keys={left:'a',right:'d',up:'w',special:'k'};
        for(const key of last)if(!controls.includes(key))await page.keyboard.up(keys[key]);
        for(const key of controls)if(!last.includes(key))await page.keyboard.down(keys[key]);
      }
      last=controls;
    }
    await select(page.locator('#recovery-guide'));await page.clock.runFor(1500);
    if(isOtis){
      assert.match(await page.locator('#countdown').textContent(),/Wool Bale/);
      await hold([side,'special']);await page.clock.runFor(200);
      assert.match(await page.locator('#countdown').textContent(),/Release/);
      await hold([side]);await page.clock.runFor(1000);
    }
    assert.match(await page.locator('#countdown').textContent(),/\+/);
    await hold([side,'up','special']);await page.clock.runFor(80);await hold([side]);
    await page.clock.runFor(3200);await hold([]);
    assert.equal(await page.locator('#dialog-title').textContent(),'Stock saved!');
    await page.evaluate(()=>{
      const draw=DogFightView.FightView.prototype.draw;window.returnMoves=[];
      DogFightView.FightView.prototype.draw=function(c,b,...rest){
        if(b.mode==='solo' && b.cpuLevel==='rival'){
          window.stockOpening=b;if(b.dogs[1].ground>=0 && b.dogs[1].stocks===3)window.returnLanded=true;
          const move=b.dogs[1].attack?.moveId;if(move && !returnMoves.includes(move))returnMoves.push(move);
        }
        return draw.call(this,c,b,...rest);
      };
    });
    await select(page.getByRole('button',{name:'Guard the ledge'}));
    await page.clock.runFor(4600);
    const report=await page.evaluate(()=>({dogs:stockOpening.dogs.map(f=>f.kind),moves:returnMoves,
      survived:!!window.returnLanded}));
    assert.deepEqual(report.dogs,['brisket',kind]);assert(report.moves.includes(kind+'up'),JSON.stringify(report));
    if(isOtis)assert(report.moves.includes('otisside'),JSON.stringify(report));
    assert(report.survived,JSON.stringify(report));assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={wideReturn};
