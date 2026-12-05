const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Run browser input on hosted Linux.');
const {chromium}=require('playwright-core'),root='http://127.0.0.1:8080/';
async function play(browser,phone){
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:720},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const press=s=>phone?page.locator(s).tap():page.locator(s).click();
  try{
    await page.addInitScript(()=>localStorage.setItem('dog-fight-3.controls',JSON.stringify({keyboard:[{special:'KeyQ'},{}]})));
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await page.goto(root+(phone?'#moves/pip/neutral':''));
    if(!phone){
      assert.equal(await page.evaluate(()=>!!window.FighterSchool),false);
      await press('[data-enter-mode="local"]');await press('#switch-mode');
      await press('#lobby-more');await press('#lobby-moves');await press('[data-guide-section="specials"]');
      await page.route('**/fighter-lessons.js*',r=>r.abort(),{times:1});
      await press('[data-watch-special="neutral"]');await press('#dispatch-load-retry');
    }
    await page.locator('#move-frame').waitFor();
    const frame=()=>page.locator('#move-frame').textContent();
    const cleared=()=>page.evaluate(()=>FighterSchool.cleared(localStorage,'pip-2'));
    assert.equal(await page.locator('#dialog-title').textContent(),'Snap Bark');
    assert.equal(await page.locator('#move-play').textContent(),'Play');
    await page.clock.runFor(500);assert.match(await frame(),/^Frame 0 /);
    await press('#move-step');assert.match(await frame(),/^Frame 1 /);
    await press('#move-speed');await press('#move-play');await page.clock.runFor(1600);
    assert.equal(await page.locator('#move-play').textContent(),'Replay');
    assert.match(await page.locator('#move-caption').textContent(),/Both barks connected/);
    assert.equal(await cleared(),false);
    const bounds=await page.locator('#move-arena').boundingBox();
    assert(Math.abs(bounds.width/bounds.height-16/9)<.04);
    await press('#move-try');
    assert.match(await page.locator('#school-count').textContent(),/Pip · Special alone/);
    await press('#school-retry');await press('#school-example');await page.clock.runFor(3200);
    assert.equal(await cleared(),false);
    await press('#school-next');
    if(phone)await press('[data-touch="special"]');else await page.keyboard.press('q');
    await page.clock.runFor(900);
    assert.equal(await page.locator('#school-coach').getAttribute('data-state'),'passed');assert(await cleared());
    await press('#school-next');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.watchSpecial),'neutral');
    await press('[data-watch-special="neutral"]');assert.match(await page.locator('#move-try').textContent(),/Practice again/);
    await press('#move-back');
    if(!phone){
      await page.keyboard.press('Escape');assert(await page.locator('#lobby').isVisible());
      await press('#start');await page.clock.runFor(3500);await press('#pause');
      const clock=await page.locator('#match-clock').textContent();
      await press('[data-do=moves]');await press('[data-guide-section="specials"]');await press('[data-watch-special="up"]');
      assert.equal(await page.locator('#move-try').count(),0);
      await press('#move-play');await page.clock.runFor(4800);assert.equal(await page.locator('#match-clock').textContent(),clock);
      await page.keyboard.press('Escape');await page.keyboard.press('Escape');
      assert.equal(await page.locator('#dialog').getAttribute('data-view'),'pause');
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
async function downAirs(browser,device,site=root,kinds=['pip','brisket','noodle','clover','fern','otis']){
  const touch=device==='touch',controller=device==='controller';
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1200,height:740},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    if(controller)await page.addInitScript(()=>{
      window.pad={id:'Test controller',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    });
    await page.clock.install({time:new Date('2031-01-01T00:00:00Z')});await page.clock.pauseAt(new Date('2031-01-01T00:00:05Z'));
    const client=touch && await page.context().newCDPSession(page);
    const enter=async(id)=>{
      const el=page.locator(id);await el.waitFor();
      if(touch)return el.tap();
      if(!controller)return el.press('Enter');
      await el.focus();
      for(const on of [true,false]){
        await page.evaluate(v=>Object.assign(pad.buttons[0],{pressed:v,value:Number(v)}),on);
        await page.clock.runFor(32);
      }
    };
    for(const kind of kinds){
      await page.goto(site+'?'+kind+'#moves/'+kind+'/down-air');
      await enter('#move-speed');await enter('#move-play');await page.clock.runFor(2600);
      assert.equal(await page.locator('#move-play').textContent(),'Replay');
      const clear=()=>page.evaluate(id=>FighterSchool.cleared(localStorage,id),kind+'-4');
      assert.equal(await clear(),false);
      await enter('#move-try');
      const steer=async(actions)=>{
        if(touch){
          const points=[];
          for(const [i,action] of actions.entries()){
            const rect=await page.locator('[data-touch='+action+']').boundingBox();assert(rect,action);
            points.push({id:i+1,x:rect.x+rect.width/2,y:rect.y+rect.height/2});
          }
          await client.send('Input.dispatchTouchEvent',{type:points.length?'touchStart':'touchEnd',touchPoints:points});
        }else if(controller){
          await page.evaluate(a=>{
            pad.axes[0]=Number(a.includes('right'));pad.axes[1]=Number(a.includes('down'));
            Object.assign(pad.buttons[2],{pressed:a.includes('attack'),value:Number(a.includes('attack'))});
            Object.assign(pad.buttons[7],{pressed:a.includes('smash'),value:Number(a.includes('smash'))});
            Object.assign(pad.buttons[4],{pressed:a.includes('shield'),value:Number(a.includes('shield'))});
          },actions);
        }else{
          for(const [action,key] of [['down','s'],['attack','j'],['right','d'],['shield','l'],['smash','i']])
            if(actions.includes(action))await page.keyboard.down(key);else await page.keyboard.up(key);
        }
      };
      await steer(['down','attack']);await page.clock.runFor(40);await steer([]);
      if(kind==='fern'){
        await page.clock.runFor(100);await steer(['attack']);await page.clock.runFor(50);await steer([]);
      }
      if(kind==='pip')await steer(['right']);
      await page.clock.runFor(1250);
      if(kind==='pip')await steer([]);
      assert.equal(await page.locator('#school-coach').getAttribute('data-state'),'passed',kind+' '+device);
      assert(await clear());await enter('#school-next');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.watchMove),'down-air');
      assert.equal(await page.locator('[data-guide-section="air"]').getAttribute('aria-pressed'),'true');
      const landings=page.locator('[data-watch-move^=land-]');
      assert.equal(await landings.count(),5);
      await enter('[data-watch-move="land-down"]');
      await enter('#move-touchdown');assert.match(await page.locator('#move-frame').textContent(),/Touchdown \+0f/);
      const normal=await page.evaluate(k=>DogFight.moves[DogFight.kits[k].air.down].land,kind);
      assert.match(await page.locator('#move-caption').textContent(),new RegExp('Canceled · '+Math.ceil(normal/2)+'f'));
      await enter('#move-after');await enter('#move-touchdown');
      assert.match(await page.locator('#move-caption').textContent(),new RegExp('Landed · '+normal+'f'));
      await enter('#move-play');await page.clock.runFor(2400);
      assert.match(await page.locator('#move-caption').textContent(),new RegExp('Shield up '+normal+' frames'));
      await enter('#move-try');
      await steer(['down','attack']);await page.clock.runFor(32);await steer([]);
      for(let n=0;n<20 && !(await page.locator('#school-task').textContent()).includes('Shield now');n++)await page.clock.runFor(16);
      assert.match(await page.locator('#school-task').textContent(),/Shield now/);
      await steer(['shield']);await page.clock.runFor(540);await steer([]);
      assert.equal(await page.locator('#school-coach').getAttribute('data-state'),'passed',kind+' landing '+device);
      assert.match(await page.locator('#school-task').textContent(),new RegExp('Shield up '+Math.ceil(normal/2)+' frames'));
      await enter('#school-next');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.watchMove),'land-down');
      if(kind==='fern'){
        await enter('[data-guide-section="smashes"]');
        assert.equal(await page.locator('[data-watch-move^="smash-"]').count(),3);
        await enter('[data-watch-move="smash-side"]');
        await enter('#move-speed');await enter('#move-play');await page.clock.runFor(3200);
        assert.match(await page.locator('#move-caption').innerText(),/9% damage.*165 px\/s.*Landed/);
        await enter('#move-position');await enter('#move-percent');await enter('#move-charge');
        assert.match(await page.locator('#move-previous').innerText(),/tap at 0%.*165 px\/s/);
        await enter('#move-play');await page.clock.runFor(3800);
        assert.match(await page.locator('#move-caption').innerText(),/Lead heel.*18\.2% damage.*1294 px\/s.*KO/);
        const overflow=await page.locator('#dialog-body').evaluate(el=>el.scrollWidth-el.clientWidth);
        assert(overflow<=1,'Smash guide exceeds dialog width by '+overflow);
        await enter('#move-try');
        assert.match(await page.locator('#school-task').innerText(),/120%/);
        await steer(['right','smash']);await page.clock.runFor(1080);await steer([]);await page.clock.runFor(2300);
        assert.equal(await page.locator('#school-coach').getAttribute('data-state'),'passed',device+' smash');
        assert.match(await page.locator('#school-task').innerText(),/Lead heel.*18\.2% damage.*KO/);
        await enter('#school-next');assert.equal(await page.evaluate(()=>document.activeElement.dataset.watchMove),'smash-side');
      }
      if(kind==='fern' || kind==='otis'){
        if(kind==='fern'){
          await enter('[data-watch-move="smash-side"]');await enter('#move-rival');
        }else{
          await page.goto(site+'?shoulder='+device+'#solo/read-otis');
        }
        await page.locator('#countdown.whiff-read').waitFor();
        assert.match(await page.locator('#countdown').getAttribute('data-caption'),/Hold Shield/);
        await page.evaluate(()=>{
          window.openingContacts=[];
          const battle=DogFight.Battle.prototype,step=battle.step;
          battle.step=function(...args){
            battle.step=step;
            const emit=this.emit;
            this.emit=function(type,event){
              if((type==='hit'||type==='block') && event.f===this.dogs[0])
                openingContacts.push([type,event.moveId]);
              return emit.call(this,type,event);
            };
            return step.apply(this,args);
          };
        });
        const guard=device!=='keyboard';
        if(guard)await steer(['shield']);
        await page.clock.runFor(2840);
        const contact=await page.evaluate(k=>({first:openingContacts[0],move:DogFight.kits[k].smashes.side}),kind);
        assert.deepEqual(contact.first,[guard?'block':'hit',contact.move],kind+' contact '+device);
        const damage=parseFloat(await page.locator('#hud .hud-card .percentage').first().textContent());
        assert.equal(damage,guard?0:kind==='fern'?13:18,kind+' stock opener '+device);
        assert.equal(await page.locator('#countdown.whiff-read').count(),0);
        if(guard)await steer([]);
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={downAirs};
if(require.main===module)(async()=>{const b=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{await play(b,false);await play(b,true);for(const device of ['keyboard','touch','controller'])await downAirs(b,device);}finally{await b.close();}
})().catch(e=>{console.error(e);console.log('::error::'+e.stack.replaceAll('\n','%0A'));process.exitCode=1;});
