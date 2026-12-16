'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const root='http://127.0.0.1:8080/';
async function run(browser,mobile){
  const page=await browser.newPage(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack);});
  const press=s=>mobile?page.locator(s).tap():page.locator(s).click();
  page.setDefaultTimeout(12000);
  try{
    const training='[data-enter-mode=training]';
    await page.goto(root);await press(training);
    await page.locator('#train-free:focus').waitFor();
    assert.equal(await page.locator('.training-pick').count(),3);
    assert.match(await page.locator('#train-loss').innerText(),/sample KO/);
    assert(await page.locator('.training-pick').evaluateAll(rows=>rows.every(el=>el.scrollWidth<=el.clientWidth+1)));
    await page.screenshot({path:'training-'+(mobile?'phone':'desk')+'.png'});
    await press('#train-loss');await page.locator('#dialog[data-view=finish-recovery]').waitFor();
    await page.goto(root+'?return=training');await press(training);
    await press('#train-dog');await press('[data-class-dog=otis]');
    assert.equal(await page.locator('[data-class-back]').innerText(),'Training');
    await press('[data-class-back]');await press('#train-free');await press('#lobby-home');
    // This is a saved-results fixture. The last loss was from the second seat,
    // followed by a win and a shared-keyboard loss that should be ignored.
    await page.evaluate(()=>{
      const book=new FightRecords.Book(localStorage);
      const player=kind=>({kind,coat:0,damage:0,hits:1,blocks:0,parries:0,techs:0,knockdowns:0,shieldBreaks:0});
      const card={players:['otis','fern'].map(player),frames:5400,reason:'ko',losses:[
        {slot:1,frame:5400,damage:114,remaining:0,zone:'bottom',suddenRound:0}
      ]};
      const entry={time:Date.now()-1000,mode:'online',side:1,stage:'nightmail',form:'original',round:0,winner:0,card};
      book.add(entry);
      book.add({...entry,time:entry.time+1,winner:1});
      book.add({...entry,time:entry.time+2,mode:'local'});
    });
    await press(training);await page.locator('#train-loss').waitFor();
    assert.match(await page.locator('#train-loss').textContent(),/Fern vs Otis .*Practice recovery/);
    await press('#train-loss');await page.locator('#recovery-tip:visible').waitFor();
    await press('#return-fight');await page.locator('#dialog[data-view=record-card]').waitFor();
    assert.equal(await page.evaluate(()=>new FightRecords.Book(localStorage).list().length),3);
    await page.goto(root+'?test=directory#training/free/fern');await press('#practice-menu');
    const search=page.locator('#practice-query');
    for(const [term,id,dog] of [['Saltwind Wharf','ledge-wharf','Pip'],['double grab','combo-pairs','Fern'],
        ['Lantern return','ledge-lantern','Fern'],['edge smash','edge-duel',null]]){
      const selector='[data-exercise="'+id+'"]';
      await search.fill(term);await press(selector);
      await page.locator('#home:visible').waitFor();
      assert.match(page.url(),/pack[.]html/);
      assert(!decodeURIComponent(page.url()).includes(term));
      assert.equal(await page.locator('#home').textContent(),'‹ Find a drill');
      if(dog)assert.equal(await page.locator('#dog-name').textContent(),dog);
      if(id==='ledge-lantern')await page.goBack();
      else await press('#home');
      await search.waitFor();assert.equal(await search.inputValue(),term);
      await page.locator(selector+':focus').waitFor();
      assert(!page.url().includes(encodeURIComponent(term)));
    }
    await page.goto(root+'pack.html?grabs');
    await press('#home');await search.waitFor();assert.equal(await search.inputValue(),'');
    assert.deepEqual(errors,[]);
    console.log('::notice::Restored drill search, selection and Fern via Back and Find a drill. Mobile '+mobile);
  }finally{await page.context().close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:require('node:child_process').execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{for(const mobile of [false,true])await run(browser,mobile);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
