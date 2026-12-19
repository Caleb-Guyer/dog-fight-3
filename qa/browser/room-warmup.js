'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const root='http://127.0.0.1:8080/pack.html';
async function open(browser,mobile){
  const page=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1024,height:650}});
  page.setDefaultTimeout(20000);
  await page.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
    const res=await r.fetch();
    await r.fulfill({response:res,body:await res.text()+
      "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}})}};"});
  });
  return page;
}
async function practice(browser,trial){
  const mobile=trial===1,host=await open(browser,mobile),guest=await open(browser,false),errors=[];
  try{
    for(const p of [host,guest])p.on('pageerror',e=>errors.push(e.message));
    await host.goto(root);
    const press=selector=>mobile?host.locator(selector).tap():host.locator(selector).click();
    await press('[data-dog=otis]');await press(mobile?'#quick':'#create');
    await host.locator('#warmup').waitFor();
    const code=await host.locator('#address').innerText();
    await press('#stage');await press('[data-vote=nightmail]');
    const rules=()=>host.evaluate(()=>['#room-stocks','#room-clock','#stage','#address'].map(sel=>{
      const e=document.querySelector(sel);return e.tagName==='SELECT'?e.value:e.textContent;
    }));
    const picks=await rules();
    const records=()=>host.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith(FightRecords.prefix)));
    const before=await records();
    await press('#warmup');await host.locator('#arena').waitFor();
    assert.match(await host.locator('#stage-title').textContent(),/Warm-up.*Night Mail/);
    assert.match(await host.locator('#hud').innerText(),/otis/i);
    await press('#fight-menu');await press('#exit');
    assert.deepEqual(await rules(),picks);
    await press('#warmup');await host.locator('#arena').waitFor();
    await guest.addInitScript(()=>{
      const t=window.at={},now=()=>Math.round(performance.now());
      const monitor=new MutationObserver(()=>{
        const panel=document.querySelector('#select');
        if(panel && !panel.inert)t.menu??=now();
        if(document.querySelectorAll('#seats li').length===2){
          t.joined=now();monitor.disconnect();
        }
      });
      monitor.observe(document,{subtree:true,childList:true,attributeFilter:['inert']});
      document.addEventListener('click',e=>{if(e.target.id==='ready')t.ready=now();},true);
    });
    if(trial===1)await guest.addInitScript(()=>{sessionStorage.df3Meter='1';});
    await guest.goto(root+'?room='+encodeURIComponent(code));
    await guest.waitForFunction(()=>window.at.joined);
    await host.locator('#ready').waitFor();
    assert(await host.locator('#arena').isHidden());
    assert.equal(await host.locator('#seats [data-ready=true]').count(),0);
    assert.equal(await host.locator('#warmup').isVisible(),false);
    assert.deepEqual(await rules(),picks);assert.deepEqual(await records(),before);
    const readyGuest=guest.locator('#ready');
    if(trial){
      await press('#home');
      await host.locator('#room-stay:focus').waitFor();
      assert.equal(await host.locator('#room-prompt-title').innerText(),'Close room?');
      await press('#room-stay');
      await press('#seat-controls');
      assert(await host.locator('#room-prompt').evaluate(d=>d.scrollWidth<=d.clientWidth && d.scrollHeight<=d.clientHeight));
      await press('#room-stay');
      await guest.locator('#switch-mode').click();
      assert.equal(await guest.locator('#room-prompt-title').innerText(),'Leave room?');
      await guest.keyboard.press('Escape');
      await guest.evaluate(()=>{
        const pad={mapping:'standard',connected:true,index:0,id:'Standard test controller',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
        window.pressPad=async n=>{
          for(const pressed of [true,false]){
            pad.buttons[n]={pressed,value:Number(pressed)};
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
          }
        };
        const saved=PlayerProfiles.capture(FightControls.load(),0,[false,true,true,true],'Arcade keys');
        saved.keyboard.smash='KeyV';saved.keyboard.jump='KeyB';
        saved.keyboard.right='KeyH';saved.pad.jump=2;saved.pad.attack=0;
        if(!PlayerProfiles.write(localStorage,saved.name,saved))throw Error('Profile save failed');
      });
      await guest.locator('#seat-controls').click();
      const chooser=guest.locator('#room-profile');
      await chooser.selectOption({label:'Arcade keys'});
      assert.deepEqual(await guest.locator('#room-buttons tr').nth(0).locator('td').allTextContents(),['Jump','B','X']);
      assert.deepEqual(await guest.locator('#room-buttons tr').nth(8).locator('td').allTextContents(),['Move right','H','Stick right']);
      const style=guest.locator('#room-style');
      assert.equal(await style.innerText(),'Double-tap to dash · Up also jumps · Right stick tilts · Hold Attack to charge');
      assert.deepEqual(await guest.locator('#room-buttons tr').nth(4).locator('td').allTextContents(),['Smash','V','RT']);
      const moves=guest.locator('#room-moves');
      await chooser.focus();
      await guest.evaluate(()=>pressPad(13));
      await guest.locator('#room-moves:focus').waitFor();
      for(let i=0;i<10&&await moves.evaluate(e=>e.scrollTop+e.clientHeight<e.scrollHeight-1);i++)
        await guest.evaluate(()=>pressPad(13));
      assert(await moves.evaluate(e=>e.scrollTop>0 && e.clientHeight+e.scrollTop>=e.scrollHeight-1 && e.scrollWidth<=e.clientWidth));
      await guest.evaluate(()=>pressPad(0));
      await guest.locator('#room-confirm:focus').waitFor();
      await guest.evaluate(()=>pressPad(0));
      assert.equal(await guest.evaluate(()=>localStorage.getItem('dog-fight-3.controls')),null);
      assert.equal(await guest.locator('#address').innerText(),code);
      assert.deepEqual(await rules(),picks);
      assert.equal(await host.locator('#seats [data-ready=true]').count(),0);
      assert(!/Arcade keys/.test(await host.locator('#seats').innerText()));
    }
    await guest.evaluate(()=>{
      const proto=DogPack.PackRollback.prototype,tick=proto.tick;
      proto.tick=function(input){
        at.fight??=Math.round(performance.now());
        const f=this.world.dogs[this.mine],x=f.x;
        if(this.head>=this.openingFrames){
          if(input.x>0 && !at.firstStep)at.firstStep=input.x;
          if(input.jump && input.y<0)at.flick=true;
          if(input.jump && !input.y)at.jump=true;
          if(input.smash)at.smash=true;
          if(input.aimStick && input.tiltMode && input.smashY<0)at.tilt=true;
          if(input.attack && !input.quickAttack)at.heldAttack=true;
        }
        const ok=tick.call(this,input);
        if(this.head>this.openingFrames && ok && input.x>0 && f.x>x)at.moved??=Math.round(performance.now());
        return ok;
      };
    });
    await readyGuest.click();
    await host.waitForFunction(()=>!!document.querySelector('#seats [data-ready=true]'));
    if(trial){
      await guest.locator('#seat-controls').click();
      assert.equal(await guest.locator('#room-profile').inputValue(),'2');
      await guest.locator('#room-profile').selectOption('1');
    }
    await press('#ready');await guest.locator('#arena').waitFor();
    assert(await guest.locator('#room-prompt').isHidden());
    const right=trial?'h':'d';
    await guest.keyboard.down(right);await guest.waitForFunction(()=>window.at.moved);await guest.keyboard.up(right);
    if(trial){
      for(const [key,action] of [['w','flick'],['b','jump'],['v','smash'],['t','tilt'],['j','heldAttack']]){
        await guest.keyboard.down(key);await guest.waitForFunction(a=>window.at[a],action);await guest.keyboard.up(key);
      }
      const step=await guest.evaluate(()=>at.firstStep);
      assert(step>0 && step<.6,'Expected walking speed at Go, got '+step);
    }
    const at=await guest.evaluate(()=>at);
    assert(at.joined>0 && at.menu<=at.joined && at.ready>=at.joined && at.fight>at.ready && at.moved>at.fight);
    console.log('::notice::'+JSON.stringify({trial,at,countdownAndMove:at.moved-at.fight}));
    await guest.locator('#fight-menu').click();await guest.locator('#exit').click();
    await host.locator('#warmup').waitFor();
    assert.equal(await host.locator('#address').innerText(),code);
    if(trial===1){
      await guest.goto(new URL('help.html#timing',root).href);
      const readings=await guest.locator('#readings').innerText();
      assert.match(readings,/Group invite · lobby in [0-9.]+ s · Direct/);
      assert.match(readings,/Group fight .*p95 .*p99/);
      assert(!readings.includes(code));
      assert(!(await guest.evaluate(()=>sessionStorage['df3Times.'+document.documentElement.dataset.build])).includes(code));
    }
    if(trial===2){
      await press('#switch-mode');await press('#room-confirm');
      await host.waitForURL(new URL('index.html#solo',root).href);
      await host.locator('#lobby #start').waitFor();
    }
    assert.deepEqual(errors,[]);
    return at;
  }finally{await Promise.all([host,guest].map(p=>p.context().close()));}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),
    args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  try{
    const runs=[];
    for(let trial=0;trial<3;trial++)runs.push(await practice(browser,trial));
    const med=k=>runs.map(t=>t[k]).sort((a,b)=>a-b)[1];
    console.log('::notice::Direct invite, cold guest, median ms',med('menu'),med('joined'),med('ready'),med('fight'),med('moved'));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
