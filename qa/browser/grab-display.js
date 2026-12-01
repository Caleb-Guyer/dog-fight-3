const assert=require('node:assert/strict');

async function observe(page,peer=false){
  await page.waitForFunction(peer=>!!window.DogFightView && !!window.DogFight && (!peer || !!window.DogOnline),peer);
  await page.evaluate(peer=>{
    window.grabFrames=[];
    window.grabEvents=[];
    if(peer){
      // Start both copies of this test fight one standing grab apart. Inputs travel over WebRTC.
      const battle=DogFight.Battle.prototype,step=battle.step;
      battle.step=function(...args){
        if(this.mode==='local' && this.matchFrames===0){
          const [one,two]=this.dogs;
          const floor=this.terrain[0],x=(floor.x1+floor.x2)/2;
          Object.assign(one,{x,y:floor.y,ground:0,face:1});
          Object.assign(two,{x:x+one.stats.width+two.stats.width+3,y:floor.y,ground:0,face:-1});
        }
        return step.apply(this,args);
      };
      const session=DogOnline.OnlineSession.prototype,send=session.send;
      session.send=function(packet){
        if(packet[0]==='input')return setTimeout(()=>send.call(this,packet),90);
        return send.call(this,packet);
      };
    }
    const context=CanvasRenderingContext2D.prototype,print=context.fillText,rect=context.fillRect;
    const view=DogFightView.FightView.prototype,draw=view.draw,event=view.event;
    let frame,tag;
    const labels=peer?['YOU','RIVAL']:['P1','P2','DUMMY','YOU'];
    context.fillText=function(label,x,y,...args){
      if(frame && this.canvas.id==='game' && labels.includes(label)){
        frame.tags.push(label);
        tag={label,y};
      }
      return print.call(this,label,x,y,...args);
    };
    context.fillRect=function(x,y,w,h){
      if(frame && tag && this.canvas.id==='game'){
        if(h===4 && y===tag.y+10)frame.meter={label:tag.label,width:w};
        tag=null;
      }
      return rect.call(this,x,y,w,h);
    };
    view.event=function(name,...args){
      if(['grabCatch','pummelHit','grabEscape','throwRelease'].includes(name))grabEvents.push(name);
      return event.call(this,name,...args);
    };
    view.draw=function(canvas,world,dt,time,confirmed=world,...rest){
      if(canvas.id!=='game')return draw.apply(this,arguments);
      const grip=confirmed.grapple,prompt=document.querySelector('#grapple-prompt');
      frame={tags:[],meter:null,owner:grip?.owner,phase:grip?.phase,predicted:!!world.grapple,
        struggles:grip?.struggles,prompt:prompt.hidden?'':prompt.textContent};
      tag=null;
      try{return draw.call(this,canvas,world,dt,time,confirmed,...rest);}
      finally{grabFrames.push(frame);frame=tag=null;}
    };
  },peer);
}

async function room(browser,phone,device,owner){
  const host=await device(browser,false,'#online/duel');
  const guest=await device(phone,true,'#online/duel');
  const peers=[host,guest],holder=peers[owner],captive=peers[1-owner];
  try{
    for(const p of peers)await observe(p.page,true);
    await host.page.selectOption('#online-stage','nightmail');
    await host.page.selectOption('#online-form','flat');
    await host.press('#online-create');
    await host.page.locator('#online-invite').waitFor();
    await guest.page.locator('#online-code').fill(await host.page.locator('#online-room-code').textContent());
    await guest.press('#online-join');
    await guest.press('#room-ready');await host.press('#room-ready');
    for(const p of peers){
      await p.page.waitForFunction(()=>window.observedBattle?.matchFrames>24 && grabFrames.some(f=>f.tags.includes('RIVAL')));
      const ready=await p.page.evaluate(()=>({stage:observedBattle.stage,dogs:observedBattle.dogs.map(f=>[f.x,f.ground,f.invuln])}));
      assert(ready.stage==='nightmail' && ready.dogs.every(f=>f[1]===0 && !f[2]) &&
        Math.abs(ready.dogs[0][0]-ready.dogs[1][0])<60,JSON.stringify(ready));
    }
    async function tap(d,action){
      if(d.mobile)await d.press('[data-touch='+action+']');
      else await d.page.keyboard.press(action==='grab'?'u':'j');
    }
    await tap(holder,'grab');
    await holder.page.waitForFunction(()=>grabEvents.includes('grabCatch'),null,{timeout:4500}).catch(async error=>{
      const state=await holder.page.evaluate(()=>({events:grabEvents,frame:observedBattle.matchFrames,
        dogs:observedBattle.dogs.map(f=>[f.x,f.y,f.face,f.lastMove]),tags:grabFrames.at(-1)?.tags}));
      throw Error('P'+(owner+1)+' grab '+JSON.stringify(state)+' '+error.message);
    });
    await tap(holder,'attack');
    await holder.page.waitForFunction(()=>grabEvents.includes('pummelHit'));
    if(owner){
      for(let n=0;n<9;n++)await captive.page.keyboard.press(n%2?'a':'d',{delay:22});
    }else await tap(holder,'grab');
    for(const [i,p] of peers.entries()){
      await p.page.waitForFunction(name=>grabEvents.includes(name),owner?'grabEscape':'throwRelease');
      const frames=await p.page.evaluate(()=>grabFrames);
      const held=frames.filter(f=>f.owner===owner && f.phase!=='throw');
      assert(held.length && held.every(f=>f.tags.join(',')===(i?'RIVAL,YOU':'YOU,RIVAL')));
      assert(held.every(f=>f.meter?.label===(i===owner?'RIVAL':'YOU')));
      assert(held.every(f=>i===owner?/You caught Pip.*Attack to pummel/.test(f.prompt):
        /Pip caught you.*switch directions to escape/.test(f.prompt)));
      assert(held.some(f=>f.meter.width<held[0].meter.width));
      if(owner)assert(held.some(f=>f.struggles>=2));
      const predicted=frames.filter(f=>f.predicted && f.owner==null);
      if(i===owner)assert(predicted.length,'The delayed packets must exercise a speculative catch');
      assert(predicted.every(f=>!f.meter && !f.prompt));
      assert(frames.filter(f=>f.phase==='throw').every(f=>!f.meter && !f.prompt));
    }
  }finally{await Promise.all(peers.map(p=>p.page.close()));}
}

async function practice(browser,site){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.clock.install({time:new Date('2030-01-01Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await page.goto(site+'#training/grab-escape');
    await page.locator('#escape-status').waitFor();
    await observe(page);
    await page.clock.runFor(2700);
    await page.keyboard.press('j');
    for(let n=0;n<45 && !(await page.evaluate(()=>grabEvents.includes('grabCatch')));n++)await page.clock.runFor(80);
    for(let n=0;n<20 && !(await page.evaluate(()=>grabEvents.includes('grabEscape')));n++){
      const key=n%2?'a':'d';
      await page.keyboard.down(key);await page.clock.runFor(64);await page.keyboard.up(key);
    }
    const result=await page.evaluate(()=>({events:grabEvents,frames:grabFrames.filter(f=>f.meter)}));
    assert(result.events.includes('grabEscape'),result.events.join(','));
    assert(result.frames.some(f=>f.meter.label==='P1' && f.struggles>=2 && /Brisket caught you/.test(f.prompt)));
    assert(await page.locator('#grapple-prompt').isHidden());
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={room,practice};
