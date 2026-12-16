'use strict';
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Run on hosted Linux only');
const {chromium}=require('playwright-core');
const root='http://127.0.0.1:8080/',slot='dog-fight-3.lantern-shift.v1';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    for(const width of [320,1280]){
      const context=await browser.newContext({viewport:{width,height:780},hasTouch:width===320});
      const page=await context.newPage(),errors=[];
      page.setDefaultTimeout(8000);
      page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
      await page.goto(root+'#options');
      const preview=await page.locator('meta[property="og:image"]').getAttribute('content');
      assert.equal(preview,'https://caleb-guyer.github.io/dog-fight-3/assets/screens/dawn.png');
      assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/screens/')).length),0);
      const link=page.locator('[data-do=help]');
      await link.waitFor();
      const build=await page.locator('html').getAttribute('data-build');
      assert.match(build,/^[a-f0-9]{8}$/);
      assert((await link.innerText()).includes(build));
      await page.evaluate(key=>{
        localStorage.setItem(key,3);localStorage.setItem(key+'.time',1732111111111);localStorage.setItem('unrelated','safe');
        localStorage.setItem('dog-fight-3.tag.0','Private Player');
      },slot);
      await link.click();await page.locator('#list .entry').waitFor();
      assert.equal(await page.locator('html').getAttribute('data-build'),build);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.match(await page.locator('#list').innerText(),/3 \/ 4 calls/);
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#backup').click()]);
      const file=await download.path();
      const backup=require('node:fs').readFileSync(file,'utf8');
      assert(!backup.includes('Private Player'));assert.equal(JSON.parse(backup).slots['lantern-shift.v1'],3);
      const saved=()=>page.evaluate(key=>localStorage.getItem(key),slot);
      await page.locator('#list button').click();await page.keyboard.press('Escape');assert.equal(await saved(),'3');
      await page.locator('#list button').click();await page.locator('#apply').click();
      await page.waitForFunction(key=>localStorage.getItem(key)===null,slot);
      assert.equal(await page.evaluate(k=>localStorage.getItem(k+'.time'),slot),null);
      await page.locator('#file').setInputFiles(file);await page.locator('#choices button').click();
      await page.locator('#apply').click();await page.waitForFunction(key=>localStorage.getItem(key)==='3',slot);
      assert.equal(await page.evaluate(()=>localStorage.getItem('unrelated')),'safe');
      assert.equal(await page.evaluate(k=>localStorage.getItem(k+'.time'),slot),'1732111111111');
      await page.locator('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"slots":{}}')});
      await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Could not read'));
      assert.equal(await saved(),'3');
      await page.goto(root+'help.html?from=online&room=GS3333#report');
      await page.locator('#report-path summary').click();
      for(const label of ['Join by code','Ready up','Vote']){
        await page.locator('#step').selectOption({label});await page.locator('#add-step').click();
      }
      await page.locator('#undo-step').click();
      await page.locator('#problem').selectOption({label:'Connection dropped'});
      const report=await page.locator('#report-line').inputValue();
      assert(report.endsWith('Join by code → Ready up\nConnection dropped'));
      const form=page.locator('#report #feedback');
      assert(await form.isVisible());
      assert.equal(await form.getAttribute('href'),'https://forms.gle/LtqQXucwcesByaVx6');
      assert.equal(await form.getAttribute('rel'),'noopener noreferrer');
      assert.equal(await page.locator('#report #issue').getAttribute('href'),'https://github.com/Caleb-Guyer/dog-fight-3/issues/new');
      assert(report.includes(build)&&report.includes('Online group')&&!report.includes('GS3333')&&!report.includes('Private Player'));
      await page.locator('#back').click();await page.locator('#quick').waitFor();
      assert.equal(await page.locator('#network-note [data-version]').innerText(),build);
      await page.goto(root+'#online/duel');await page.locator('#online-quick').waitFor();
      assert.equal(await page.locator('.duel-note [data-version]').textContent(),build);
      await page.goto(root+'help.html#edge-duel');
      const clip=page.locator('#edge-duel video'),box=await clip.boundingBox();
      assert(box.x>=0 && box.x+box.width<=width);
      const info=await clip.evaluate(async v=>{
        await v.play();
        return {time:v.duration,w:v.videoWidth,h:v.videoHeight};
      });
      assert(info.time>5 && info.time<6 && info.w===1280 && info.h===720);
      await page.waitForFunction(()=>document.querySelector('video').currentTime>.25);
      await page.locator('#edge-duel a').click();await page.locator('#couch-start').waitFor();
      assert.match(await page.locator('#couch-start').textContent(),/Start edge duel/i);
      await page.addInitScript(()=>{
        Storage.prototype.setItem=function(){throw new DOMException('Storage full','QuotaExceededError');};
      });
      await page.goto(root+'?blocked#options');
      await page.locator('[data-do=option-sound]').click();
      await page.locator('#dialog-close').click();
      await page.locator('#storage-warning').waitFor();
      assert.equal(await saved(),'3');assert.deepEqual(errors,[]);
      await context.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
