'use strict';
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core');
const lab=process.argv.includes('--lab'),metered=process.argv.includes('--metered');
const fixture='https://df3-test.metered.live/api/v1/turn/credentials?apiKey=isolated_fixture';
const staged=process.argv.includes('--staged');
const candidate=staged?process.env.DF3_METERED_URL:'';
if(staged&&(!/^https:\/\/[a-z0-9-]+\.metered\.live\/api\/v1\/turn\/credentials\?apiKey=[a-zA-Z0-9_-]{8,256}$/.test(candidate)||lab||metered))throw Error('No browser credential configured.');
if(metered&&!lab)throw Error('Isolated TURN required');
const url=lab||staged?'http://127.0.0.1:8080/pack.html':'https://caleb-guyer.github.io/dog-fight-3/pack.html';
const password=lab?require('node:crypto').randomBytes(18).toString('hex'):null;
async function check(browser,relay,duel=false){
  const controls=duel?['#online-create','#online-room-code','#online-code','#online-join','#room-ready']:['#create','#address','#code','#join','#ready'];
  const [createButton,address,input,joinButton,ready]=controls;
  const pages=[],row={meteredFixture:metered,staged,policy:relay||'default',mode:duel?'duel':'group'},errors=[];
  const started=Date.now();
  try{
    for(let i=0;i<2;i++){
      const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
      p.setDefaultTimeout(26000);p.on('pageerror',()=>errors.push(i));pages.push(p);
      await p.addInitScript(({onlyRelay,metered})=>{
        // Keep the game's signaling server, ICE service list and transport.
        // Record only timing, state, candidate types and numeric errors.
        window.links=[];window.iceErrors=new Set();
        const Native=window.RTCPeerConnection;
        window.RTCPeerConnection=class extends Native{
          constructor(options={},...args){
            const iceServers=onlyRelay==='blocked'?[]:onlyRelay==='tcp'?(options.iceServers || []).map(s=>({...s,
              urls:[].concat(s.urls).map(url=>url.startsWith('turn:')?url+'?transport=tcp':url)
            })):options.iceServers;
            const cfg=metered?iceServers.map(s=>({...s,urls:[].concat(s.urls).map(u=>u.replace('standard.relay.metered.ca:80','127.0.0.1:3478'))})):iceServers;
            super(onlyRelay?{...options,iceServers:cfg,iceTransportPolicy:'relay'}:options,...args);
            links.push(this);
            this.addEventListener('icecandidateerror',e=>{
              const protocol=e.url?.split(':')[0]||'unknown';
              const kind=/resolve|lookup|dns/i.test(e.errorText)?'lookup':
                /timed out|timeout/i.test(e.errorText)?'timeout':
                /unreachable/i.test(e.errorText)?'unreachable':'other';
              iceErrors.add([protocol,e.errorCode,kind].join('/'));
            });
          }
        };
      },{onlyRelay:relay,metered});
      if(staged)p.on('response',r=>{
        if(r.url()===candidate&&r.ok())row.lookups=(row.lookups||0)+1;
      });
      if(staged)await p.route('**/online.js*',async r=>{
        const response=await r.fetch(),body=await response.text();
        await r.fulfill({response,body:body.replace(/const meteredTurn = '[^']*';/,"const meteredTurn = '"+candidate+"';")});
      });
      if(lab){
        if(i===1)await p.addInitScript(()=>{sessionStorage.df3Meter='1';});
        await p.route('**/online.js*',async route=>{
          const response=await route.fetch(),body=await response.text();
          assert(body.includes("const relayIssuer = '';"));
          await route.fulfill({response,body:metered?
            body.replace(/const meteredTurn = '[^']*';/,"const meteredTurn = '"+fixture+"';"):
            body.replace("const relayIssuer = '';","const relayIssuer = 'https://issuer.invalid/rooms';")});
        });
        await p.route(metered?'https://df3-test.metered.live/**':'https://issuer.invalid/rooms',async route=>{
          const r=route.request();
          assert.equal(r.method(),'GET');if(metered)assert.equal(r.url(),fixture);
          assert.equal(r.headers().referer,undefined);
          assert.equal(r.headers().cookie,undefined);
          row.lookups=(row.lookups||0)+1;
          await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'http://127.0.0.1:8080','Cache-Control':'no-store'},
            json:metered?[{urls:'stun:standard.relay.metered.ca:80'},{urls:'turn:standard.relay.metered.ca:80',username:'pair',credential:password}]:
              {ttl:3600,iceServers:[{urls:['turn:127.0.0.1:3478'],username:'pair',credential:password}]}});
        });
      }
      if(lab||staged)await p.route('**/vendor/peerjs-1.5.5.min.js',async route=>{
        const response=await route.fetch();
        const opts={host:'127.0.0.1',port:9001,path:'/df3',secure:false};
        await route.fulfill({response,body:await response.text()+'\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,...'+JSON.stringify(opts)+'});}};'});
      });
      await p.goto(duel?new URL('./#online/duel',url).href:url);
      await p.locator(createButton).waitFor();
      if(duel)await p.evaluate(()=>{
        const proto=DogOnline.OnlineSession.prototype,start=proto.beginRound;
        proto.beginRound=function(...args){
          const result=start.apply(this,args);
          window.duelSession=this;return result;
        };
        Object.defineProperty(window,'confirmedFrame',{get:()=>window.duelSession?.match?.confirmed});
      });
      else await p.evaluate(()=>{
        const tick=DogPack.PackRollback.prototype.tick;
        DogPack.PackRollback.prototype.tick=function(...args){
          const res=tick.apply(this,args);window.confirmedFrame=this.confirmed;return res;
        };
      });
    }
    const [a,b]=pages;
    row.build=await a.locator('html').getAttribute('data-build');
    const create=Date.now();
    await a.locator(createButton).click();await a.locator(address).waitFor();
    row.openMs=Date.now()-create;
    const code=await a.locator(address).innerText();
    assert((duel?/^D[A-Z2-9]{5}$/:/^G[A-Z2-9]{5}$/).test(code));
    await b.locator(input).fill(code);const join=Date.now();
    await b.locator(joinButton).click();
    if(relay==='blocked'){
      await b.waitForFunction(()=>document.querySelector('#status').textContent.includes('Room found'));
      await b.waitForFunction(()=>document.querySelector('#status').textContent.includes('host answered'));
      row.waitMs=Date.now()-join;
      assert(await b.locator('#join').isEnabled());
      assert(!/Try /.test(await b.locator('#duel').innerText()));
      assert.equal(await b.evaluate(()=>links.filter(l=>l.remoteDescription?.type==='answer').length),3);
      assert.equal(errors.length,0);
      if(lab)await b.waitForFunction(()=>JSON.parse(sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build))?.joins.at(-1)?.[3]===3);
      row.passed=true;return true;
    }
    if(duel)await Promise.all(pages.map(p=>p.locator(ready).waitFor()));
    else await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelectorAll('#seats li').length===2)));
    row.joinMs=Date.now()-join;
    row.pairs=await Promise.all(pages.map(p=>p.evaluate(async()=>{
      const pc=links.find(link=>link.connectionState==='connected');
      if(!pc)return null;
      const report=await pc.getStats(),all=Array.from(report.values());
      const selected=report.get(all.find(s=>s.type==='transport'&&s.selectedCandidatePairId)?.selectedCandidatePairId)
        ||all.find(s=>s.type==='candidate-pair'&&s.nominated&&s.state==='succeeded');
      const l=report.get(selected?.localCandidateId),r=report.get(selected?.remoteCandidateId);
      return [l?.candidateType,r?.candidateType,l?.relayProtocol || l?.protocol,
        /^turns?:[a-z0-9.-]+\.metered\.ca:/i.test(l?.url||'')];
    })));
    for(const pair of row.pairs)assert(pair && pair[0] && (!relay||pair[0]==='relay'));
    if(staged){
      assert.equal(row.lookups,2);
      assert(row.pairs.every(pair=>pair[3]===true));
    }
    assert(await a.locator(duel?'#match':'#arena').isHidden());
    await b.locator(ready).click();const go=Date.now();await a.locator(ready).click();
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.confirmedFrame>=240)));
    row.startAnd240FramesMs=Date.now()-go;
    if(lab){
      await b.waitForFunction(duel=>{
        const join=JSON.parse(sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build))?.joins.at(-1);
        return join?.[0]===(duel?0:1)&&join[1]>0&&join[2]&&join[3]===2;
      },duel);
      assert.equal(row.lookups,2);
      for(const page of pages)assert(!await page.evaluate(s=>[location.href,document.body.textContent,JSON.stringify(localStorage),JSON.stringify(sessionStorage)]
        .some(text=>text.includes(s)),password));
    }
    assert.equal(errors.length,0);row.passed=true;
  }catch(e){
    row.failure=e.name;
    row.passed=false;
  }finally{
    row.totalMs=Date.now()-started;
    row.links=await Promise.all(pages.map(p=>p.evaluate(()=>({
      states:links.map(l=>l.iceConnectionState),errors:[...iceErrors],confirmed:window.confirmedFrame??0,
      canRetry:!!document.querySelector('#join:enabled')?.offsetWidth,
      failed:/could not|timed out|can.t reach|unavailable/i.test(document.querySelector('#status')?.textContent||'')
    })).catch(()=>null)));
    console.log('::notice title=Room transport::'+JSON.stringify(row));
    for(const p of pages.reverse())await p.close();
  }
  return row.passed;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    if(lab){
      const Turn=require('node-turn');
      const local=new Turn({listeningIps:['127.0.0.1'],relayIps:['127.0.0.1'],authMech:'long-term',credentials:{pair:password}});
      local.start();
      try{
        assert(await check(browser,'relay'),'Isolated group relay did not reach play');
        assert(await check(browser,'relay',true),'Isolated duel relay did not reach play');
      }
      finally{local.stop();}
      assert(await check(browser,'blocked'),'Missing or misleading connection failure message');
      return;
    }
    if(staged){
      assert(await check(browser,'relay'),'No Group relay path');
      assert(await check(browser,'relay',true),'No Duel relay path');
      return;
    }
    const direct=await check(browser,false);
    const relay=await check(browser,'relay') || await check(browser,'tcp');
    assert(direct&&relay,'A transport did not reach confirmed play. See numeric transport summaries.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{
  // node-turn keeps allocation timers alive after stop(). Only this dedicated
  // relay process exits here, after teardown and with its original status.
  if(lab)process.stdout.write('',()=>process.exit(process.exitCode||0));
});
