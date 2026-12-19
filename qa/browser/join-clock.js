'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const origin='http://127.0.0.1:8080/';
async function trial(browser,name){
  const host=await browser.newPage(),guest=await browser.newPage();
  const row={name,errors:0};
  const duel=name.endsWith('duel');
  const transfer=name.startsWith('transfer');
  let release,held=false;
  const gate=new Promise(resolve=>release=resolve);
  const go=(p,path)=>p.goto(origin+path,{waitUntil:'domcontentloaded'});
  try{
    for(const p of [host,guest]){
      p.setDefaultTimeout(15000);
      p.on('pageerror',()=>row.errors++);
      await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
        const response=await r.fetch();
        await r.fulfill({response,body:await response.text()+
          "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}})}};"});
      });
    }
    await guest.addInitScript(lag=>{
      sessionStorage.df3Meter='1';
      window.statsCalls=0;
      const get=RTCPeerConnection.prototype.getStats;
      RTCPeerConnection.prototype.getStats=async function(...args){
        if(lag&&++statsCalls<=2)return new Map();
        return get.apply(this,args);
      };
    },name==='late-pair');
    if(name.startsWith('late-script'))await guest.route('**/help.timing.js*',async r=>{
      held=true;await gate;await r.continue();
    });
    const path=isDuel=>isDuel?'#online/duel':'pack.html';
    await go(host,path(duel));
    await host.locator(duel?'#online-create':'#create').click();
    const address=host.locator(duel?'#online-room-code':'#address');
    await address.waitFor();
    const code=await address.innerText();
    assert.match(code,/^[DG][A-Z2-9]{5}$/);
    if(name==='late-script-invite'){
      await go(guest,'pack.html?room='+code);
    }else{
      const first=transfer?!duel:duel;
      await go(guest,path(first));
      await guest.locator(first?'#online-code':'#code').fill(code);
      if(!name.startsWith('late-script'))await guest.waitForFunction(()=>typeof window.df3TimeJoin==='function');
      await guest.locator(first?'#online-join':'#join').click();
      if(transfer&&duel)await guest.locator('#online-join').click();
    }
    if(duel)await guest.locator('#room-ready').waitFor();
    else await guest.waitForFunction(()=>document.querySelectorAll('#seats li').length===2);
    row.joined=true;
    if(name.startsWith('late-script')){
      assert(held);
      await guest.waitForTimeout(850);
      row.releaseAt=await guest.evaluate(()=>performance.now());
    }
    release();
    await guest.waitForTimeout(1500);
    const result=await guest.evaluate(()=>({
      calls:statsCalls,joins:JSON.parse(sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build))?.joins||[],
      build:document.documentElement.dataset.build
    }));
    assert(result.joins.every(j=>j.every(v=>typeof v==='boolean'||Number.isFinite(v))));
    Object.assign(row,result);
    assert.equal(row.errors,0);
    const tag=transfer?(duel?3:2):name==='late-script-invite'?2:duel?0:1;
    assert.equal(row.joins.length,1);
    const logged=row.joins[0];
    assert.equal(logged[0],tag);
    assert(logged[1]>=0);
    assert.equal(logged[2],true);
    assert.equal(logged[3],1);
    if(tag===2&&held)assert(logged[1]<row.releaseAt-400);
    row.passed=true;
  }catch(e){
    row.error=e.name;row.line=e.stack?.match(/join-clock.js:\d+:\d+/)?.[0];
  }finally{
    release();
    console.log('::notice title=Clock trial::'+JSON.stringify(row));
    await guest.close();await host.close();
  }
  return row.passed;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const results=[];
    for(const name of ['late-script-group','late-script-invite','late-script-duel','late-pair','transfer-group','transfer-duel'])
      results.push(await trial(browser,name));
    assert(results.every(Boolean));
  }finally{await browser.close();}
})();
