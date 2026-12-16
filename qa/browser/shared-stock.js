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
    if(touch)await page.goto(site+'pack.html?local');
    else{
      await page.goto(site+'#training/practice');
      await page.locator('#practice-query').fill('two-player edge duel');
      // A slow script leaves the inert HTML template in the page until fighter select finishes mounting.
      let release;
      const gate=new Promise(resolve=>{release=resolve;});
      await page.route('**/pack-play.js*',async route=>{await gate;await route.continue();},{times:1});
      const opening=choose('[data-exercise=edge-duel]');
      try{
        await page.locator('#opening-start').waitFor();
        assert.equal(await page.locator('#opening-start').textContent(),'Start edge duel');
        assert(await page.locator('#select').evaluate(el=>el.inert));
      }finally{release();}
      await opening;
      await page.locator('#select:not([inert]) #couch-start').waitFor();
      assert.equal(await page.locator('#couch-start').innerText(),'Start edge duel');
    }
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
    if(touch)await choose('#couch-spar');
    else{
      await page.keyboard.press('j');
      assert(await page.locator('#select').isVisible());
      await page.keyboard.press(',');
    }
    await frames(1600);
    assert.equal(await page.locator('#stage-title').innerText(),'Edge duel · Night Mail');
    assert.deepEqual(await page.evaluate(()=>bout.dogs.map(f=>f.damage)),[0,120]);
    // Interrupt the held smash before either stock is lost. Retry that exact opening with a shield.
    await page.keyboard.down('i');await frames(120);
    if(touch){
      await page.evaluate(()=>Object.assign(pad.buttons[2],{pressed:true,value:1}));await frames(32);
      await page.evaluate(()=>Object.assign(pad.buttons[2],{pressed:false,value:0}));
    }else await page.keyboard.press(',');
    await frames(280);await page.keyboard.up('i');
    await choose('#fight-menu');assert.match(await page.locator('#review-pause').innerText(),/smash exchange/i);
    await choose('#review-pause');assert.match(await page.locator('#review-contact').innerText(),/Check caught Bolt Kick during charge/i);
    const beforeRetry=await page.evaluate(()=>state());
    await choose('#review-together');await frames(1050);
    const cdp=touch && await page.context().newCDPSession(page);
    const pressSmash=async on=>{
      if(!touch){if(on)await page.keyboard.down('i');else await page.keyboard.up('i');return;}
      const b=await page.locator('#stock-review [data-key=smash]').boundingBox();assert(b);
      await cdp.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',
        touchPoints:on?[{id:1,x:b.x+b.width/2,y:b.y+b.height/2}]:[]});
    };
    if(touch)await page.evaluate(()=>Object.assign(pad.buttons[4],{pressed:true,value:1}));else await page.keyboard.down('/');
    await pressSmash(true);await frames(140);await pressSmash(false);await frames(2100);
    assert.match(await page.locator('#review-state').innerText(),/Bolt Kick hit the shield/i);
    if(touch)await page.evaluate(()=>Object.assign(pad.buttons[4],{pressed:false,value:0}));else await page.keyboard.up('/');
    assert.deepEqual(await page.evaluate(()=>state()),beforeRetry);
    await choose('#review-close');await choose('#retry-drill');await frames(1600);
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
    const points=[];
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
    await choose('#review-launch');
    assert(await page.evaluate(()=>viewing.launch && viewing.aiming && viewing.world.dogs[1].tumble.pending));
    const frozen=await page.evaluate(()=>viewing.world.matchFrames);
    if(touch){
      const point=async(key,id)=>{
        const r=await page.locator('#stock-review [data-key='+key+']').boundingBox();assert(r,key);
        return {id,x:r.x+r.width/2,y:r.y+r.height/2};
      };
      const down=await point('down',1),shield=await point('shield',2),attack=await point('attack',3);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[down,shield]});
      await frames(650);assert.equal(await page.evaluate(()=>viewing.world.matchFrames),frozen);
      assert.equal(await page.evaluate(()=>viewing.aim.y),1);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[down,shield,attack]});
      await frames(300);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.equal(await page.evaluate(()=>viewing.result),'land');
    }else{
      await page.keyboard.down('ArrowLeft');await page.keyboard.down('ArrowUp');await frames(650);
      assert.deepEqual(await page.evaluate(()=>[viewing.world.matchFrames,viewing.aim]),[frozen,{x:-1,y:-1}]);
      await page.keyboard.press(',');
      async function untilFrame(target){
        for(let i=0;i<80 && await page.evaluate(()=>viewing.frame)<target;i++)await frames(16);
        assert(await page.evaluate(()=>viewing.frame)>=target,'reached recovery input '+target);
      }
      await untilFrame(31);await page.keyboard.down('ShiftRight');await frames(32);await page.keyboard.up('ShiftRight');
      await untilFrame(40);await page.keyboard.down('.');await frames(50);await page.keyboard.up('.');
      await frames(1600);await page.keyboard.up('ArrowUp');await page.keyboard.up('ArrowLeft');
      assert.equal(await page.evaluate(()=>viewing.result),'ledge');
    }
    assert.match(await page.locator('#review-state').innerText(),touch?/landed onstage/:/caught the ledge/);
    assert.deepEqual(await page.evaluate(()=>state()),original);
    assert(await page.locator('#stock-review').evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1));
    await choose('#review-close');await page.locator('#review-pause:focus').waitFor();
    await choose('#edge-attacker');await choose('#edge-damage');
    assert.match(await page.locator('#edge-attacker').innerText(),/P2 attacks/);
    assert.match(await page.locator('#edge-damage').innerText(),/0%/);
    await choose('#resume');await choose('#fight-menu');
    assert.match(await page.locator('#edge-attacker').innerText(),/P1 attacks/);
    assert.match(await page.locator('#edge-damage').innerText(),/120%/);
    await choose('#edge-attacker');await choose('#edge-damage');await choose('#edge-damage');
    await choose('#retry-drill');await frames(1600);
    assert.deepEqual(await page.evaluate(()=>bout.dogs.map(f=>[f.damage,f.face,f.stocks])),[[60,1,3],[0,-1,3]]);
    if(touch)await page.evaluate(()=>Object.assign(pad.buttons[7],{pressed:true,value:1}));else await page.keyboard.down('n');
    await frames(120);
    if(touch)await page.evaluate(()=>Object.assign(pad.buttons[7],{pressed:false,value:0}));else await page.keyboard.up('n');
    await frames(2300);
    assert.equal(await page.evaluate(()=>bout.stockLosses[0]?.seat),0);
    await choose('#fight-menu');await choose('#review-pause');
    assert.match(await page.locator('#review-contact').innerText(),/Haymaker at 60%/);
    await choose('#review-close');await choose('#even-match');await frames(1600);
    assert.deepEqual(await page.evaluate(()=>bout.dogs.map(f=>[f.skin,f.damage,f.stocks])),[['pip',0,3],['brisket',0,3]]);
    assert(await page.evaluate(()=>Math.abs(bout.dogs[1].x-bout.dogs[0].x)>150 && bout.stockLosses.length===0));
    await choose('#fight-menu');assert(await page.locator('#edge-opening').isHidden());
    if(!touch){
      await choose('#exit');await page.locator('#couch-stocks').selectOption('1');
      await choose('#couch-spar');await frames(1600);
      await page.keyboard.down('i');await frames(160);await page.keyboard.up('i');await frames(1700);
      assert.match(await page.locator('#next-stage').innerText(),/Even match/);
      await choose('#next-stage');await choose('[data-vote=picnic]');await frames(1600);
      assert.deepEqual(await page.evaluate(()=>bout.dogs.map(f=>[f.skin,f.stocks,f.damage])),[['pip',1,0],['brisket',1,0]]);
      assert.equal(await page.locator('#stage-title').innerText(),'Picnic Table');
    }
    assert.deepEqual(errors,[]);console.log('Shared stock retry passed on '+(touch?'touch and controller':'two keyboards'));
  }finally{await page.close();}
}
async function fourStations(browser,site){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux for browser input.');
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7000);
  try{
    await page.addInitScript(()=>{
      window.crewPads=[0,1].map(index=>({id:'Station '+index,index,mapping:'standard',connected:true,axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
      Object.defineProperty(navigator,'getGamepads',{value:()=>crewPads});
    });
    await page.clock.install({time:new Date('2031-05-02Z')});await page.clock.pauseAt(new Date('2031-05-02T00:00:02Z'));
    await page.goto(site+'pack.html?local');
    for(const i of [2,3]){
      await page.locator('#couch-slots [data-slot="'+i+'"]').click();
      await page.locator('#couch-source').selectOption('pad'+(i-2));
    }
    await page.evaluate(()=>{
      const record=DogPack.StockReview.prototype.before,open=DogPack.StockReview.prototype.playback;
      DogPack.StockReview.prototype.before=function(w){window.match=w;return record.call(this,w);};
      DogPack.StockReview.prototype.playback=function(...args){window.clip=open.apply(this,args);return clip;};
    });
    await page.locator('#couch-start').click();await page.locator('[data-vote=viaduct]').click();await page.clock.runFor(1600);
    await page.keyboard.down('a');await page.clock.runFor(680);await page.keyboard.down('Space');
    await page.clock.runFor(200);await page.keyboard.up('Space');await page.clock.runFor(2200);await page.keyboard.up('a');
    assert.equal(await page.evaluate(()=>match.stockLosses[0]?.seat),0);
    await page.locator('#fight-menu').click();await page.locator('#review-pause').click();await page.locator('#review-together').click();
    assert.deepEqual(await page.evaluate(()=>clip.humans),[0,1,2,3]);
    const start=await page.evaluate(()=>[match.matchFrames,match.random.state,match.dogs.map(f=>f.stocks)]);
    await page.clock.runFor(1040);
    await page.keyboard.down('d');await page.keyboard.down('/');
    await page.evaluate(()=>{
      Object.assign(crewPads[0].buttons[0],{pressed:true,value:1});
      Object.assign(crewPads[1].buttons[2],{pressed:true,value:1});
    });
    await page.clock.runFor(34);await page.evaluate(()=>Object.assign(crewPads[0].buttons[0],{pressed:false,value:0}));
    await page.clock.runFor(84);
    assert.deepEqual(await page.evaluate(()=>[clip.world.dogs[0].prev.x,clip.world.dogs[1].shield,
      clip.world.dogs[2].shortHopFlight,clip.world.dogs[3].attack?.moveId]),[1,true,true,await page.evaluate(()=>clip.world.dogs[3].kit.ground[0])]);
    await page.keyboard.up('d');await page.keyboard.up('/');
    await page.evaluate(()=>Object.assign(crewPads[1].buttons[2],{pressed:false,value:0}));
    await page.clock.runFor(2000);
    assert.deepEqual(await page.evaluate(()=>[match.matchFrames,match.random.state,match.dogs.map(f=>f.stocks)]),start);
    await page.locator('#review-close').click();await page.locator('#review-pause:focus').waitFor();
    assert.deepEqual(errors,[]);console.log('Four distinct station inputs changed the same couch stock replay.');
  }finally{await page.close();}
}
module.exports={sharedStock,fourStations};
