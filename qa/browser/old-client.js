'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {resolve,sep}=require('node:path');
const {readFile}=require('node:fs/promises');
const site='http://127.0.0.1:8080/';
async function trial(browser,duel,oldHost){
  const pages=[],errors=[];
  const view=duel?'#online/duel':'pack.html',old=duel?'#online':'pack.html';
  const folder=resolve(duel?'old-duel/docs':'old-group/docs');
  const title=(duel?'duel':'group')+' with previous '+(oldHost?'host':'guest');
  const open=async stale=>{
    const page=await browser.newPage({reducedMotion:'reduce'});
    pages.push(page);
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    // A cached copy of a previously shipped site on the same origin.
    // Only substitute local signaling, exactly as in the standard room tests.
    if(stale)await page.route(site+'**',async r=>{
      const path=resolve(folder,new URL(r.request().url()).pathname.slice(1)||'index.html');
      if(!path.startsWith(folder+sep))return r.abort();
      return r.fulfill({path}).catch(()=>r.abort());
    });
    await page.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
      const peer=await readFile(resolve(stale?folder:'docs','vendor/peerjs-1.5.5.min.js'),'utf8');
      await r.fulfill({contentType:'application/javascript',body:peer+
        "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}});this.on('error',e=>console.log('signal',e.type));this.on('open',()=>console.log('signal','open'));this.on('connection',c=>console.log('signal','incoming'));}};"});
    });
    page.on('console',msg=>{if(msg.text().startsWith('signal '))console.log(stale?'old':'current',msg.text());});
    page.on('websocket',ws=>console.log('local signaling',stale,new URL(ws.url()).port==='9001'));
    await page.goto(site+(stale?old:view));
    return page;
  };
  const text=async page=>page.locator(duel?'#online-status':'#status').textContent({timeout:1200}).catch(()=>null);
  try{
    const host=await open(oldHost),guest=await open(!oldHost);
    await host.locator(duel?'#online-create':'#create').click();
    const address=host.locator(duel?'#online-room-code':'#address');
    await address.waitFor();
    const code=await address.textContent();assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);
    const join=async()=>{
      // The old duel code can start with G. Paste its full invite.
      await guest.locator(duel?'#online-code':'#code').fill(duel&&oldHost?site+'#room/'+code:code);
      await guest.locator(duel?'#online-join':'#join').click();
    };
    await join();
    const current=oldHost?guest:host;
    if(duel)await current.locator('#online-status').filter({hasText:/reload/i}).waitFor();
    else{
      await guest.locator('#status').filter({hasText:/versions differ/i}).waitFor();
      assert.equal(await host.locator('#seats li').count(),1);
      if(oldHost)assert.doesNotMatch(await text(guest),/another room/i);
    }
    if(!oldHost){
      // Reload the stale guest in place. The host keeps the original invite.
      await guest.unroute(site+'**');
      // Vendor version is the same in both historical builds.
      await guest.goto(site+view);
      if(duel)await guest.reload();
      assert.equal(await address.textContent(),code);
      await join();
      for(const p of [host,guest]){
        if(duel)await p.locator('#room-ready').waitFor();
        else{
          await p.waitForFunction(()=>document.querySelectorAll('#seats li').length===2);
          assert.equal(await p.locator('#seats [data-ready=true]').count(),0);
          assert(await p.locator('#arena').isHidden());
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log(title+' passed');
  }catch(e){
    console.error(title,errors,await Promise.all(pages.map(text)));throw e;
  }finally{for(const p of pages.reverse())await p.close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    let failed=false;
    for(const duel of [false,true])for(const oldHost of [false,true]){
      try{await trial(browser,duel,oldHost);}
      catch(e){failed=true;console.error(e);}
    }
    assert.equal(failed,false);
  }
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
