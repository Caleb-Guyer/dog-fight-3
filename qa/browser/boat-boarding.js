'use strict';
const assert=require('node:assert/strict');

async function boarding(browser,site,touch=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.clock.install({time:new Date('2031-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-01-01T00:00:03Z'));
    await page.goto(site+'pack.html?story=wharf');
    const select=async id=>touch?page.locator(id).tap():page.locator(id).press('Enter');
    await select('#take-call');await page.locator('#film[open]').waitFor();
    await page.evaluate(()=>{
      // Pick a repeatable CPU fight for this crossing.
      const random=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=a=>a instanceof Uint32Array && a.length===1?(a[0]=39,a):random(a);
      const frame=DogPack.PackBattle.prototype.frame;
      window.trip={frames:0};
      DogPack.PackBattle.prototype.frame=function(inputs){
        const pip=this.dogs[0],trip=window.trip;
        if(!trip.frames)trip.decks=this.dogs.map(f=>f.ground);
        frame.call(this,inputs);trip.frames++;
        if(pip.dropPlatform===2)trip.drop=trip.frames;
        if(pip.airDodge)trip.dodge=pip.airDodge.type;
        if(pip.ground===3)trip.boarded=true;
        if(trip.frames===1)trip.firstJump=!!pip.jumpSquat;
      };
    });
    await select('#roll');
    const cdp=touch && await page.context().newCDPSession(page);
    async function chord(actions){
      if(touch){
        const points=[];
        for(const action of actions){
          const box=await page.locator('[data-key="'+action+'"]').boundingBox();assert(box,action);
          points.push({x:box.x+box.width/2,y:box.y+box.height/2,id:points.length+1});
        }
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{
        const keys={down:'s',jump:'Space',shield:'l'};
        for(const action of actions)await page.keyboard.down(keys[action]);
        for(const action of [...actions].reverse())await page.keyboard.up(keys[action]);
      }
    }
    await page.clock.runFor(100);await chord(['jump']);
    await page.clock.runFor(1850);
    // Drop once Pip is over the hull. With both crews able to board now,
    // an early dodge at the bow ends before the incoming strike.
    for(let n=0;n<100 && await page.evaluate(()=>trip.frames<88);n++)await page.clock.runFor(16);
    const start=await page.evaluate(()=>trip);
    assert.deepEqual(start.decks,[2,2,3,3]);assert(!start.firstJump);assert.equal(start.frames,88);
    await chord(['down','jump']);await page.clock.runFor(66);
    assert.equal(await page.evaluate(()=>trip.drop),89);
    await chord(['shield']);await page.clock.runFor(850);
    const end=await page.evaluate(()=>trip);
    assert.equal(end.dodge,'neutralAirDodge');assert(end.boarded,'Pip lands on the opposing boat');
    async function watchReturn(slot){
      await page.evaluate(slot=>{
        const frame=DogPack.PackBattle.prototype.frame;
        window.returnTrip={frames:0,land:null,initial:null,specials:[]};
        DogPack.PackBattle.prototype.frame=function(inputs){
          const f=this.dogs[slot],trip=window.returnTrip;
          if(!trip.frames)trip.initial=[f.jumps,this.teamPartner,this.dogs.map(d=>d.stocks)];
          frame.call(this,inputs);trip.frames++;
          if(inputs[0].jump && !trip.firstJump)trip.firstJump=trip.frames;
          trip.state=[Math.round(f.x),Math.round(f.y),f.jumps,f.stocks];
          if(f.ground>=0 && !trip.land)trip.land=[f.ground,f.stocks];
          if(f.attack?.specialSide==='up' && !trip.specials.includes(f.attack.moveId))trip.specials.push(f.attack.moveId);
        };
      },slot);
    }
    const devices=touch?['touch']:['keyboard','controller'];
    for(const device of devices){
      if(device==='controller')await page.addInitScript(()=>{
        const pad={index:0,id:'Hosted Wharf pad',mapping:'standard',connected:true,axes:[0,0,0,0],
          buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
        window.jumpOnPad=held=>Object.assign(pad.buttons[0],{pressed:held,value:Number(held)});
      });
      await page.goto(site+'pack.html?story=wharf&opening=catch');
      assert.equal(await page.locator('#wharf-opening').inputValue(),'catch');
      const box=await page.locator('#wharf-opening').boundingBox();
      assert(box && box.width>0 && box.x>=0 && box.x+box.width<=page.viewportSize().width+1);
      await select('#take-call');await page.locator('#film[open]').waitFor();
      await watchReturn(0);await select('#roll');
      assert.match(await page.locator('#stage-title').textContent(),/Air jump/);
      await page.clock.runFor(1180);
      for(let i=0;i<10 && !(await page.evaluate(()=>returnTrip.frames));i++)await page.clock.runFor(16);
      const frames=await page.evaluate(()=>returnTrip.frames);assert(frames>0 && frames<5,device+' opening frame '+frames);
      let point;
      if(device==='touch'){const jump=await page.locator('[data-key=jump]').boundingBox();assert(jump);
        point={x:jump.x+jump.width/2,y:jump.y+jump.height/2,id:1};}
      async function hold(on){
        if(device==='controller')await page.evaluate(on=>jumpOnPad(on),on);
        else if(device==='touch')await cdp.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',touchPoints:on?[point]:[]});
        else if(on)await page.keyboard.down('Space');else await page.keyboard.up('Space');
      }
      await hold(true);await page.clock.runFor(300);await hold(false);await page.clock.runFor(650);
      const trip=await page.evaluate(()=>returnTrip);
      assert.deepEqual(trip.initial,[1,1,[3,3,3,3]]);assert(trip.land && [2,3].includes(trip.land[0]) && trip.land[1]===3,device+' '+JSON.stringify(trip));
      assert.equal(await page.locator('#stage-title').textContent(),'Saltwind Wharf');
      await select('#fight-menu');assert.equal(await page.locator('#retry-drill').textContent(),'Replay opening');
      await select('#retry-drill');assert.match(await page.locator('#stage-title').textContent(),/Air jump/);
    }
    await page.goto(site+'pack.html?solo&stage=wharf&opening=guard');
    await page.locator('#rival').selectOption('brisket');await watchReturn(1);
    await select('#spar');await page.clock.runFor(3100);
    const guarded=await page.evaluate(()=>returnTrip);
    assert.deepEqual(guarded.initial,[0,0,[3,3]]);assert(guarded.specials.includes('brisketCannon'));
    assert.deepEqual(guarded.land,[3,3]);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={boarding};
