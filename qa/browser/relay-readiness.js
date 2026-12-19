'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {createServer}=require('node:https');
const {createHash,X509Certificate}=require('node:crypto');
const {readFileSync}=require('node:fs');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const interfaces=()=>readFileSync('/proc/net/dev','utf8').trim().split('\n').slice(2).map(l=>l.trim().split(/[:\s]+/));
const automatic=!!process.env.RELAY_LAB;
assert.deepEqual(interfaces().map(r=>r[0]).sort(),automatic?['arena','link1','link2','link3','link4','lo']:['arena','lo']);
const {chromium}=require('playwright-core');
const {issuer}=require('../relay/issuer.cjs');
const [dir,transport]=process.argv.slice(2),origin='http://127.0.0.1:8080';
const read=name=>readFileSync(dir+'/'+name,'utf8').trim();
const root='https://127.0.0.1:9471/rooms';
const cert=read('cert'),key=read('key');
const spki=createHash('sha256').update(new X509Certificate(cert).publicKey.export({type:'spki',format:'der'})).digest('base64');
const secret=read('secret'),urls=(automatic?['udp','tcp']:[transport]).map(t=>'turn:192.0.2.10:3478?transport='+t);
const tls=transport==='tls';
if(tls){
  assert(automatic);
  urls.splice(0,urls.length,'turn:relay.df3.test:3478?transport=udp','turns:relay.df3.test:443?transport=tcp');
}
const respond=issuer({origin,secret,urls,ttl:tls?1800:120,limit:tls?8:32,...(tls?{stun:'stun:relay.df3.test:3478'}:{})});
const mark=phase=>{if(tls)console.log('Relay phase '+Date.now()+' '+phase);};
const row={transport,automatic,phase:'init',issued:0,errors:0,ice:[]};
const service=createServer({cert,key},(req,res)=>{
  if(req.headers.referer||req.headers.cookie||req.headers.authorization)row.errors++;
  res.on('finish',()=>{if(res.statusCode===200)row.issued++;else row.errors++;});
  respond(req,res);
});
function observe(auto){
  const Native=window.RTCPeerConnection;
  window.links=[];window.signals=[];
  sessionStorage.df3Meter='1';
  window.RTCPeerConnection=class extends Native{
    constructor(options){
      super(auto?options:{...options,iceTransportPolicy:'relay'});
      links.push(this);
      this.onicecandidateerror=e=>signals.push(e.errorCode);
      this.addEventListener('icecandidate',e=>signals.push(e.candidate?.type||'done'));
    }
  };
  window.paths=async()=>{
    const results=[];
    for(const pc of links.filter(l=>l.connectionState==='connected')){
      const stats=await pc.getStats();
      const active=[...stats.values()].find(s=>s.type==='transport'&&s.selectedCandidatePairId);
      const link=stats.get(active?.selectedCandidatePairId);
      const l=stats.get(link?.localCandidateId),r=stats.get(link?.remoteCandidateId);
      results.push([l?.candidateType,r?.candidateType,l?.relayProtocol,link?.bytesSent,link?.bytesReceived]);
    }
    return results;
  };
}
async function client(browser,i,duel=false){
  const p=await browser.newPage({viewport:{width:1040,height:680},reducedMotion:'reduce'});
  p.setDefaultTimeout(24000);
  p.on('pageerror',()=>row.errors++);
  await p.addInitScript(observe,automatic);
  await p.route('**/online.js*',async route=>{
    const response=await route.fetch(),body=await response.text();
    assert(body.includes("const relayIssuer = '';"));
    await route.fulfill({response,body:body.replace("const relayIssuer = '';","const relayIssuer = '"+root+"';")});
  });
  await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
    const response=await r.fetch();
    await r.fulfill({response,body:await response.text()+
      "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false})}};"});
  });
  if(duel===true){
    await p.goto(origin+'/#online/duel');
    await p.locator('#online-create').waitFor();
    await p.evaluate(()=>{
      const session=DogOnline.OnlineSession.prototype,start=session.beginRound;
      session.beginRound=function(...args){window.duelRoom=this;return start.apply(this,args);};
    });
    return p;
  }
  await p.goto(origin+'/pack.html');
  await p.locator('#roster [data-dog=fern]').waitFor({state:'attached'});
  await p.evaluate(()=>{
    window.trace=[];
    document.addEventListener('submit',()=>trace.push(typeof window.df3TimeJoin),true);
    const watch=window.DogOnline.watchAnswer;
    window.DogOnline.watchAnswer=(conn,notify)=>{
      trace.push(['watch',typeof window.df3TimeJoin]);
      const pc=conn.peerConnection,get=pc.getStats;
      pc.getStats=async function(...args){
        const report=await get.apply(this,args);
        const t=[...report.values()].find(s=>s.type==='transport'&&s.selectedCandidatePairId);
        trace.push(['route',report.get(t?.selectedCandidatePairId)?.state,report.get(report.get(t?.selectedCandidatePairId)?.localCandidateId)?.candidateType]);
        return report;
      };
      return watch(conn,notify);
    };
    const begin=DogPack.PackRoom.prototype.begin,tick=DogPack.PackRollback.prototype.tick;
    DogPack.PackRoom.prototype.begin=function(...args){window.room=this;return begin.apply(this,args);};
    DogPack.PackRollback.prototype.tick=function(...args){window.sample=this;return tick.apply(this,args);};
  });
  await p.locator('#tag').fill('Seat '+(i+1));
  await p.locator('[data-dog='+['fern','otis','noodle','clover'][i]+']').click();
  return p;
}
async function parallelDuels(clients){
  // One pair of devices per game, four separate network and browser profiles.
  row.phase='two duels';
  const pages=await Promise.all(clients.map((c,i)=>client(c,i,true)));
  mark('duel-joins');
  async function join([a,b]){
    await a.locator('#online-create').click();
    const address=a.locator('#online-room-code');
    await address.waitFor();
    const code=await address.innerText();
    assert(/^D[A-Z2-9]{5}$/.test(code));
    await b.locator('#online-code').fill(code);
    const at=Date.now();
    await b.locator('#online-join').click();
    await Promise.all([a,b].map(p=>p.locator('#room-ready').waitFor()));
    const elapsed=Date.now()-at;
    await b.waitForFunction(()=>{
      const entry=JSON.parse(sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build))?.joins.at(-1);
      return entry?.[0]===0 && entry[1]>0 && entry[2] && entry[3]===2;
    });
    assert(await a.locator('#match').isHidden());
    return elapsed;
  }
  try{
    row.duels=await Promise.all([join(pages.slice(0,2)),join(pages.slice(2))]);
    assert.equal(row.issued,4);
    mark('duel-ready');
    for(const i of [1,3,0,2])await pages[i].locator('#room-ready').click();
    const confirmed=n=>Promise.all(pages.map(p=>p.waitForFunction(f=>window.duelRoom?.match?.confirmed>=f,n)));
    await confirmed(30);
    mark('duel-play');
    await Promise.all(pages.map(p=>p.keyboard.press('j')));
    await confirmed(360);
    const paths=await Promise.all(pages.map(p=>p.evaluate(()=>window.paths())));
    assert.deepEqual(paths.map(a=>a.length),[1,1,1,1]);
    for(const [a,b,protocol,sent,received] of paths.flat()){
      assert.deepEqual([a,b,protocol],['relay','relay','tls']);
      assert(sent>0 && received>0);
    }
    row.duelConfirmed=360;
    row.duelRoutes=paths.length;
    mark('duel-close');
  }finally{await Promise.allSettled(pages.map(p=>p.close()));}
}
async function prove(pages){
  if(automatic){
    const real=await Promise.all(pages.map(p=>p.evaluate(expected=>links.filter(l=>l.connectionState==='connected').every(l=>{
      const cfg=l.getConfiguration();
      return cfg.iceTransportPolicy==='all' && expected.every(url=>
        cfg.iceServers.some(s=>[].concat(s.urls).includes(url)));
    }),urls)));
    assert(real.every(Boolean));
  }
  // Membership can reach the UI before Chrome refreshes the selected
  // pair byte counters. Keep the admission timestamp and require both
  // directions of every link to be visible within two seconds.
  const readLinks=()=>Promise.all(pages.map(p=>p.evaluate(()=>paths())));
  let paths=await readLinks();
  const until=Date.now()+2000;
  let polls=0;
  while(paths.flat().some(([, , ,tx,rx])=>!(tx>0&&rx>0)) && Date.now()<until){
    await new Promise(resolve=>setTimeout(resolve,100));
    paths=await readLinks();polls++;
  }
  (row.statsPolls??=[]).push(polls);
  const links=paths.flat();row.ice.push(paths.map(p=>p.length));
  assert.deepEqual(paths.map(p=>p.length),[3,1,1,1]);
  for(const [local,remote,proto,sent,received] of links){
    assert.equal(local,'relay');assert.equal(remote,'relay');if(!automatic||transport!=='udp')assert.equal(proto,transport);
    else assert(['udp','tcp'].includes(proto));
    if(automatic)(row.routes??={})[proto]=(row.routes[proto]||0)+1;
    assert(sent>0&&received>0);
  }
}
function sampleNetwork(){
  // One count per loopback transmission. Includes all client legs, relay hairpins, signalling and overhead.
  const bytes=()=>Number(interfaces().find(r=>r[0]==='lo')[9]);
  let last=bytes(),time=performance.now();
  const rates=[];
  const sample=()=>{
    const now=performance.now(),current=bytes(),duration=now-time;
    if(duration>=900)rates.push(Math.round((current-last)*8/duration));
    last=current;time=now;
  };
  const timer=setInterval(sample,1000);
  return ()=>{
    clearInterval(timer);sample();
    rates.sort((a,b)=>a-b);
    row.traffic={windows:rates.length,medianKbps:rates[Math.floor(rates.length/2)],p95Kbps:rates[Math.ceil(.95*rates.length)-1],peakKbps:rates.at(-1)};
  };
}

async function match(pages,joinsOnly=false){
  const [host,,,last]=pages;
  const each=f=>Promise.all(pages.map(f));
  const wait=fn=>each(p=>p.waitForFunction(fn));
  row.build=await host.locator('html').getAttribute('data-build');
  row.issued=0;row.phase='create';mark('group-joins');
  await host.locator('#create').click();await host.locator('#address').waitFor();
  const code=await host.locator('#address').innerText();assert(/^G[A-Z2-9]{5}$/.test(code));
  row.phase='guests';
  const join=Date.now();let idle=0;
  for(const [i,p] of pages.slice(1).entries()){
    if(!automatic && !joinsOnly && i===2 && transport==='tcp'){
      row.phase='late arrival';
      const entered=Date.now();
      await host.waitForTimeout(123000);
      idle=Date.now()-entered;row.lobbyWaitMs=idle;
      assert.equal(row.issued,6);
    }
    await p.locator('#code').fill(code);await p.locator('#join').click();
    await host.waitForFunction(n=>document.querySelectorAll('#seats li').length===n,i+2);
  }
  await wait(()=>document.querySelectorAll('#seats li').length===4);
  row.joinMs=Date.now()-join-idle;
  await prove(pages);assert.equal(row.issued,idle?7:4);
  row.phase='timing';
  await Promise.all(pages.slice(1).map(p=>p.waitForFunction(()=>{
    const data=JSON.parse(sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build));
    const join=data?.joins?.at(-1);
    return join?.[0]===1&&join[1]>0&&join[2]&&join[3]===2;
  })));
  row.guestRoutes=(row.guestRoutes||0)+3;
  if(joinsOnly)return;
  row.phase='rules';
  const stocks=tls?3:1;
  await host.locator('#room-stocks').selectOption(String(stocks));
  await each(p=>p.waitForFunction(n=>document.querySelector('#room-stocks').value===String(n),stocks));
  await host.locator('#stage').click();await host.locator('[data-vote=signal]').click();
  await wait(()=>document.querySelector('#seats').textContent.includes('Seat 4'));
  const keys=await host.evaluate(()=>FightControls.load(null).keyboard[0]);
  row.phase='ready';mark('group-ready');
  for(const p of [...pages].reverse())await p.locator('#ready').click();
  await wait(()=>window.sample?.known.matchFrames>60);
  const stop=automatic?()=>{}:sampleNetwork();
  try{
    row.phase='fight';mark('group-play');
    for(let i=0;i<8;i++){
      await each(p=>p.keyboard.press(keys.attack));
      await host.waitForTimeout(470);
    }
    await wait(()=>sample.confirmed>=300);
    await prove(pages);
    row.phase='reconnect';mark('group-reconnect');
    const drop=Date.now();
    await each(p=>p.evaluate(()=>{window.first=sample;window.before=sample.confirmed;}));
    await last.evaluate(()=>{
      const peer=room.peer,connect=peer.connect;
      peer.connect=()=>{throw Error('Offline');};
      window.restore=()=>{peer.connect=connect;};
      room.link.close();
    });
    await wait(()=>room.holding);
    await last.waitForTimeout(550);
    await last.evaluate(()=>restore());
    await wait(()=>!room.holding&&sample===first&&sample.confirmed>before+120);
    row.resume120Ms=Date.now()-drop;mark('group-resumed');
    assert.equal(await last.evaluate(()=>room.id),3);
    await prove(pages);
    async function finish(){
      await Promise.all(pages.slice(1).map(async(p,i)=>{
        const left=await p.evaluate(index=>sample.known.dogs[index].x<sample.known.dogs[0].x,i+1);
        const k=left?keys.left:keys.right;
        await p.keyboard.down(k);
        try{await p.locator('#result[open] #rematch:enabled').waitFor({timeout:55000});}
        finally{await p.keyboard.up(k);}
      }));
      await host.locator('#result[open] #rematch:enabled').waitFor({timeout:55000});
      const standings=await each(p=>p.locator('#standings tbody').innerText().then(s=>s.replace('You · ','')));
      assert(standings.every(b=>b===standings[0]));
      const states=await each(p=>p.evaluate(()=>[sample.known.matchFrames,sample.known.end,sample.known.random.state,
        sample.known.dogs.map(f=>[f.stocks,f.damage,f.x,f.y])]));
      for(const state of states.slice(1))assert.deepEqual(state,states[0]);
      assert.equal(states[0][3][0][0],stocks);assert(states[0][3].slice(1).every(d=>d[0]===0));return states[0][0];
    }
    row.phase='result';row.frames=await finish();
    row.phase='rematch';mark('group-rematch');await each(p=>p.locator('#rematch').click());
    await wait(()=>sample!==first&&sample.known.matchFrames>=210);
    await prove(pages);
    row.phase='second result';mark('group-second');row.rematchFrames=await finish();mark('group-end');
    assert.equal(row.errors,0);
    row.phase='passed';
  }finally{stop();}
}
(async()=>{
  await new Promise(resolve=>service.listen(9471,automatic?'192.0.2.10':'127.0.0.1',resolve));
  let browser,pages;
  const clients=[];
  try{
    if(automatic){
      row.phase='connecting isolated browsers';
      for(let i=1;i<=4;i++)clients.push(await chromium.connect(read('seat'+i),{timeout:15000}));
      if(tls)await parallelDuels(clients);
      row.phase='loading';
      pages=await Promise.all(clients.map((browser,i)=>client(browser,i,false)));
      await match(pages);
      return;
    }
    browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),
      args:['--ignore-certificate-errors-spki-list='+spki,'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    pages=await Promise.all([0,1,2,3].map(i=>client(browser,i)));
    await match(pages);
    if(transport==='udp'){
      const result={...row,ice:[...row.ice]};
      for(let n=0;n<5;n++){
        await Promise.all(pages.map(p=>p.close()));
        pages=await Promise.all([0,1,2,3].map(i=>client(browser,i)));
        await match(pages,true);
      }
      const guestChecks=row.guestRoutes;
      Object.assign(row,result,{guestChecks});
    }
  }catch(e){
    row.failure=e.name;
    row.location=e.stack?.match(/relay-readiness.js:\d+:\d+/)?.[0];
    row.measurements=await Promise.all((pages||[]).map(p=>p.evaluate(()=>[
      typeof window.df3TimeJoin,window.trace?.slice(0,6),sessionStorage.df3Meter==='1',
      JSON.parse(sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build))?.joins.slice(-1)
    ]).catch(()=>null)));
    row.last=await Promise.all((pages||[]).map(p=>p.evaluate(()=>[links.map(l=>l.iceConnectionState),signals.slice(0,8),window.sample?.known.matchFrames,
      window.sample?.known.dogs.map(f=>f.stocks),!!window.room?.holding]).catch(()=>null)));
    process.exitCode=1;
  }finally{
    await Promise.allSettled(clients.map(c=>c.close()));await browser?.close();service.close();
    console.log('::notice title=Four-seat relay::'+JSON.stringify(row));
  }
})();
