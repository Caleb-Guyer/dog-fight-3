'use strict';
const assert=require('node:assert/strict');

async function arcadeKeys(browser,site,capture=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const press=key=>page.keyboard.press(key);
  const padButton=async (button,on)=>{
    await page.evaluate(([i,v])=>Object.assign(pad.buttons[i],{pressed:v,value:Number(v)}),[button,on]);
    await page.clock.runFor(36);
  };
  const pulse=async i=>{await padButton(i,true);await padButton(i,false);};
  try{
    await page.addInitScript(()=>{
      localStorage.setItem('dog-fight-3.controls',JSON.stringify({keyboard:[{attack:'KeyB'}],prefs:[[true,false,false,true]]}));
      window.pad={id:'Spare controller',index:0,axes:[0,0,0,0],mapping:'standard',connected:true,
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    });
    await page.clock.install({time:new Date('2031-02-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-02-01T00:00:04Z'));
    await page.goto(site);
    if(await page.locator('#welcome-play:focus').count()){
      await press('d');await press('d');await press('b');
    }
    await page.locator('#home-adventure:focus').waitFor();
    await press('d');
    const row=await page.evaluate(()=>[...document.querySelectorAll('.mode-rack button')].indexOf(document.activeElement));
    assert(row>=0);
    for(let i=row;i!==2;i+=i>2?-1:1)await press(i>2?'w':'s');
    await page.locator('[data-enter-mode=local]:focus').waitFor();await press('b');
    await page.locator('#couch-start:visible').waitFor();
    await page.evaluate(()=>{
      const sim=DogPack.PackBattle.prototype.frame;
      DogPack.PackBattle.prototype.frame=function(inputs){
        if(window.bout!==this){window.bouts=(window.bouts || 0)+1;window.bout=this;window.firstInputs=inputs.map(i=>i.attack||i.jump);}
        return sim.call(this,inputs);
      };
    });
    assert.match(await page.locator('#couch-hint').innerText(),/B ready/);
    await press('d');
    const mirrors=page.locator('[data-dog=brisket] .roster-seats i');
    assert.deepEqual((await mirrors.allTextContents()).sort(),['P1','P2']);
    await press('b');await press('d');assert.equal(await mirrors.count(),2);
    await press('ArrowRight');await press(',');await page.locator('#stage-ballot[open]').waitFor();
    await press('.');assert(!(await page.locator('#stage-ballot').isVisible()));
    await press('k');await press('d');await press('b');await page.locator('#stage-ballot[open]').waitFor();
    await press('w');await page.locator('#couch-series:focus').waitFor();
    await press('d');await page.locator('#button-check-toggle:focus').waitFor();
    await press('b');assert.equal(await page.locator('#button-check-toggle').getAttribute('aria-pressed'),'true');
    await press('d');await page.locator('#match-rules-toggle:focus').waitFor();await press(',');
    await page.locator('#score-choices [value="3"]:focus').waitFor();
    await press('ArrowRight');await press('ArrowRight');await press(',');
    assert.equal(await page.locator('#couch-stocks').inputValue(),'time');
    await press('s');await page.locator('#clock-choices [value="7"]:focus').waitFor();
    await press('a');await press('a');await press('b');
    assert.equal(await page.locator('#couch-clock').inputValue(),'3');
    await press('.');assert.match(await page.locator('#ballot-rule').textContent(),/Time Battle · 3 min/);
    // Return to three stocks and seven minutes from the cabinet buttons before the stock set below.
    await press('b');await press('a');await press('a');await press('b');
    await press('s');await press('d');await press('d');await press('b');await press('k');
    assert.match(await page.locator('#ballot-rule').textContent(),/3 stocks each · 7 min/);
    await press('a');await page.locator('#button-check-toggle:focus').waitFor();
    await press('s');await press('s');const map=await page.evaluate(()=>document.activeElement.dataset.vote);
    assert(map && map!=='random');await press(',');await page.clock.runFor(300);
    assert.match(await page.locator('#stage-title').innerText(),/^Button check/);
    const card=page.locator('#hud .return-cue');assert.match(await card.nth(0).innerText(),/Hold L \+ K/);
    await page.keyboard.down('d');await page.clock.runFor(36);
    assert.match(await card.nth(0).innerText(),/Walk →/);
    await page.keyboard.up('d');await page.clock.runFor(36);
    await page.keyboard.down('d');await page.clock.runFor(36);
    assert.match(await card.nth(0).innerText(),/Dash →/);
    await page.keyboard.up('d');await page.clock.runFor(100);
    await page.keyboard.down('Space');await page.keyboard.down('b');await page.clock.runFor(36);
    assert.match(await card.nth(0).innerText(),/Jump \+ Attack/);
    await page.keyboard.up('Space');await page.keyboard.up('b');
    await page.keyboard.down('l');await page.keyboard.down('k');await page.clock.runFor(640);
    assert.match(await card.nth(0).innerText(),/Ready/);assert.equal(await page.locator('#match-clock').isVisible(),false);
    await page.keyboard.down('/');await page.keyboard.down('.');await page.clock.runFor(640);
    assert.doesNotMatch(await page.locator('#stage-title').innerText(),/Button check/);
    assert.equal(await page.locator('#call').innerText(),'3');
    for(const key of ['l','k','/','.'])await page.keyboard.up(key);
    await page.clock.runFor(1600);
    assert(await page.evaluate(()=>bout.dogs.every(f=>f.stocks===3 && !f.damage && !f.shield && !f.attack)));
    assert.equal(await page.locator('#match-clock').isVisible(),true);
    assert.deepEqual(await page.evaluate(()=>firstInputs),[false,false]);
    const lineup=await page.evaluate(()=>bout.dogs.map(f=>f.skin));assert.deepEqual(lineup,['noodle','noodle']);
    await pulse(9);assert(!(await page.locator('#break').isVisible()),'An unassigned controller cannot pause the duel');
    await press('p');await page.locator('#resume:focus').waitFor();await press('s');await page.locator('#sound:focus').waitFor();
    await press('.');await page.locator('#ring:focus').waitFor();
    async function finish(){
      await page.evaluate(()=>{const f=bout.dogs[1];f.stocks=1;bout.knockouts([f]);});
      await page.clock.runFor(40);await page.locator('#result[open]').waitFor();
    }
    await finish();await press(',');await page.clock.runFor(1600);
    assert.equal(await page.evaluate(()=>bouts),3);
    assert.deepEqual(await page.evaluate(()=>bout.dogs.map(f=>f.skin)),lineup);
    await finish();await press('k');await page.locator('#couch-start:visible').waitFor();
    assert.equal(await page.locator('#couch-slots [data-ready=true]').count(),0);
    // Assign the second seat to a controller and keep the text editor owned by P1.
    await page.locator('#couch-slots [data-slot="1"]').click();await page.locator('#couch-source').selectOption('pad0');
    await page.locator('#couch-slots [data-slot="0"]').click();const tag=page.locator('#couch-tag');await tag.fill('Bee');
    await pulse(14);assert.equal(await tag.inputValue(),'Bee');assert.equal(await page.locator('#couch-edit').textContent(),'P1');
    await tag.press('Tab');assert.equal(await page.evaluate(()=>localStorage.getItem('dog-fight-3.tag.0')),'Bee');
    await page.locator('#couch-slots [data-slot="0"]').focus();await pulse(0);
    // The controller confirms again at the same moment P1 locks in with the keyboard.
    await page.evaluate(()=>Object.assign(pad.buttons[0],{pressed:true,value:1}));
    await press('b');await page.clock.runFor(100);await page.locator('#stage-ballot[open]').waitFor();
    await padButton(0,false);await pulse(1);
    await page.setViewportSize({width:390,height:844});await page.clock.runFor(60);
    if(capture)await page.screenshot({path:'pack-couch-keyboard-phone.png'});
    for(const chip of await page.locator('.roster-seats i').all()){
      assert(await chip.evaluate(c=>{const r=c.getBoundingClientRect(),b=c.closest('button').getBoundingClientRect();return r.left>=b.left && r.right<=b.right && r.bottom<=b.bottom+1;}));
    }
    // Carry tags and the station assignments through a full cabinet set.
    await page.locator('#couch-stocks').selectOption('1');
    await page.locator('#couch-clock').selectOption('0');
    await page.locator('#couch-start').press('Enter');
    await page.locator('#stage-ballot[open]').waitFor();
    for(let i=0;i<12 && !await page.locator('#couch-series:focus').count();i++)await press('w');
    await page.locator('#couch-series:focus').waitFor();
    assert.equal(await page.locator('#couch-series').getAttribute('aria-pressed'),'false');
    await press('b');assert.equal(await page.locator('#couch-series').getAttribute('aria-pressed'),'true');
    await press('s');await page.locator('[data-vote=random]:focus').waitFor();
    await pulse(0);await page.clock.runFor(1800);
    const opener=await page.locator('#stage-title').innerText();assert.match(opener,/^Game 1 · /);
    async function lose(indices){
      await page.evaluate(ids=>bout.knockouts(ids.map(i=>bout.dogs[i])),indices);
      await page.clock.runFor(60);await page.locator('#result[open]').waitFor();
    }
    const scores=()=>page.locator('#standings tbody td:last-child').allTextContents();
    await lose([0,1]);assert.deepEqual(await scores(),['0','0']);
    assert.equal(await page.locator('#rematch').innerText(),'Replay game 1');
    await press('b');await page.clock.runFor(1800);assert.equal(await page.locator('#stage-title').innerText(),opener);
    await lose([1]);assert.deepEqual(await scores(),['1','0']);
    const photo=page.locator('#result-photo');
    assert(await photo.isVisible());
    assert(await photo.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0)));
    assert.match(await page.locator('#rematch-state').innerText(),/P2/);
    await press('b');await page.locator('#stage-ballot[open]').waitFor();
    assert.match(await page.locator('#ballot-rule').innerText(),/P2/);
    assert(await page.locator('#couch-series').isHidden());
    const current=await page.evaluate(()=>document.activeElement.dataset.vote);
    await press('s');await press('b');assert.equal(await page.evaluate(()=>document.activeElement.dataset.vote),current);
    await pulse(1);await page.locator('#rematch:focus').waitFor();
    await pulse(0);await page.locator('#stage-ballot[open]').waitFor();
    await pulse(0);await page.clock.runFor(1800);
    assert.match(await page.locator('#stage-title').innerText(),/^Game 2 · /);
    await lose([0]);assert.deepEqual(await scores(),['1','1']);
    await pulse(0);await page.locator('#stage-ballot[open]').waitFor();
    assert.match(await page.locator('#ballot-rule').innerText(),/Bee/);
    await pulse(0);assert(await page.locator('#stage-ballot').isVisible());
    await press('b');await page.clock.runFor(1800);
    await lose([1]);assert.equal(await page.locator('#winner').innerText(),'Bee wins the set');
    assert.deepEqual(await scores(),['2','1']);
    assert(await page.locator('#result').evaluate(el=>el.scrollWidth<=el.clientWidth));
    if(capture)await page.screenshot({path:'pack-couch-set-result.png'});
    await press('b');await page.locator('#stage-ballot[open]').waitFor();
    await press('b');await page.clock.runFor(1800);
    assert.match(await page.locator('#stage-title').innerText(),/^Game 1 · /);
    await lose([0]);assert.deepEqual(await scores(),['1','0']);
    await press('k');await page.locator('#couch-start:visible').waitFor();
    await page.goto(site+'pack.html?local&set=2');
    await page.locator('#couch-start').press('Enter');
    assert.equal(await page.locator('#couch-series').getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
async function cabinetTouch(browser,site){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Run on hosted Linux.');
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
    await p.clock.install({time:new Date('2032-06-01T00:00:00Z')});await p.clock.pauseAt(new Date('2032-06-01T00:00:04Z'));
    await p.addInitScript(()=>{
      window.pad={index:2,id:'Cabinet',connected:true,mapping:'standard',axes:[],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[null,null,pad.connected?pad:null]});
    });
    await p.goto(site+'pack.html?local&check&set=2');
    await p.locator('#couch-slots [data-slot="1"]').tap();await p.locator('#couch-source').selectOption('pad2');
    await p.locator('#couch-stocks').selectOption('1');await p.locator('#couch-start').tap();
    await p.locator('[data-vote=nightmail]').tap();await p.clock.runFor(120);
    const cues=p.locator('#hud .return-cue');
    assert.equal(await cues.nth(0).innerText(),'Hold Shield + Special');assert.equal(await cues.nth(1).innerText(),'Hold LB + B');
    const chord=on=>p.evaluate(on=>{for(const i of [1,4])Object.assign(pad.buttons[i],{pressed:on,value:+on});},on);
    await chord(true);await p.clock.runFor(600);assert.equal(await cues.nth(1).innerText(),'✓ Ready');
    await p.evaluate(()=>pad.connected=false);await p.clock.runFor(50);
    await p.locator('#break[open]').waitFor();await chord(false);await p.evaluate(()=>pad.connected=true);await p.clock.runFor(50);
    await p.locator('#resume').tap();await p.clock.runFor(30);assert.notEqual(await cues.nth(1).innerText(),'✓ Ready');
    const cdp=await p.context().newCDPSession(p);
    const points=await Promise.all(['shield','special'].map(async(key,i)=>{
      const box=await p.locator('#touch [data-key='+key+']').boundingBox();return {x:box.x+box.width/2,y:box.y+box.height/2,id:i+1};
    }));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});await p.clock.runFor(620);
    assert.equal(await cues.nth(0).innerText(),'✓ Ready');
    await chord(true);await p.clock.runFor(620);assert.equal(await p.locator('#stage-title').innerText(),'Game 1 · Night Mail');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await chord(false);await p.clock.runFor(1600);
    assert.deepEqual(await p.locator('#hud .stock-count').allTextContents(),['1♥','1♥']);
    assert(await p.locator('#match-clock').isVisible());assert(await p.locator('#result').isHidden());
  }finally{await p.close();}
}
async function counterpickPads(browser,site,capture=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux.');
  const p=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
  try{
    await p.addInitScript(()=>{
      window.pads=[0,1].map(index=>({id:'Duel pad '+index,index,connected:true,mapping:'standard',
        axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
      Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
    });
    await p.clock.install({time:new Date('2032-11-01Z')});await p.clock.pauseAt(new Date('2032-11-01T00:00:01Z'));
    await p.goto(site+'pack.html?local&set=2');await p.clock.runFor(50);
    const pulse=async(seat,key)=>{
      for(const on of [true,false]){
        await p.evaluate(([i,k,v])=>Object.assign(pads[i].buttons[k],{pressed:v,value:+v}),[seat,key,on]);
        await p.clock.runFor(36);
      }
    };
    const upToChange=async i=>{
      for(let n=0;n<18 && !await p.locator('#change-set-fighter:focus').count();n++)await pulse(i,12);
      await p.locator('#change-set-fighter:focus').waitFor();await pulse(i,0);
      await p.locator('#set-roster[open]').waitFor();
    };
    async function runOff(i){
      await p.evaluate(i=>pads[i].axes[0]=i?1:-1,i);
      for(let n=0;n<14 && !await p.locator('#result[open]').count();n++)await p.clock.runFor(660);
      await p.evaluate(i=>pads[i].axes[0]=0,i);await p.clock.runFor(50);
      await p.locator('#result[open]').waitFor();
    }
    await pulse(0,9);await pulse(1,9);
    for(const i of [0,1])assert.match(await p.locator('#couch-slots [data-slot="'+i+'"]').getAttribute('aria-label'),new RegExp('Pad '+(i+1)));
    await pulse(0,0);await pulse(1,0);await p.locator('[data-vote=random]:focus').waitFor();
    assert(await p.locator('#change-set-fighter').isHidden());
    // Select a one-stock duel using the first station's own menu buttons.
    for(const key of [12,15,15,0])await pulse(0,key);
    await p.locator('#stage-rules:visible').waitFor();
    for(let n=0;n<6 && !await p.locator('#score-choices button[value="1"]:focus').count();n++)await pulse(0,14);
    await p.locator('#score-choices button[value="1"]:focus').waitFor();
    for(const key of [0,13,13,0,13,0])await pulse(0,key);
    await p.locator('#arena:visible').waitFor();await p.clock.runFor(1420);
    await runOff(1);assert.match(await p.locator('#winner').innerText(),/P1 wins/);
    await pulse(1,0);await upToChange(1);
    for(const [width,height] of [[1280,720],[390,844]]){
      await p.setViewportSize({width,height});await p.clock.runFor(35);
      if(capture)await p.screenshot({path:'pack-counterpick-'+width+'.png'});
      const size=await p.locator('#set-roster').evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]);
      assert(size[1]<=size[0]+1 && size[3]<=size[2]+1,'Roster fit at '+width+'×'+height+' (client/scroll): '+size);
      assert.equal(await p.locator('#set-dogs button').count(),6);
    }
    assert.match(await p.locator('#set-matchup').innerText(),/Game 2 · 0–1 vs Pip/);
    await pulse(0,15);await pulse(0,0);await p.locator('[data-counter-dog=brisket]:focus').waitFor();
    await pulse(1,14);await pulse(1,0);assert.match(await p.locator('#change-set-fighter').innerText(),/Pip/);
    await pulse(1,1);await p.locator('#rematch:focus').waitFor();
    await pulse(1,0);assert.match(await p.locator('#change-set-fighter').innerText(),/Brisket/);
    await upToChange(1);await pulse(1,14);await pulse(1,0);
    await pulse(1,0);await p.clock.runFor(1450);
    assert.match(await p.locator('#stage-title').innerText(),/^Game 2/);
    assert.deepEqual(await p.locator('#hud .fighter-mug img').evaluateAll(imgs=>imgs.map(i=>i.src)),
      await p.evaluate(()=>[DogArt.portrait('pip',0),DogArt.portrait('pip',1)]));
    await runOff(0);await pulse(0,0);await upToChange(0);
    assert.match(await p.locator('#set-matchup').innerText(),/Game 3 · 1–1 vs Pip/);
    // The touch roster can choose a new dog for the losing station too.
    await p.locator('[data-counter-dog=otis]').tap();await pulse(0,0);await p.clock.runFor(1450);
    assert.match(await p.locator('#hud > div').first().getAttribute('aria-label'),/Otis/);
    await runOff(1);assert.match(await p.locator('#winner').innerText(),/P1 wins the set/);
    await pulse(1,1);await p.locator('#couch-start:visible').waitFor();
    assert.deepEqual(errors,[]);console.log('Two joined controllers played a three-game set with a mirror counterpick and a new deciding matchup.');
  }finally{await p.close();}
}
module.exports={arcadeKeys,cabinetTouch,counterpickPads};
