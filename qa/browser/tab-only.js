'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict'),site='http://127.0.0.1:8080/';
async function run(browser,exception){
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const errors=[];
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(e.message));
  const press=id=>p.locator(id).click();
  try{
    await p.clock.install({time:new Date('2030-01-01Z')});
    await p.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await p.goto(site);
    const [yard,night]=await p.evaluate(()=>{
      const [a,b]=DispatchScript.chapters;
      localStorage.setItem(a.saveKey,JSON.stringify({version:2,started:true,room:a.lastRoom,complete:true,stamps:1}));
      return [a.saveKey,b.saveKey];
    });
    const deny=async key=>p.evaluate(({key,exception})=>{
      const write=Storage.prototype.setItem;window.refused=0;
      Storage.prototype.setItem=function(k,v){
        if(k.startsWith(key)){refused++;throw new DOMException('Write refused',exception);}
        return write.call(this,k,v);
      };
    },{key,exception});
    const warning=async()=>{
      await p.locator('#storage-warning').waitFor();
      assert(await p.evaluate(()=>refused>0));
    };
    await deny('dog-fight-3.school');
    const before=await p.evaluate(()=>localStorage.getItem('dog-fight-3.school'));
    await press('#welcome-play');await p.locator('#school-coach').waitFor();await p.clock.runFor(300);
    await warning();
    assert.equal(await p.evaluate(()=>localStorage.getItem('dog-fight-3.school')),before);
    console.log(exception,'Fight School');
    await p.goto(site+'?book#adventure');await p.locator('#dispatch-start').waitFor();
    await deny(night);
    const good=await p.evaluate(key=>localStorage.getItem(key),yard);
    await press('#dispatch-start');await press('#story-map');await warning();
    const marks=()=>p.locator('#route-marks').textContent();
    assert.match(await marks(),/this session/);
    await press('#route-switch');
    assert.doesNotMatch(await marks(),/this session/);
    await press('#route-switch');
    assert.match(await marks(),/this session/);
    assert.equal(await p.evaluate(key=>localStorage.getItem(key),yard),good);
    assert.equal(await p.evaluate(key=>localStorage.getItem(key),night),null);
    console.log(exception,'Adventure');
    await p.goto(site+'?record#solo/last-stock');
    await deny('dog-fight-3.record.');
    await p.keyboard.down('a');await p.clock.runFor(5500);await p.keyboard.up('a');
    await p.locator('[data-do=match-card]').waitFor({state:'attached'});
    await warning();
    assert(await p.locator('#dialog[open] #storage-warning').isVisible());
    assert.equal(await p.evaluate(()=>new FightRecords.Book(localStorage).list().length),0);
    assert.deepEqual(errors,[]);
    console.log(exception,'fight record');
  }finally{await p.close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{for(const exception of ['QuotaExceededError','SecurityError'])await run(browser,exception);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
