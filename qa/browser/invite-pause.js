'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const root='http://127.0.0.1:8080/pack.html',errors=[];
const log=data=>console.log('::notice::'+JSON.stringify(data));
async function player(browser,mobile=false){
  const p=await browser.newPage(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1100,height:700}});
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
    const res=await r.fetch();
    await r.fulfill({response:res,body:(await res.text())+
      "\nwindow.Peer=class extends Peer{constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}});window.currentPeer=this;}"+
      "reconnect(){if(!window.holdSignaling)return super.reconnect();}};"});
  });
  await p.goto(root);return p;
}
async function drop(p){
  await p.evaluate(()=>{window.holdSignaling=true;currentPeer.disconnect();});
}
async function check(p,code,paused){
  if(paused)await p.locator('#invite-pause').waitFor({timeout:3000});
  else await p.locator('#copy:enabled').waitFor();
  assert.equal(await p.locator('#address').isVisible(),!paused);
  if(!paused)assert.equal(await p.locator('#address').textContent(),code);
  assert.equal(await p.locator('#copy').isVisible(),!paused);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
}
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const host=await player(browser,true),guest=await player(browser);
    await host.locator('#create').tap();await host.locator('#address').waitFor();
    const code=await host.locator('#address').innerText();
    await host.locator('#room-stocks').selectOption('5');
    await host.locator('#warmup').tap();
    await drop(host);
    await host.waitForTimeout(500);
    log({warmup:await host.locator('#ledge-cue').textContent(),copyHidden:await host.locator('#copy').getAttribute('hidden')!==null});
    assert.match(await host.locator('#ledge-cue').textContent(),/Invites paused/i);
    await host.locator('#fight-menu').tap();await host.locator('#exit').tap();
    await check(host,code,true);
    await host.evaluate(()=>window.holdSignaling=false);
    await check(host,code,false);
    await guest.locator('#code').fill(code);await guest.locator('#join').click();
    await guest.locator('#ready').waitFor();await guest.locator('#ready').click();
    await host.waitForFunction(()=>!!document.querySelector('#seats [data-ready=true]'));
    await drop(host);
    for(const p of [host,guest])await check(p,code,true);
    await host.waitForTimeout(20500);
    for(const p of [host,guest]){
      await check(p,code,true);
      assert.equal(await p.locator('#room-stocks').inputValue(),'5');
      assert.equal(await p.locator('#seats li[data-ready=true]').count(),1);
    }
    await host.evaluate(()=>window.holdSignaling=false);
    for(const p of [host,guest])await check(p,code,false);
    log({restored:true,guests:1,ready:1,stocks:5});
    // The same guest can stay and play if signaling drops again.
    await drop(host);await check(guest,code,true);
    await host.locator('#ready').tap();
    await Promise.all([host,guest].map(p=>p.locator('#arena').waitFor()));
    log({playing:true,errors});assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
