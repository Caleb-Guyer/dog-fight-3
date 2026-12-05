'use strict';
const assert=require('node:assert/strict');

async function sharedStock(browser,site,touch=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux for browser input.');
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},
    hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
  const choose=selector=>touch?page.locator(selector).tap():page.locator(selector).press('Enter');
  const frames=ms=>page.clock.runFor(ms);
  try{
    if(touch)await page.addInitScript(()=>{
      window.linked=true;
      window.pad={id:'Cabinet pad',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>linked?[pad]:[]});
    });
    await page.clock.install({time:new Date('2031-05-01Z')});await page.clock.pauseAt(new Date('2031-05-01T00:00:02Z'));
    await page.goto(site+'pack.html?local');
    if(touch){
      await choose('#couch-slots [data-slot="1"]');await page.locator('#couch-source').selectOption('pad0');
    }
    await page.evaluate(()=>{
      const original=DogPack.StockReview.prototype.before,playback=DogPack.StockReview.prototype.playback;
      DogPack.StockReview.prototype.before=function(w){window.bout=w;return original.call(this,w);};
      DogPack.StockReview.prototype.playback=function(...args){
        const play=playback.apply(this,args);window.viewing=play;return play;
      };
      window.state=()=>[bout.clockFrames,bout.matchFrames,bout.random.state,bout.dogs.map(f=>[f.x,f.y,f.damage,f.stocks]),bout.stockLosses];
    });
    await choose('#couch-spar');
    await frames(1600);
    assert.equal(await page.locator('#stage-title').innerText(),'Edge duel · Night Mail');
    assert.deepEqual(await page.evaluate(()=>bout.dogs.map(f=>f.damage)),[0,120]);
    await page.keyboard.down('i');await frames(160);await page.keyboard.up('i');await frames(1100);
    await choose('#fight-menu');await choose('#review-pause');
    assert.match(await page.locator('#review-contact').innerText(),/Bolt Kick at 120%/);
    const original=await page.evaluate(()=>state());
    await choose('#review-together');await frames(1040);
    assert.deepEqual(await page.evaluate(()=>viewing.humans),[0,1]);
    if(touch){
      await page.evaluate(()=>{linked=false;});await frames(45);
      assert.match(await page.locator('#review-count').innerText(),/Reconnect/);
      const paused=await page.evaluate(()=>viewing.frame);await frames(250);
      assert.equal(await page.evaluate(()=>viewing.frame),paused);
      await page.evaluate(()=>{linked=true;});await frames(32);
    }
    const cdp=touch && await page.context().newCDPSession(page),points=[];
    if(touch){
      await page.evaluate(()=>Object.assign(pad.buttons[4],{pressed:true,value:1}));
      for(const key of ['jump','attack']){
        const box=await page.locator('#stock-review [data-key='+key+']').boundingBox();assert(box,key);
        points.push({id:points.length+1,x:box.x+box.width/2,y:box.y+box.height/2});
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
    }else{
      await page.keyboard.down('/');await page.keyboard.down('Space');await page.keyboard.down('j');
    }
    await frames(32);
    if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else{await page.keyboard.up('Space');await page.keyboard.up('j');}
    await frames(94);
    assert.deepEqual(await page.evaluate(()=>[viewing.world.dogs[0].shortHopFlight,viewing.world.dogs[0].attack?.airSide,
      viewing.world.dogs[1].shield]),[true,'neutral',true]);
    await frames(1600);
    assert.match(await page.locator('#review-state').innerText(),/kept the stock/);
    assert.deepEqual(await page.evaluate(()=>state()),original);
    if(touch)await page.evaluate(()=>Object.assign(pad.buttons[4],{pressed:false,value:0}));else await page.keyboard.up('/');
    await choose('#review-watch');await frames(3200);
    assert.equal(await page.evaluate(()=>viewing.lost()),true);
    assert.deepEqual(await page.evaluate(()=>state()),original);
    assert(await page.locator('#stock-review').evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1));
    await choose('#review-close');await page.locator('#review-pause:focus').waitFor();
    assert.deepEqual(errors,[]);console.log('Shared stock retry passed on '+(touch?'touch and controller':'two keyboards'));
  }finally{await page.close();}
}
module.exports={sharedStock};
