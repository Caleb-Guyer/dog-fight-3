'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const previous='previous/docs',candidate='docs',base='http://127.0.0.1:8080/dog-fight-3/';
let deployed=previous;
const build=dir=>fs.readFileSync(dir+'/index.html','utf8').match(/data-build="([^"]+)"/)[1];
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png'};
const server=http.createServer((req,res)=>{
  const name=new URL(req.url,base).pathname,root=path.resolve(deployed);
  if(!name.startsWith('/dog-fight-3/'))return res.writeHead(404).end();
  const file=path.resolve(root,name.slice('/dog-fight-3/'.length)||'index.html');
  if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  const ext=path.extname(file);
  res.setHeader('Content-Type',types[ext]||'application/octet-stream');
  res.setHeader('Cache-Control','public, max-age=600');
  res.setHeader('ETag','"'+build(deployed)+'-'+fs.statSync(file).size+'"');
  fs.createReadStream(file).pipe(res);
});
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),
    args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  const errors=[];
  try{
    async function page(rtc=false){
      const p=await browser.newPage();p.setDefaultTimeout(18000);
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
      if(rtc)await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
        const res=await r.fetch();await r.fulfill({response:res,body:await res.text()+
          "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}})}};"});
      });
      return p;
    }
    const older=build(previous),next=build(candidate),check=async(p,id)=>assert.equal(await p.locator('html').getAttribute('data-build'),id);
    assert.equal(older,'9c8a8183');assert.equal(next,'66ac24b4');
    const study=await page();
    await study.goto(base+'index.html#records/study');
    const review=async()=>{
      await study.reload();
      await study.locator('#film-defense [data-study]').waitFor();
      await check(study,build(deployed));
      const seek=study.locator('#clip-seek'),frame=Number(await seek.inputValue())+1;
      await study.locator('#film-step').click();
      assert.equal(+await seek.inputValue(),frame);
      const clock=study.locator('#dialog .clip-status output');
      const story=study.locator('#dispatch-story #film-time');
      assert.equal((await clock.textContent()).endsWith('Frame '+frame),true);
      assert.equal((await story.textContent()).endsWith('Frame '+frame),false);
      for(const file of ['match-review.js','replays.css']){
        const hash=require('node:crypto').createHash('sha256').update(fs.readFileSync(deployed+'/'+file)).digest('hex').slice(0,16);
        const url=base+file+'?v='+hash;
        assert(await study.evaluate(url=>[...document.scripts,...document.styleSheets].some(s=>s.src===url||s.href===url),url),url);
      }
    };
    const warm=await page();
    const link=await page();
    await link.goto(base+'index.html#online/duel');
    const timingCode=async()=>{
      await link.reload();
      await link.locator('#online-join').waitFor();
      await check(link,build(deployed));
      const url=await link.evaluate(()=>[...document.scripts].find(s=>s.src.includes('/online.js?')).src);
      const pack=fs.readFileSync(deployed+'/pack.html','utf8').match(/online\.js\?v=[a-f0-9]+/)[0];
      assert.equal(url,base+pack);
      const report=await page();
      await report.goto(base+'help.html#timing');
      await report.locator('#meter').click();
      await report.goto(base+'pack.html');
      await report.locator('#create').waitFor();
      assert.equal(await report.evaluate(()=>typeof window.df3TrackRound==='function'),deployed===candidate);
      await report.close();
      await review();
    };
    await timingCode();
    await warm.goto(base+'pack.html?story');
    await warm.locator('#take-call').waitFor();
    const progress={'dog-fight-3.lantern-shift.v1':'3','dog-fight-3.tag.0':'Player A','dog-fight-3.last-dispatch.v1':JSON.stringify({version:2,started:true,complete:true,room:4,stamps:31})};
    await warm.evaluate(data=>{for(const [k,v] of Object.entries(data))localStorage.setItem(k,v);},progress);
    const verify=async()=>{
      await warm.reload();await warm.locator('#take-call').waitFor();await check(warm,build(deployed));
      assert.equal(await warm.evaluate(()=>{
        const n=new DogPack.PackRollback(['pip','brisket','fern','otis'].map(dog=>({dog})),'signal',75,0,()=>{});
        n.slowRoom=true;
        for(let i=0;i<20;i++)n.tick(DogFight.idleInput);
        return n.head;
      }),12);
      const roomVer=await warm.evaluate(()=>[...document.scripts].find(s=>s.src.includes('/pack-room.js?')).src);
      assert.equal(roomVer,base+fs.readFileSync(deployed+'/pack.html','utf8').match(/pack-room\.js\?v=[a-f0-9]+/)[0]);
      assert.equal(await warm.locator('#invite-pause').count(),1);
      assert.equal(await warm.evaluate(()=>DogPack.PackRoom.prototype.dial.toString().includes('relay-attempt')),deployed===candidate);
      const ver=await warm.evaluate(()=>[...document.scripts].find(s=>s.src.includes('/pack-play.js?')).src);
      assert.equal(ver,base+fs.readFileSync(deployed+'/pack.html','utf8').match(/pack-play\.js\?v=[a-f0-9]+/)[0]);
      assert.deepEqual(await warm.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(progress)),progress);
    };
    await verify();
    deployed=candidate;await verify();await timingCode();
    await warm.locator('#take-call').click();await warm.locator('#roll').waitFor();
    const host=await page(true);
    await host.goto(base+'pack.html');await check(host,next);
    await host.locator('#create').click();await host.locator('#address').waitFor();
    const invite=base+'pack.html?room='+await host.locator('#address').innerText();
    const peer=await page(true);await peer.goto(invite);await peer.locator('#address').waitFor();await check(peer,next);
    deployed=previous;
    await verify();await timingCode();
    const guest=await page(true),other=await page(true);
    for(const p of [guest,other]){
      await p.goto(invite);await p.locator('#address').waitFor();await check(p,older);
    }
    const players=[host,peer,guest,other];
    await host.locator('#room-stocks').selectOption('1');
    await host.locator('#stage').click();await host.locator('[data-vote=signal]').click();
    await Promise.all(players.map(p=>p.waitForFunction(()=>document.querySelector('#room-stocks').value==='1')));
    for(const p of players){
      await p.waitForFunction(()=>document.querySelectorAll('#seats li').length===4);
      await p.evaluate(()=>{
        const room=DogPack.PackRoom.prototype,send=room.send,state=room.reportState;
        window.stamps={};
        const tick=DogPack.PackRollback.prototype.tick;
        DogPack.PackRollback.prototype.tick=function(...a){window.sim=this;return tick.apply(this,a);};
        room.send=function(c,msg){
          if(['frame','pulse','echo'].includes(msg[0]))setTimeout(()=>send.call(this,c,msg),78);
          else send.call(this,c,msg);
        };
        room.reportState=function(n,v){stamps[n]=v;return state.call(this,n,v);};
      });
    }
    await Promise.all(players.map(p=>p.locator('#room-lag').waitFor()));
    for(const p of [...players].reverse())await p.locator('#ready').click();
    await Promise.all(players.map(p=>p.waitForFunction(()=>stamps[120]!==undefined)));
    for(const p of [host,peer])assert.equal(await p.evaluate(()=>sim.slowRoom),true);
    for(let i=0;i<6;i++){
      await Promise.all(players.map(p=>p.keyboard.press(i%2?'Space':'j')));
      await host.waitForTimeout(260);
    }
    await Promise.all(players.map(p=>p.waitForFunction(()=>stamps[360]!==undefined)));
    const states=await Promise.all(players.map(p=>p.evaluate(()=>[stamps[120],stamps[240],stamps[360]])));
    for(const stamp of states)assert.deepEqual(stamp,states[0]);
    console.log('::notice::Two previous and two new seats agreed through 360 confirmed frames with delayed input.');
    const keys=await host.evaluate(()=>FightControls.load(null).keyboard[0]);
    await Promise.all(players.slice(1).map(async p=>{
      const left=await p.evaluate(()=>sim.known.dogs[sim.mine].x<sim.known.dogs[0].x);
      const k=left?keys.left:keys.right;
      await p.keyboard.down(k);
      try{await p.locator('#result[open] #rematch:enabled').waitFor();}
      finally{await p.keyboard.up(k);}
    }));
    await host.locator('#result[open] #rematch:enabled').waitFor();
    const standings=await Promise.all(players.map(p=>p.evaluate(()=>{
      window.prior=sim;
      return [sim.known.matchFrames,sim.known.end,sim.known.dogs.map(d=>[d.stocks,d.damage]),document.querySelector('#standings tbody').innerText.replace('You · ','')];
    })));
    for(const score of standings)assert.deepEqual(score,standings[0]);
    assert.equal(standings[0][2][0][0],1);
    await Promise.all(players.map(p=>p.locator('#rematch').click()));
    await Promise.all(players.map(p=>p.waitForFunction(()=>sim!==prior && sim.confirmed>=180)));
    console.log('::notice::Mixed group result agreed and rematch passed 180 frames.');
    await host.locator('#fight-menu').click();await host.locator('#exit').click();
    for(const p of players.slice(1)){
      await p.locator('#create').waitFor();
      assert.match(await p.locator('#status').innerText(),/host closed/i);
    }
    await warm.goto(base+'#adventure');await warm.locator('#route-stops button').first().waitFor();await check(warm,older);
    await warm.goto(base+'pack.html?local');await warm.locator('#couch-start').waitFor();await check(warm,older);
    await warm.goto(base+'help.html#saves');await warm.locator('#saves').waitFor();await check(warm,older);
    // Previous Duel host and existing new client can still exchange confirmed frames.
    const oldHost=await page(true),newGuest=await page(true);
    await oldHost.goto(base+'#online/duel');await check(oldHost,older);
    await oldHost.locator('#online-create').click();await oldHost.locator('#online-room-code').waitFor();
    const code=await oldHost.locator('#online-room-code').innerText();
    deployed=candidate;
    await newGuest.goto(base+'#room/'+code);await check(newGuest,next);
    await newGuest.locator('#online-join').waitFor();
    deployed=previous;
    for(const p of [newGuest,oldHost])await p.evaluate(()=>{
      const proto=DogOnline.OnlineSession.prototype,start=proto.beginRound;
      proto.beginRound=function(...args){window.activeDuel=this;return start.apply(this,args);};
    });
    await newGuest.locator('#online-join').click();
    for(const p of [newGuest,oldHost])await p.locator('#room-ready').click();
    await Promise.all([oldHost,newGuest].map(p=>p.waitForFunction(()=>window.activeDuel?.match?.confirmed>=180)));
    console.log('::notice::Both Duel clients confirmed 180 frames. Asset version matched across both cached reloads.');
    assert.deepEqual(errors,[]);
    console.log('::notice::Verified subdirectory reload, progress, invite, mixed preview room and old links',older,next,older);
  }finally{await browser.close();}
}
server.listen(8080,'127.0.0.1',()=>run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close()));
