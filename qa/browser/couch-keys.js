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
      localStorage.setItem('dog-fight-3.controls',JSON.stringify({keyboard:[{attack:'KeyB'}]}));
      window.pad={id:'Spare controller',index:0,axes:[0,0,0,0],mapping:'standard',connected:true,
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    });
    await page.clock.install({time:new Date('2031-02-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2031-02-01T00:00:04Z'));
    await page.goto(site);await page.locator('[data-enter-mode=local]').press('Enter');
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
    await press('s');const map=await page.evaluate(()=>document.activeElement.dataset.vote);
    assert(map && map!=='random');await press(',');await page.clock.runFor(1600);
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
    assert.equal(await page.evaluate(()=>bouts),2);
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
module.exports={arcadeKeys};
