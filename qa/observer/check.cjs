'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
 try{
 for(const width of [320,390,1260]){
  const p=await browser.newPage({viewport:{width,height:768},acceptDownloads:true});
  const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**',r=>{requests.push('unexpected HTTP');return r.abort()});
  await p.goto(pathToFileURL('qa/observer/blank.html').href);
  const forms=p.locator('.log');assert.equal(await forms.count(),5);
  const first=forms.first();await first.locator('summary').click();
  const clock=first.locator('.tools button');
  await first.getByLabel('Build from Options').fill('66ac24b4');
  await clock.click();await p.waitForTimeout(260);
  assert(await first.locator('.pick select').isDisabled());
  await clock.click();
  assert(Number(await first.getByLabel('First playable fight').inputValue())>0);
  await first.getByLabel('First hesitation').fill('=test,"comma"');
  await first.getByLabel('Explains stocks').selectOption('Yes');
  await first.locator('.pick select').selectOption('2');
  assert.equal(await first.getByLabel('First hesitation').inputValue(),'');
  await first.getByLabel('Device').fill('Phone');
  await first.locator('.pick select').selectOption('1');
  assert.equal(await first.getByLabel('First hesitation').inputValue(),'=test,"comma"');
  const wait=p.waitForEvent('download');
  await first.getByRole('button',{name:'Download log'}).click();
  const dl=await wait;assert.equal(dl.suggestedFilename(),'Dog-Fight-3-First-Play.csv');
  const csv=fs.readFileSync(await dl.path(),'utf8');
  assert(csv.includes('66ac24b4')&&csv.includes('Phone')&&csv.includes('Yes')&&csv.includes("'=test,"+'""comma""'));
  assert.equal(csv.trim().split('\n').length,6);
  for(const form of await forms.all()){
    await form.evaluate(f=>{f.parentNode.open=true;f.open=true});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('::notice::Width',width,'five forms, distinct rows, first fight timer, quoted CSV roundtrip, no HTTP');
  await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
