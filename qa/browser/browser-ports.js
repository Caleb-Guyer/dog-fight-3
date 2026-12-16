'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const browsers=require('playwright-core'),engine=process.env.ENGINE;
assert(['firefox','webkit'].includes(engine));
const root='http://127.0.0.1:8080/';
const errors=[];
async function open(browser){
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  return page;
}
async function solo(page){
  await page.goto(root);
  await page.locator('#welcome-dismiss').click();
  await page.locator('[data-enter-mode=solo]').click();
  await page.locator('#start').click();
  await page.locator('#pause').waitFor();
  const version=await page.evaluate(()=>document.documentElement.dataset.build);
  await page.locator('#game:focus').waitFor();
  await page.evaluate(()=>{
    window.pauseTrace=[];
    for(const type of ['keydown','keyup','cancel','close'])document.addEventListener(type,e=>pauseTrace.push([type,e.code,e.target.id,document.querySelector('#dialog').open]),true);
    new MutationObserver(()=>pauseTrace.push(['dialog',document.querySelector('#dialog').open])).observe(document.querySelector('#dialog'),{attributes:true,attributeFilter:['open']});
  });
  const fullscreen=()=>page.evaluate(()=>!!(document.fullscreenElement || document.webkitFullscreenElement));
  const startedFull=await fullscreen();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
  const paused=await page.locator('[data-do=resume]').isVisible();
  const stillFull=await fullscreen();
  console.log('::notice::'+JSON.stringify({startedFull,stillFull,paused,trace:await page.evaluate(()=>pauseTrace)}));
  if(!paused){
    assert(startedFull && !stillFull,'Only a native fullscreen exit may consume Escape');
    await page.keyboard.press('Escape');
  }
  await page.locator('[data-do=resume]').waitFor();
  await page.locator('[data-do=resume]').click();
  await page.keyboard.press('p');await page.locator('[data-do=resume]').click();
  await page.keyboard.down('a');
  await page.locator('#dialog[open]').waitFor({timeout:80000});
  await page.keyboard.up('a');
  assert(await page.locator('#dialog-body button:visible').count()>0);
  const title=await page.locator('#dialog-title').innerText();
  console.log('::notice::'+engine+' '+version+' from fresh storage through solo pause and result '+title);
  await page.goto(root);
  await page.locator('#home-cup').click();
  await page.locator('#cup-select[data-view=roster]').waitFor();
  assert.equal(await page.locator('#cup-select [data-cup-dog]').count(),6);
  await page.goto(root+'pack.html?local');
  await page.locator('#couch-slots [data-slot="1"]').click();
  await page.locator('#couch-source').selectOption('cpu');
  await page.locator('#couch-start').click();
  await page.locator('[data-vote=nightmail]').click();
  await page.locator('#fight-menu').waitFor();
  await page.keyboard.press('p');await page.locator('#exit').click();
  await page.locator('#couch-slots').waitFor();
  console.log('::notice::'+engine+' Cup select and local Night Mail passed.');
}
async function connected(host,guest){
  const pages=[host,guest],all=fn=>Promise.all(pages.map(fn));
  for(const p of pages){
    await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
      const res=await r.fetch();
      await r.fulfill({response:res,body:await res.text()+
        "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}})}};"});
    });
  }
  await host.goto(root+'pack.html');
  await host.locator('[data-dog=clover]').click();await host.locator('#create').click();
  const code=await host.locator('#address:visible').innerText(),start=Date.now();
  await guest.goto(root+'pack.html?room='+code);
  await all(p=>p.waitForFunction(()=>document.querySelectorAll('#seats li').length===2));
  const join=Date.now()-start;
  assert(join<15000);
  await host.locator('#room-stocks').selectOption('1');
  await host.locator('#stage').click();await host.locator('[data-vote=nightmail]').click();
  await guest.locator('[data-dog=otis]').click();
  await all(p=>p.waitForFunction(()=>document.querySelector('#room-stocks').value==='1' && !document.querySelector('#seats [data-ready=true]')));
  await guest.locator('#ready').click();
  await host.locator('#seats [data-ready=true]').waitFor();
  await host.locator('#ready').click();
  for(let round=1;round<=2;round++){
    if(round===2)for(const p of pages)await p.locator('#rematch').click();
    await all(p=>p.locator('#fight-menu').waitFor());
    await all(p=>p.locator('#result[open]').waitFor({state:'hidden'}));
    await guest.keyboard.down('d');
    await all(p=>p.locator('#result[open] #rematch:enabled').waitFor({timeout:75000}));
    await guest.keyboard.up('d');
    const winners=await all(p=>p.locator('#winner').textContent());
    assert.equal(winners[0],winners[1]);assert.equal(winners[0],'P1 wins');
    const results=await all(p=>p.locator('#outcome').textContent());
    assert.equal(results[0],results[1]);assert.match(results[0],/Clover/);
    const boards=await all(p=>p.locator('#standings').textContent());
    assert.match(boards[0],/P1You · Clover/);assert.match(boards[1],/P2You · Otis/);
    assert.equal(boards[0].replace('You · ',''),boards[1].replace('You · ',''));
    assert.match(boards[0],/1P1You · Clover002P2Otis01$/);
    console.log('::notice::'+JSON.stringify({engine,join,round,winner:winners[0]}));
  }
  assert.deepEqual(errors,[]);
}
(async()=>{
  let chrome,browser,guest,host;
  try{
    browser=await browsers[engine].launch({headless:true});
    console.log('::notice::Hosted '+engine+' '+browser.version());
    guest=await open(browser);await solo(guest);
    if(!await guest.evaluate(()=>typeof RTCPeerConnection==='function')){
      assert.deepEqual(errors,[]);
      console.log('::warning::This hosted engine has no WebRTC support. Only solo and couch were tested.');
      return;
    }
    chrome=await browsers.chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
    host=await open(chrome);await connected(host,guest);
  }catch(error){
    for(const p of [host,guest])if(p)console.log(await p.evaluate(()=>({screen:location.pathname,
      title:document.querySelector('#dialog-title')?.textContent,status:document.querySelector('#status')?.textContent,
      active:document.activeElement?.id})).catch(()=>null));
    throw error;
  }finally{await chrome?.close();await browser?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
