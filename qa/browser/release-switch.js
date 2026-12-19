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
    assert.equal(older,'5f3182f6');assert.equal(next,'35024718');
    const warm=await page();
    const link=await page();
    await link.goto(base+'index.html#online/duel');
    const timingCode=async()=>{
      await link.reload();
      await link.locator('#online-join').waitFor();
      await check(link,build(deployed));
      assert.equal(await link.evaluate(()=>typeof DogOnline.timeGroupInvite==='function'),deployed===candidate);
    };
    await timingCode();
    await warm.goto(base+'pack.html?story');
    await warm.locator('#take-call').waitFor();
    const progress={'dog-fight-3.lantern-shift.v1':'3','dog-fight-3.tag.0':'Player A','dog-fight-3.last-dispatch.v1':JSON.stringify({version:2,started:true,complete:true,room:4,stamps:31})};
    await warm.evaluate(data=>{for(const [k,v] of Object.entries(data))localStorage.setItem(k,v);},progress);
    const verify=async()=>{
      await warm.reload();await warm.locator('#take-call').waitFor();await check(warm,build(deployed));
      assert.deepEqual(await warm.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(progress)),progress);
    };
    await verify();
    deployed=candidate;await verify();await timingCode();
    await warm.locator('#take-call').click();await warm.locator('#roll').waitFor();
    const host=await page(true);
    await host.goto(base+'pack.html');await check(host,next);
    await host.locator('#create').click();await host.locator('#address').waitFor();
    const invite=base+'pack.html?room='+await host.locator('#address').innerText();
    deployed=previous;
    await verify();await timingCode();
    const guest=await page(true);await guest.goto(invite);
    await guest.locator('#address').waitFor();await check(guest,older);
    for(const p of [host,guest]){
      await p.waitForFunction(()=>document.querySelectorAll('#seats li').length===2);
      await p.locator('#ready').click();
    }
    for(const p of [host,guest])await p.locator('#fight-menu').waitFor();
    await guest.waitForTimeout(3200);
    for(const p of [host,guest])assert(await p.locator('#arena').isVisible());
    await host.locator('#fight-menu').click();await host.locator('#exit').click();
    await guest.locator('#create').waitFor();
    assert.match(await guest.locator('#status').innerText(),/host closed/i);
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
