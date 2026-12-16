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
    await page.goto(root+'#training/free/fern');await press('#practice-menu');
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
