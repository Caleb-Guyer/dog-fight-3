'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const root='http://127.0.0.1:8080/pack.html',closing=process.argv.includes('--closing');
function monitor(){
  const stats=window.metrics={rounds:0,cues:0,maxRows:0,maxAhead:0,maxPending:0};
  let active;
  const p=DogPack.PackRollback.prototype,tick=p.tick;
  const cue=FightAudio.cue;
  FightAudio.cue=function(...args){stats.cues++;return cue.apply(this,args);};
  // Only supply the local player's inputs. No clock, network or position writes.
  p.tick=function(input){
    if(this!==active){
      active=this;stats.rounds++;stats.first=[this.head,this.confirmed];
      stats.roster=this.known.seats.map(s=>s.dog);
    }
    const b=this.world,f=b.dogs[this.mine],t=this.head-this.openingFrames;
    if(t>=0){
      const middle=b.layout.length/2,delta=middle-f.x;
      const run=this.mine>0 && t>1200;
      input={...DogFight.idleInput,x:run?(f.x<middle?-1:1):Math.abs(delta)>35?Math.sign(delta):0,
        jump:!run&&t%110<15,attack:!run&&t%29<2,smash:!run&&t%112>95};
    }
    const result=tick.call(this,input);
    stats.maxRows=Math.max(stats.maxRows,this.rows.size);
    stats.maxPending=Math.max(stats.maxPending,this.predicted.size);
    stats.maxAhead=Math.max(stats.maxAhead,this.head-this.confirmed);
    return result;
  };
  window.sample=()=>({...stats,seat:active.mine,stage:active.known.layout?.id,
    frames:active.known.matchFrames,stamp:DogPack.confirmedStamp(active.known,true),
    end:active.known.end,points:active.known.timePoints,stocks:active.known.dogs.map(f=>f.stocks)});
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),
    args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  const errors=[],pages=[],cdps=[],start=Date.now();
  const elapsed=()=>Math.floor((Date.now()-start)/1000);
  const all=fn=>Promise.all(pages.map(fn));
  try{
    for(let i=0;i<4;i++){
      const p=await browser.newPage({viewport:{width:800,height:520}});
      pages.push(p);p.setDefaultTimeout(18000);
      cdps.push(await p.context().newCDPSession(p));
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
      await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
        const res=await r.fetch();
        await r.fulfill({response:res,body:await res.text()+
          "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}})}};"});
      });
      await p.goto(root);await p.locator('[data-dog=fern]').waitFor({state:'attached'});
      await p.evaluate(monitor);
      if(!i)await p.locator('#create').click();
      else{
        await p.locator('#code').fill(await pages[0].locator('#address').innerText());
        await p.locator('#join').click();
      }
      await p.locator('#address').waitFor();
    }
    const host=pages[0],code=await host.locator('#address').innerText();
    let round=0,rotations=0;
    const stages=['viaduct','wharf','signal','garden','foundry'];
    do {
      const stage=stages[round%5],fresh=round%3===0;
      if(fresh){
        if(round){
          await host.locator('#again').click();
          await all(p=>p.locator('#leave').waitFor());
          const guest=pages[1+(rotations++%3)];
          await guest.locator('#leave').click();
          await host.waitForFunction(()=>document.querySelectorAll('#seats li').length===3);
          await guest.locator('#code').fill(code);await guest.locator('#join').click();
        }
        await all(p=>p.waitForFunction(()=>document.querySelectorAll('#seats li').length===4&&!document.querySelector('#seats [data-ready=true]')));
        await host.locator('#room-stocks').selectOption('3');
        await host.locator('#room-clock').selectOption('3');
        await all(p=>p.waitForFunction(()=>document.querySelector('#room-clock').value==='3'&&document.querySelector('#room-stocks').value==='3'));
        await host.locator('#stage').click();await host.locator('[data-vote='+stage+']').click();
        for(const p of [...pages.slice(1),host])await p.locator('#ready').click();
      }else{
        await pages[3].locator('#rematch').click();
        await host.waitForFunction(()=>document.querySelector('#rematch-state').textContent.includes('1 of 4'));
        await host.locator('#next-stage').click();await host.locator('[data-vote='+stage+']').click();
        await all(p=>p.waitForFunction(()=>document.querySelector('#rematch').getAttribute('aria-pressed')==='false'));
        for(const p of pages)await p.locator('#rematch').click();
      }
      round++;
      await all(p=>p.waitForFunction(n=>metrics.rounds===n,round,{timeout:40000}));
      await all(p=>p.locator('#result[open] #rematch:enabled').waitFor({timeout:240000}));
      const samples=await all(p=>p.evaluate(()=>sample()));
      const counts=await Promise.all(cdps.map(async c=>{
        const {nodes,jsEventListeners}=await c.send('Memory.getDOMCounters');
        const {usedSize}=await c.send('Runtime.getHeapUsage');
        return [nodes,jsEventListeners,Math.floor(usedSize/1024)];
      }));
      const lead=samples[0];
      console.log('::notice::'+JSON.stringify({round,rotations,elapsed:elapsed(),counts,lead,peers:samples.slice(1).map(s=>[s.seat,s.stamp,s.maxRows,s.maxAhead,s.cues])}));
      assert.deepEqual(errors,[]);
      for(const s of samples){
        assert.deepEqual(s.first,[0,0]);assert.equal(s.stage,stage);assert.equal(s.rounds,round);
        assert(s.maxRows<=49&&s.maxPending<=8&&s.maxAhead<=8);
        assert.equal(s.stamp,lead.stamp);assert.deepEqual(s.points,lead.points);
        assert.deepEqual(s.stocks,lead.stocks);assert.equal(s.end,lead.end);
        assert(s.frames>0 && s.end!==null && s.stocks.filter(n=>n===0).length>=3);
      }
    }while(closing?round<4:elapsed()<3600);
    await host.locator('#again').click();await host.locator('#leave').click();
    await all(p=>p.locator('#create').waitFor({timeout:6000}));
    for(const p of pages.slice(1))assert.match(await p.locator('#status').textContent(),/host closed the room/i);
    if(closing)assert.equal(rotations,1);
    else assert(round>=12&&rotations>=3);
    assert.deepEqual(errors,[]);
    console.log('::notice::Room closed',round,rotations,elapsed());
  }catch(e){
    for(const p of pages)console.error(await p.evaluate(()=>({metrics:window.metrics,action:document.activeElement?.id,
      header:document.querySelector('#status')?.innerText,title:document.querySelector('#winner')?.innerText,
      note:document.querySelector('#rematch-state')?.innerText})).catch(()=>null));
    throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
