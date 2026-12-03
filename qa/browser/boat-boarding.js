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
    for(let n=0;n<100 && await page.evaluate(()=>trip.frames<81);n++)await page.clock.runFor(16);
    const start=await page.evaluate(()=>trip);
    assert.deepEqual(start.decks,[2,2,3,3]);assert(!start.firstJump);assert.equal(start.frames,81);
    await chord(['down','jump']);await page.clock.runFor(66);
    assert.equal(await page.evaluate(()=>trip.drop),82);
    await chord(['shield']);await page.clock.runFor(850);
    const end=await page.evaluate(()=>trip);
    assert.equal(end.dodge,'neutralAirDodge');assert(end.boarded,'Pip lands on the opposing boat');
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={boarding};
