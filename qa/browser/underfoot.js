'use strict';
const assert=require('node:assert/strict');

async function underfoot(browser,site,device){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux for browser input.');
  const touch=device==='touch',pad=device==='controller';
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    if(pad)await page.addInitScript(()=>{
      const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{id:'Hosted pad',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons}]});
      window.padButton=(index,pressed)=>Object.assign(buttons[index],{pressed,value:Number(pressed)});
    });
    const cdp=touch && await page.context().newCDPSession(page),fingers=new Map();
    async function press(action,on){
      if(pad)return page.evaluate(([i,v])=>padButton(i,v),[{jump:0,attack:2,trial:11,shield:4,left:14,right:15}[action],on]);
      if(!touch){const key={jump:'Space',attack:'j',shield:'l',left:'a',right:'d'}[action];return on?page.keyboard.down(key):page.keyboard.up(key);}
      if(on){
        const b=await page.locator('[data-touch='+action+']').boundingBox();assert(b,action);
        fingers.set(action,{id:{jump:1,attack:2,left:3,right:4,shield:5}[action],x:b.x+b.width/2,y:b.y+b.height/2});
      }else fingers.delete(action);
      await cdp.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',touchPoints:[...fingers.values()]});
    }
    async function choose(selector){
      const el=page.locator(selector);await el.waitFor();
      if(touch)return el.tap();
      if(!pad)return el.press('Enter');
      await el.focus();
      for(const on of [true,false]){await page.evaluate(v=>padButton(0,v),on);await page.clock.runFor(35);}
    }
    async function until(fn){
      for(let i=0;i<270;i++){
        if(await page.evaluate(fn))return;
        await page.clock.runFor(16);
      }
      assert.fail(device+' state '+JSON.stringify(await page.evaluate(()=>({hud:document.querySelector('#match-set').textContent,
        lesson:document.querySelector('#school-task').textContent,view:document.querySelector('#dialog').dataset.view,
        frame:window.shown?.matchFrames,move:window.shown?.dogs[1].attack?.moveId,feedback:window.shown?.feedback}))));
    }
    await page.clock.install({time:new Date('2031-03-01Z')});await page.clock.pauseAt(new Date('2031-03-01T00:00:02Z'));
    await page.goto(site+'#tutorial/guided/air');
    await until(()=>document.querySelector('#school-coach')?.dataset.state==='guided');
    assert(!(await page.locator('#school-stomp').isVisible()));
    await page.evaluate(()=>{
      const draw=DogFightView.FightView.prototype.draw;
      DogFightView.FightView.prototype.draw=function(canvas,b,...rest){if(canvas.id==='game')window.shown=b;return draw.call(this,canvas,b,...rest);};
    });
    await press('jump',true);await press('attack',true);await page.clock.runFor(48);
    await press('jump',false);await press('attack',false);await page.clock.runFor(500);
    await until(()=>document.querySelector('#school-coach')?.dataset.state==='passed');
    if(pad){await press('trial',true);await page.clock.runFor(48);await press('trial',false);}
    else await choose('#school-stomp');
    // Pages fetches the event and its stylesheet on demand. Start counting combat frames after they arrive.
    await page.locator('#match.event-active, #dispatch-load-retry:visible').first().waitFor({timeout:20000});
    assert(!(await page.locator('#dispatch-load-retry').isVisible()), 'Underfoot failed to load on '+device);
    await until(()=>window.shown?.guidedHop && shown.dogs[1].attack?.moveId==='brisketQuake');
    const frame=await page.evaluate(()=>shown.matchFrames);
    await page.clock.runFor(550);assert.equal(await page.evaluate(()=>shown.matchFrames),frame);
    const cue=await page.locator('#match-set').textContent();
    assert.match(cue,touch?/touch jump/i:pad?/tap .+/i:/space/i);
    await press('jump',true);await page.clock.runFor(280);
    assert.equal(await page.evaluate(()=>shown.matchFrames),frame+1);
    await press('jump',false);await page.clock.runFor(800);
    assert(await page.evaluate(()=>shown.stompMissed));await press('attack',true);await page.clock.runFor(50);await press('attack',false);
    await until(()=>document.querySelector('#dialog[data-view="event-result"]')?.open);
    assert.equal(await page.locator('#dialog-title').textContent(),'Event cleared');
    const record=()=>page.evaluate(()=>localStorage.getItem('dog-fight-3.event-best.underfoot'));
    assert.equal(await record(),null);
    await choose('#event-guide');
    await until(()=>window.shown?.eventId==='underfoot' && !shown.guidedHop && shown.dogs[1].attack?.moveId==='brisketQuake');
    await press('jump',true);await page.clock.runFor(32);await press('jump',false);
    await until(()=>window.shown?.stompMissed);await press('attack',true);await page.clock.runFor(48);await press('attack',false);
    await until(()=>document.querySelector('#dialog[data-view="event-result"]')?.open);
    assert.equal(await page.locator('#dialog-title').textContent(),'Event cleared');assert(Number(await record())>0);
    if(device==='keyboard'){
      await choose('#event-board');await page.locator('#school-coach[data-lesson=guard]').waitFor();
      assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('dog-fight-3.school')).passed.includes('air')));
    }else{
      await choose('#event-normal');await until(()=>window.shown?.mode==='solo' && !shown.eventId && shown.matchFrames>45);
      const stock=await page.evaluate(()=>({damage:shown.dogs[0].damage,stocks:shown.dogs.map(f=>f.stocks),cpu:shown.cpuLevel,end:shown.end}));
      assert(stock.damage>0);assert.deepEqual(stock.stocks,[3,3]);assert.equal(stock.cpu,'rookie');assert.equal(stock.end,null);
    }
    console.log('Underfoot from Fight School passed on '+device);
    await page.goto(site+'?hop-read-test#solo/rivals');
    await choose('[data-rival-topic=footwork]');
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(...args){
        if(this.mode==='solo')window.hopBout=this;
        return step.apply(this,args);
      };
    });
    await choose('[data-do=hop-read]');
    await press('left',true);
    await until(()=>window.hopBout?.matchFrames>=12);
    await press('left',false);await press('right',true);await press('attack',true);
    await until(()=>window.hopBout?.matchFrames>=23);
    await press('attack',false);await press('right',false);
    const check=()=>page.evaluate(()=>[hopBout.bot.hopHabit.reads,...hopBout.dogs.map(f=>f.damage)]);
    assert.deepEqual(await check(),[1,0,6.8],device+' drifted out and landed a forward air');
    await page.locator('#pause').click();
    await until(()=>document.querySelector('#dialog-body').textContent.includes('Brisket recognized your short hop'));
    await choose('[data-do=rematch]');
    await press('right',true);
    await until(()=>window.hopBout?.dogs[0].damage>0);
    await press('right',false);
    assert.deepEqual(await check(),[1,9,0],device+' Crown Lift caught the inward drift');
    console.log('Crown Lift caught and baited on '+device);
    await page.goto(site+'?perch-read#solo/rivals');
    await choose('[data-rival-topic=landings]');await page.locator('[data-landing-read=bench]').waitFor();
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      DogFight.Battle.prototype.step=function(...args){
        if(this.mode==='solo')window.techBout=this;
        return step.apply(this,args);
      };
    });
    if(device==='controller')await choose('[data-landing-read=bench]');
    else await page.evaluate(()=>{location.hash='#solo/landing-read/bench';});
    const sh=on=>press('shield',on);
    await until(()=>window.techBout?.matchFrames>=5);
    await sh(true);await until(()=>techBout.matchFrames>=12);await sh(false);
    await until(()=>techBout.dogs[0].damage>45);
    assert.deepEqual(await page.evaluate(()=>[techBout.bot.coveredPlatformMove,...techBout.dogs.map(f=>f.damage)]),['brisketCrown',55,0]);
    await page.locator('#pause').click();
    await until(()=>document.querySelector('#dialog-body').textContent.includes('jumped through the platform with Crown Bump'));
    await choose('[data-do=rematch]');
    await until(()=>window.techBout?.matchFrames>=5 && techBout.dogs[0].damage===45);
    await press('left',true);await sh(true);await until(()=>techBout.matchFrames>=12);await sh(false);
    await until(()=>techBout.matchFrames>=17);await press('left',false);
    await until(()=>techBout.matchFrames>=33);await press('attack',true);await page.clock.runFor(36);await press('attack',false);
    await until(()=>techBout.dogs[1].damage>0);
    assert.deepEqual(await page.evaluate(()=>[techBout.bot.coveredPlatformMove,techBout.dogs[0].damage,...techBout.dogs.map(f=>f.stocks),techBout.end]),['brisketCrown',45,3,3,null]);
    async function edge(route){
      await page.goto(site+'?ledge-fight='+encodeURIComponent(route)+'#solo/'+route);
      await page.evaluate(()=>{
        const step=DogFight.Battle.prototype.step;
        DogFight.Battle.prototype.step=function(...args){
          if(this.mode==='solo' && window.shown!==this){
            window.shown=this;window.edgeEvents=[];
            const send=this.emit;
            this.emit=(type,event)=>{
              if(['hit','sweetSpot','block','ledge'].includes(type))edgeEvents.push([type,event.moveId,event.f.index]);
              send(type,event);
            };
          }
          return step.apply(this,args);
        };
      });
      await until(()=>window.shown?.matchFrames>=6);
    }
    await edge('guard-the-return/fern/left');
    await press('left',true);await press('jump',true);
    await until(()=>shown.matchFrames>=9);
    await press('attack',true);await page.clock.runFor(48);await press('attack',false);
    await until(()=>edgeEvents.some(([type,id,i])=>type==='hit' && id==='pipDiveKick' && i===1));
    await press('jump',false);await press('left',false);
    await edge('guard-the-return/otis/right');
    await press('shield',true);
    await until(()=>edgeEvents.some(([type,id])=>type==='block' && id==='otisside'));
    await until(()=>edgeEvents.some(([type,,i])=>type==='ledge' && i===1));
    await press('shield',false);
    await edge('ledge-trap/fern/right');
    await press('shield',true);await page.clock.runFor(48);await press('shield',false);
    await until(()=>edgeEvents.some(([type,id])=>type==='sweetSpot' && id==='fernSplitStance'));
    await edge('ledge-trap/otis/left');
    await press('attack',true);await page.clock.runFor(48);await press('attack',false);
    await until(()=>edgeEvents.some(([type,id,i])=>type==='hit' && id==='pipRailKick' && i===1));
    console.log('Intercepted Needle Run, blocked Wool Bale, rolled into Split Stance and interrupted Cross Ties on '+device);
    assert.deepEqual(errors,[]);console.log('Planted tech caught, rolling tech escaped and jab punished the missed up air on '+device);
  }finally{await page.close();}
}
module.exports={underfoot};
