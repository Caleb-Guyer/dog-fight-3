'use strict';
const assert=require('node:assert/strict');
async function jabLesson(browser,site,dog,device){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner for browser input.');
  const touch=device==='touch',pad=device==='controller';
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    if(pad)await page.addInitScript(()=>{
      const state={id:'Hosted standard controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[state]});
      window.jabPad=(actions,on)=>{
        for(const a of actions){
          if(a==='right')state.axes[0]=on?1:0;
          else Object.assign(state.buttons[{jump:0,attack:2,grab:3,shield:4,challenge:11}[a]],{pressed:on,value:Number(on)});
        }
      };
    });
    const cdp=touch?await page.context().newCDPSession(page):null;
    const enter=selector=>touch?page.locator(selector).tap():page.locator(selector).press('Enter');
    async function tap(...actions){
      const keys={attack:'j',right:'d',jump:'Space',grab:'u'};
      if(touch){
        const points=await Promise.all(actions.map((a,i)=>page.locator('[data-touch='+a+']').evaluate((el,id)=>{
          const box=el.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
          if(!el.contains(document.elementFromPoint(x,y)))throw Error('Covered touch action '+el.dataset.touch);
          return {id,x,y};
        },i+1)));
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
      }else if(pad)await page.evaluate(a=>jabPad(a,true),actions);
      else for(const a of actions)await page.keyboard.down(keys[a]);
      await page.clock.runFor(32);
      if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      else if(pad)await page.evaluate(a=>jabPad(a,false),actions);
      else for(const a of actions)await page.keyboard.up(keys[a]);
      await page.clock.runFor(650);
    }
    async function watchRival(){
      await page.evaluate(()=>{
        const proto=DogFight.Battle.prototype,step=proto.step;
        window.jabMatch={hits:[],roster:[],stocks:[]};
        proto.step=function(...args){
          if(this.mode!=='solo' || this.cpuLevel!=='rival')return step.apply(this,args);
          const record=window.jabMatch,emit=this.emit;
          if(!record.roster.length){
            record.roster=this.dogs.map(f=>f.kind);
            record.stocks=this.dogs.map(f=>f.stocks);
          }
          this.emit=(name,event)=>{
            if(['hit','block','grabCatch'].includes(name))record.hits.push([name,event.moveId,!!event.shielded]);
            return emit.call(this,name,event);
          };
          try{return step.apply(this,args);}finally{this.emit=emit;}
        };
      });
    }
    async function checkFight(){
      if(dog==='otis'){
        for(let i=0;i<100;i++){
          await page.clock.runFor(48);
          if(await page.evaluate(()=>jabMatch.hits.some(h=>h[1]==='otisCollarTug')))break;
        }
        if(touch){
          const b=await page.locator('[data-touch=shield]').boundingBox();
          assert(b,'Touch shield is visible');
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
        }else await page.evaluate(()=>jabPad(['shield'],true));
        await page.clock.runFor(950);
        if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        else await page.evaluate(()=>jabPad(['shield'],false));
      }else await page.clock.runFor(3700);
      const match=await page.evaluate(()=>jabMatch);
      assert.deepEqual(match.roster,dog==='fern'?['brisket','fern']:['pip','otis']);
      assert.deepEqual(match.stocks,[3,3]);
      if(dog==='fern')assert.deepEqual(match.hits.slice(0,2).map(h=>h[1]),['fernToeFlick','fernSlipstream']);
      else{
        assert.deepEqual(match.hits.slice(0,2).map(h=>h[1]),['otisPawPat','otisCollarTug']);
        assert.deepEqual(match.hits[2],['grabCatch','brisketBearHug',true],JSON.stringify(match));
        assert.equal(match.hits[3][1],'brisketYardHeave');
      }
    }
    await page.clock.install({time:new Date('2031-03-01Z')});
    await page.clock.pauseAt(new Date('2031-03-01T00:00:02Z'));
    await page.goto(site+'#moves/'+dog+'/jab-chain');await page.locator('#move-arena').waitFor();
    await enter('#move-play');await page.clock.runFor(3500);
    const fern=dog==='fern';
    assert.match(await page.locator('#move-caption').textContent(),fern?/Stride Kick.*10%/:/Yard Gate.*17%/);
    await enter('#move-branch');await enter('#move-play');await page.clock.runFor(4200);
    assert.match(await page.locator('#move-caption').textContent(),fern?/Slipstream.*9%/:/Yard Heave.*19%/);
    await enter('#move-try');await page.locator('#school-guide').waitFor();await page.clock.runFor(3000);
    await tap('attack');
    if(fern){
      assert.match(await page.locator('#school-task').textContent(),/Toe Flick connected/);
      await tap('right','jump','attack');
    }else{
      assert.match(await page.locator('#school-task').textContent(),/Collar Tug/);await tap('attack');
      assert.match(await page.locator('#school-task').textContent(),/Pip raised his shield/);await tap('grab');
      assert.match(await page.locator('#school-task').textContent(),/Choose a direction/);await tap('right');
    }
    const coach=page.locator('#school-coach');
    assert.equal(await coach.getAttribute('data-state'),'passed',await page.locator('#school-task').textContent());
    assert.equal(await page.evaluate(k=>localStorage.getItem('dog-fight-3.fighter-lesson.'+k+'-20'),dog),'1');
    assert.match(await page.locator('#school-stomp').innerText(),new RegExp('Face Rival '+(fern?'Fern':'Otis'),'i'));
    if(pad){
      await watchRival();await page.evaluate(()=>jabPad(['challenge'],true));await page.clock.runFor(32);
      await page.evaluate(()=>jabPad(['challenge'],false));await checkFight();assert.deepEqual(errors,[]);return;
    }
    await enter('#school-guide');await page.clock.runFor(3000);
    assert.equal(await page.locator('#school-guide').textContent(),'Pause at follow-ups');
    await tap('attack');await page.clock.runFor(1700);assert.equal(await coach.getAttribute('data-state'),'retry');
    await enter('#school-list');
    const row=page.locator('[data-watch-move="jab-chain"]');await row.waitFor();
    assert(await row.evaluate(el=>document.activeElement===el));assert.equal(await row.count(),1);
    await enter('[data-watch-move="jab-chain"]');await enter('#move-branch');await enter('#move-back');
    assert(await row.evaluate(el=>document.activeElement===el));
    await page.goto(site+'#solo/jab-rival/'+dog);await page.locator('#pause').waitFor();await watchRival();await checkFight();
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={jabLesson};
