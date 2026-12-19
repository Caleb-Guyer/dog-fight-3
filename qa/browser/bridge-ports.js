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
async function connected(host,guest){
  const pages=[host,guest],all=fn=>Promise.all(pages.map(fn));
  const scope=require('node:crypto').createHash('sha256')
    .update(engine+'-'+process.env.GITHUB_RUN_ID+'-'+process.env.GITHUB_RUN_ATTEMPT).digest('hex').slice(0,20);
  for(const p of pages){
    await p.route('**/pack-room.js*',async r=>{
      const res=await r.fetch(),body=await res.text();
      assert(body.includes('dogfight3-pack-1-'));
      await r.fulfill({response:res,body:body.replace('dogfight3-pack-1-','df3-test-'+scope+'-')});
    });
    await p.addInitScript(()=>{
      sessionStorage.df3Meter='1';
      const Native=window.RTCPeerConnection;
      window.RTCPeerConnection=class extends Native{
        constructor(options){super({...options,iceServers:[],iceTransportPolicy:'relay'});}
      };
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
  await guest.goto(root+'help.html#timing');
  const rows=await guest.locator('#readings').innerText();
  assert(!rows.includes(code));
  assert.match(rows,/Group invite . lobby in .*Relayed/);
  assert.match(rows,/Group of 2 . Guest . First fight . Result confirmed/);
  assert.match(rows,/Group of 2 . Guest . Rematch . Result confirmed/);
  const field=guest.locator('#report-line');
  assert(!(await field.inputValue()).includes('Result confirmed'));
  await guest.locator('#share-reading').check();
  const text=await field.inputValue();
  assert(text.includes('Result confirmed')&&!text.includes(code));
  await guest.locator('#meter-clear').click();
  assert.equal(await guest.locator('#readings').innerText(),'');
  assert(!(await field.inputValue()).includes('Result confirmed'));
  console.log('::notice::'+engine+' relay, rematch, private timing, opt-in report and clear passed.');
  assert.deepEqual(errors,[]);
}
(async()=>{
  let chrome,browser,guest,host;
  try{
    browser=await browsers[engine].launch({headless:true});
    console.log('::notice::Hosted '+engine+' '+browser.version());
    guest=await open(browser);
    chrome=await browsers.chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
    host=await open(chrome);await connected(host,guest);
  }catch(error){
    console.error('Stopped',engine,error.name,error.stack?.match(/bridge-ports.js:\d+:\d+/)?.[0]);
    process.exitCode=1;
  }finally{await chrome?.close();await browser?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
