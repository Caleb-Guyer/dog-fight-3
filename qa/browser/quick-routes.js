'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict'),scenario=process.argv[2],errors=[];
const log=row=>console.log('::notice::'+JSON.stringify({scenario,...row}));
async function seat(browser,blocked=false){
  const p=await browser.newPage({viewport:{width:1100,height:700}});
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12500);
  await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
    const response=await r.fetch();
    await r.fulfill({response,body:(await response.text())+
      "\nwindow.Peer=class extends Peer{constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[],iceTransportPolicy:'"+(blocked?'relay':'all')+"'}});"+
      "this.on('error',e=>{if(e.type==='unavailable-id'&&window.reclaiming)window.rejected++})}"+
      "reconnect(){if(!window.suspended)return super.reconnect();}};"});
  });
  await p.goto('http://127.0.0.1:8080/pack.html');
  await p.locator('#quick').waitFor();
  await p.evaluate(()=>{
    window.rejected=0;window.maxSeats=0;window.seen=0;
    const proto=DogPack.PackRoom.prototype,open=proto.open,publish=proto.publish;
    proto.open=function(...args){window.game=this;return open.call(this,...args);};
    proto.publish=function(...args){window.maxSeats=Math.max(maxSeats,this.seats.length);return publish.call(this,...args);};
    new MutationObserver(()=>{if(document.querySelector('#status').textContent.includes('Checking room 2'))window.seen=2;})
      .observe(document.querySelector('#status'),{childList:true,subtree:true});
  });
  return p;
}
async function quick(p){
  const now=Date.now();await p.locator('#quick').click();
  await p.waitForFunction(()=>game.phase==='lobby'||game.phase==='idle',null,{timeout:22000});
  const result=await p.evaluate(()=>({phase:game.phase,host:game.host,pool:game.pool,count:game.seats.length,seen}));
  result.ms=Date.now()-now;log(result);
  assert.equal(result.phase,'lobby');return result;
}
const state=p=>p.evaluate(()=>({phase:game.phase,host:game.host,count:game.seats.length,
  same:game.peer===window.original,round:game.round===window.seed,paused:game.invitesPaused,
  rejected,maxSeats,frame:game.events.confirmed()}));
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const host=await seat(browser),guest=await seat(browser),extra=await seat(browser,scenario==='skip');
    if(scenario==='skip')assert((await quick(extra)).host);
    const one=await quick(host),two=await quick(guest);
    assert(one.host&&!two.host&&one.pool===two.pool&&two.count===2);
    if(scenario==='skip')assert(one.pool===1&&one.ms<15000&&two.ms<15000&&one.seen===2&&two.seen===2);
    await guest.locator('#ready').click();
    await host.waitForFunction(()=>game.seats.some(s=>s.ready));
    await host.locator('#ready').click();
    for(const p of [host,guest]){
      await p.waitForFunction(()=>game.phase==='fight'&&game.events.confirmed()>=120);
      await p.evaluate(()=>{window.original=game.peer;window.seed=game.round;});
    }
    if(scenario!=='skip'){
      await host.evaluate(()=>{window.suspended=true;window.reclaiming=true;game.peer.disconnect();});
      await guest.waitForFunction(()=>game.invitesPaused);
      assert((await quick(extra)).host);
      if(scenario==='return'){
        await guest.evaluate(()=>game.link.close());
        await guest.waitForTimeout(1500);
      }else{
        await host.evaluate(()=>window.suspended=false);
        await host.waitForFunction(()=>rejected>0);
        await host.waitForTimeout(800);
      }
      const current=await Promise.all([host,guest,extra].map(state));log({during:current});
      assert.equal(current[2].maxSeats,1,'a returning seat must never join another lobby');
      for(const s of current.slice(0,2))assert(s.phase==='fight'&&s.same&&s.round&&s.count===2);
      await extra.locator('#leave').click();
      await extra.waitForFunction(()=>game.phase==='idle');
      await host.evaluate(()=>window.suspended=false);
    }
    for(const p of [host,guest]){
      await p.waitForFunction(()=>game.phase==='fight'&&!game.invitesPaused&&!game.holding&&game.events.confirmed()>360);
      const s=await state(p);log({after:s});assert(s.round&&s.same&&s.count===2);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
