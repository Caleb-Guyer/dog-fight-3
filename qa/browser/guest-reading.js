'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core');
const root='https://caleb-guyer.github.io/dog-fight-3/';
const build=require('node:fs').readFileSync('docs/index.html','utf8').match(/data-build="([a-f0-9]{8})"/)[1];
async function check(browser,duel){
  const row={build,duel,phase:'launch',errors:0};
  const host=await browser.newPage(),guest=await browser.newPage();
  try{
    for(const p of [host,guest]){
      p.on('pageerror',()=>row.errors++);
      p.setDefaultTimeout(24000);
    }
    await guest.addInitScript(()=>{
      const Native=window.RTCPeerConnection;
      window.transport=[];
      window.RTCPeerConnection=class extends Native{
        constructor(...args){super(...args);window.transport.push(this);}
      };
    });
    const help=root+'help.html#timing';
    await Promise.all([host.goto(root+(duel?'#online/duel':'pack.html')),guest.goto(help)]);
    for(const p of [host,guest])assert.equal(await p.locator('html').getAttribute('data-build'),build);
    row.phase='opt in';
    await guest.locator('#meter').click();
    assert.equal(await guest.evaluate(()=>sessionStorage.df3Meter),'1');
    row.phase='host';
    await host.locator(duel?'#online-create':'#create').click();
    const address=host.locator(duel?'#online-room-code':'#address');
    await address.waitFor();
    const code=await address.innerText();
    assert(/^[DG][A-Z2-9]{5}$/.test(code));
    row.phase='invite';
    const start=Date.now();
    await guest.goto(root+(duel?'#room/':'pack.html?room=')+code);
    if(duel)await guest.locator('#online-join').click();
    if(duel)await guest.locator('#room-ready').waitFor();
    else await guest.waitForFunction(()=>document.querySelectorAll('#seats li').length===2);
    row.openMs=Date.now()-start;
    assert.equal(await host.evaluate(()=>typeof window.df3TimeJoin),'undefined');
    row.phase='path';
    const path=await guest.evaluate(async()=>{
      const con=transport.find(c=>c.connectionState==='connected');
      const report=await con.getStats();
      const active=[...report.values()].find(s=>s.type==='transport' && s.selectedCandidatePairId);
      const pair=report.get(active.selectedCandidatePairId);
      return [report.get(pair.localCandidateId)?.candidateType,report.get(pair.remoteCandidateId)?.candidateType];
    });
    assert(path.every(type=>['host','srflx','prflx','relay'].includes(type)));
    row.selected=path.includes('relay')?'Relayed':'Direct';
    row.phase='reading';
    await guest.waitForFunction(()=>JSON.parse(sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build))?.joins?.at(-1)?.[3]>0);
    const saved=await guest.evaluate(()=>sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build));
    assert(!saved.includes(code)&&!saved.includes('candidateType')&&!saved.includes('credential'));
    const [kind,time,ok,route]=JSON.parse(saved).joins[0];
    assert.equal(kind,duel?3:2);assert(ok&&time>0);assert.equal(route,row.selected==='Direct'?1:2);
    row.timedMs=time;
    await guest.goto(help);
    const reading=await guest.locator('#readings').innerText();
    assert(reading.startsWith((duel?'Duel':'Group')+' invite · lobby in ')&&reading.endsWith(' · '+row.selected));
    row.phase='report';
    const report=guest.locator('#report-line');
    assert(!(await report.inputValue()).includes(reading));
    await guest.locator('#share-reading').check();
    assert((await report.inputValue()).includes(reading)&&!(await report.inputValue()).includes(code));
    await guest.locator('#meter-clear').click();
    assert.equal(await guest.locator('#readings').innerText(),'');
    assert(!(await report.inputValue()).includes(reading));
    assert.equal(await guest.evaluate(()=>sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build)),null);
    assert.equal(row.errors,0);row.phase='passed';
  }catch(e){
    row.error=e.name;
    row.line=e.stack?.match(/guest-reading.js:\d+:\d+/)?.[0];
    process.exitCode=1;
  }finally{
    console.log('::notice title=Guest reading::'+JSON.stringify(row));
    await guest.close();await host.close();
  }
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{for(const duel of [false,true])await check(browser,duel);}
  finally{await browser.close();}
})();
