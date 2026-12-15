'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const root='http://127.0.0.1:8080/';
const sizes=[[320,568],[390,844],[844,390],[667,375]];
async function check(page,pack,flipped){
  const attr=pack?'data-key':'data-touch';
  const panel=pack?'#touch':'.touch-pad';
  await page.locator(panel).waitFor();
  await page.waitForFunction(()=>window.TouchPanel!==undefined);
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>innerWidth===w,width);
    const buttons=await page.locator(panel+' button').evaluateAll((bs,attr)=>bs.map(b=>{
      const r=b.getBoundingClientRect();
      return {id:b.getAttribute(attr),x:r.left,y:r.top,right:r.right,bottom:r.bottom,w:r.width,h:r.height,
        opacity:getComputedStyle(b.parentElement).opacity,
        hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b};
    }),attr);
    const key=id=>buttons.find(b=>b.id===id);
    const label=JSON.stringify({width,height,pack,flipped});
    assert.equal(key('left').x>key('attack').x,flipped,label);
    assert(key('left').x<key('right').x,label);
    assert.equal(key('attack').opacity,flipped?'0.6':'1');
    for(const b of buttons){
      const message=label+JSON.stringify(b);
      assert(b.x>=0&&b.y>=0&&b.right<=width+.1&&b.bottom<=height+.1,message);
      assert(b.hit && b.w>=27 && b.h>=30,message);
      for(const other of buttons)if(other!==b)assert(other.right<=b.x+.1 || other.x>=b.right-.1 ||
        other.bottom<=b.y+.1 || other.y>=b.bottom-.1,message);
    }
    if(flipped&&(width===320||width===844))await page.screenshot({path:'touch-'+(pack?'group':'duel')+'-'+width+'.png'});
    console.log('::notice::'+label,buttons.length,Math.round(key('jump').h));
  }
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const tap=s=>page.locator(s).first().tap();
  const edit=key=>tap('#touch-choices [data-edit="'+key+'"]');
  page.setDefaultTimeout(14000);
  try{
    await page.goto(root);await tap('#welcome-dismiss');await tap('#home-options');await tap('#edit-touch');
    await edit('side');await edit('size');await edit('opacity');
    const prefs=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dog-fight-3.touch.v1')));
    assert.deepEqual(await prefs(),{left:true,size:115,opacity:60});
    await page.goto(root+'?coached#tutorial/first-match');
    await check(page,false,true);
    await tap('#pause');await tap('#edit-touch');await edit('size');
    assert.equal((await prefs()).size,85);
    await edit('size');await edit('size');await tap('[data-do=resume]');
    await page.goto(root+'pack.html?solo');await tap('#spar');
    await check(page,true,true);
    await tap('#fight-menu');await tap('#edit-touch');await edit('reset');
    assert.deepEqual(await prefs(),{left:false,size:100,opacity:100});
    await tap('#resume');await check(page,true,false);
    await page.goto(root+'?reset#tutorial/first-match');await check(page,false,false);
    assert.deepEqual(errors,[]);
  }catch(e){
    await page.screenshot({path:'touch-failed.png'});throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
