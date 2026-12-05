const assert=require('node:assert/strict');

async function rivalMenu(browser,device,site,allFights=false){
  if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use the hosted Linux runner.');
  const touch=device==='touch',pad=device==='controller';
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(pad=>{
    if(!localStorage.getItem('dog-fight-3.config'))
      localStorage.setItem('dog-fight-3.config',JSON.stringify({p1:'clover',p2:'noodle',cpuLevel:'arcade'}));
    if(pad){
      const gp={index:0,id:'Hosted pad',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[gp]});
      window.pressRivalButton=(i,on)=>Object.assign(gp.buttons[i],{pressed:on,value:Number(on)});
    }
  },pad);
  async function press(key,index){
    if(!pad)return page.keyboard.press(key);
    await page.evaluate(i=>pressRivalButton(i,true),index);await page.clock.runFor(64);
    await page.evaluate(i=>pressRivalButton(i,false),index);await page.clock.runFor(64);
  }
  async function focus(selector){
    const active=await page.locator(selector).evaluate(el=>{
      const current=document.activeElement;
      return current===el?'matched':(current?.outerHTML || '').slice(0,200);
    });
    assert.equal(active,'matched',device+' focus at '+selector+'; active '+active+'; page errors '+errors.join(', '));
  }
  const choose=async selector=>{
    if(touch)return page.locator(selector).tap();
    await focus(selector);await press('Enter',0);
  };
  const back=async()=>touch?page.locator('#rival-back').tap():press('Escape',1);
  async function measure(){
    const ok=await page.locator('#dialog').evaluate(d=>{
      const r=d.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth+1 && d.scrollWidth<=d.clientWidth+1 &&
        [...d.querySelectorAll('button')].filter(b=>b.getClientRects().length).every(b=>b.offsetHeight>=44 && b.scrollWidth<=b.clientWidth+1);
    });
    assert(ok,'No horizontal clipping and every visible action has a 44 px target');
  }
  async function board(suffix){
    await page.goto(site+'?rival-menu='+suffix+'#solo/rivals');await page.locator('[data-rival-topic=footwork]').waitFor();
    await page.evaluate(()=>{
      const draw=DogFightView.FightView.prototype.draw;
      DogFightView.FightView.prototype.draw=function(canvas,battle,...rest){
        if(canvas.id==='game')window.chosenBout=[battle.cpuLevel,...battle.dogs.map(f=>f.stats.name)];
        return draw.call(this,canvas,battle,...rest);
      };
    });
  }
  try{
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await board(device);await focus('[data-rival-topic=footwork]');await measure();
    if(!touch)await press('ArrowRight',15);
    await choose('[data-rival-topic=pressure]');await focus('[data-do=shield-read-match]');await back();
    await focus('[data-rival-topic=pressure]');await back();await focus('#rival-browse');
    assert.deepEqual(await page.locator('#dialog-body button').evaluateAll(bs=>bs.map(b=>b.dataset.cpu || b.id)),
      ['rookie','arcade','rival','rival-browse']);
    if(!touch)await press('ArrowUp',12);
    await choose('[data-cpu=rival]');await focus('#cpu-level');assert.match(await page.locator('#cpu-level').innerText(),/Rival/i);
    await choose('#cpu-level');await focus('[data-cpu=rival]');
    if(!touch)await press('ArrowDown',13);
    await choose('#rival-browse');await focus('[data-rival-topic=footwork]');
    if(!pad && allFights)await page.screenshot({path:'versus-rival-topics-'+device+'.png'});
    await choose('[data-rival-topic=footwork]');await measure();
    if(!pad && allFights)await page.screenshot({path:'versus-rival-fights-'+device+'.png'});
    if(touch){
      await page.setViewportSize({width:844,height:390});await measure();
      await page.setViewportSize({width:390,height:844});
    }
    await choose('[data-do=dash-back-bait]');await page.locator('#match').waitFor();
    assert.deepEqual(await page.evaluate(()=>window.chosenBout),['rival','Pip','Brisket']);
    if(allFights && device==='keyboard'){
      const topics={footwork:6,pressure:3,platforms:3,landings:5,escape:6,guard:6},choices=new Set();
      for(const [topic,count] of Object.entries(topics))for(let i=0;i<count;i++){
        await board(topic+i);await page.locator('[data-rival-topic='+topic+']').click();
        const rows=page.locator('.rival-bout');assert.equal(await rows.count(),count);
        const row=rows.nth(i),label=await row.locator('strong').textContent();
        assert(!choices.has(label),'Duplicate matchup title in '+topic+': '+label);choices.add(label);
        const names=(await row.locator('.rival-seats span').allTextContents()).map(s=>s.split(' · ')[1]);
        await row.click();await page.locator('#match').waitFor();
        assert.deepEqual(await page.evaluate(()=>chosenBout),['rival',...names],label+' matches its advertised lineup');
      }
      assert.equal(choices.size,29);
      assert(choices.has('Escape the platform read'));
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={rivalMenu};
