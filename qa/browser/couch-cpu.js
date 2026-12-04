'use strict';
const assert=require('node:assert/strict');
async function couchCpu(browser,site){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Run on hosted Linux.');
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
  const press=key=>p.keyboard.press(key);
  async function padButton(button,on){
    await p.evaluate(([b,down])=>Object.assign(pad.buttons[b],{pressed:down,value:Number(down)}),[button,on]);
    await p.clock.runFor(34);
  }
  async function pulse(i){await padButton(i,true);await padButton(i,false);}
  try{
    await p.clock.install({time:new Date('2031-05-01T00:00:00Z')});
    await p.clock.pauseAt(new Date('2031-05-01T00:00:03Z'));
    await p.addInitScript(()=>{
      window.pad={index:0,id:'Xbox Wireless Controller',mapping:'standard',axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    });
    await p.goto(site+'pack.html?local&cpu=rival');
    assert.equal(await p.locator('#couch-level').inputValue(),'rival');
    assert(await p.locator('#couch-name-row').isHidden());
    await p.evaluate(()=>{
      const open=DogPack.PackBattle.prototype.openSmashSpar;
      DogPack.PackBattle.prototype.openSmashSpar=function(){
        open.call(this);window.sparWorld=this;window.contacts=[];window.sparCount=(window.sparCount||0)+1;
        const emit=this.emit;this.emit=(t,e)=>{if(['hit','block','grabCatch'].includes(t))contacts.push(e.moveId);emit(t,e);};
      };
    });
    await p.locator('#couch-spar').press('Enter');
    async function swing(){
      await p.clock.runFor(1150);await press('i');await p.clock.runFor(850);
      return p.evaluate(()=>contacts[0]);
    }
    assert.equal(await swing(),'pipGrassSkid');
    await press('Escape');await p.locator('#retry-drill').press('Enter');
    assert.deepEqual(await p.evaluate(()=>sparWorld.dogs.map(f=>f.damage)),[80,80]);
    assert.equal(await swing(),'pipGrassSkid');
    await press('Escape');await p.locator('#exit').press('Enter');
    await pulse(9);assert.equal(await p.locator('#couch-slots [data-open=false]').count(),2);
    await pulse(2);assert.equal(await p.locator('#couch-edit').textContent(),'P2');
    await pulse(5);assert.equal(await p.locator('#couch-level').inputValue(),'rookie');
    await pulse(3);assert.equal(await p.evaluate(()=>sparCount),3);
    assert.equal(await p.evaluate(()=>sparWorld.seats[0].source),'pad0');
    await p.clock.runFor(1100);await pulse(7);await p.clock.runFor(800);
    assert.equal(await p.evaluate(()=>contacts[0]),'brisketHaymaker');
    await p.evaluate(()=>{sparWorld.dogs[1].stocks=1;sparWorld.knockouts([sparWorld.dogs[1]]);});
    await p.clock.runFor(60);await p.locator('#result[open]').waitFor();
    assert.equal(await p.locator('#rematch').innerText(),'Spar again at 80%');
    await pulse(0);assert.deepEqual(await p.evaluate(()=>sparWorld.dogs.map(f=>f.damage)),[80,80]);
    await press('Escape');await p.locator('#exit').press('Enter');
    await p.locator('#couch-start').press('Enter');await p.locator('[data-vote=picnic]').press('Enter');
    await p.clock.runFor(60);assert(await p.locator('#retry-drill').isHidden());
    assert.match(await p.locator('#hud').innerText(),/0%/);
    assert.deepEqual(errors,[]);
  }finally{await p.close();}
  const phone=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true});
  try{
    await phone.goto(site+'pack.html?local');
    await phone.locator('#couch-slots [data-slot="1"]').tap();await phone.locator('#couch-source').selectOption('cpu');
    await phone.locator('#couch-level').selectOption('rookie');
    assert.match(await phone.locator('#couch-slots [data-slot="1"]').innerText(),/Rookie/);
    assert(await phone.locator('.seat-edit').evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=innerWidth));
    await phone.locator('#couch-spar').tap();await phone.locator('#touch:visible').waitFor();
    await phone.waitForFunction(()=>Array.from(document.querySelectorAll('#hud strong span:first-child')).every(el=>el.textContent==='80%') &&
      document.querySelectorAll('#hud strong').length===2);
    await phone.locator('#fight-menu').tap();await phone.locator('#retry-drill').tap();
    await phone.locator('#ring:focus').waitFor();
  }finally{await phone.close();}
}
module.exports={couchCpu};
