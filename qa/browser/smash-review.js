'use strict';
const assert=require('node:assert/strict');
if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Use hosted Linux for browser input.');
async function sample(browser,site,device){
  const touch=device==='touch',pad=device==='controller';
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1180,height:720},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  try{
    if(pad)await page.addInitScript(()=>{
      const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{id:'Hosted pad',index:0,mapping:'standard',axes:[0,0,0,0],buttons}]});
      window.pressPad=(i,on)=>Object.assign(buttons[i],{pressed:on,value:Number(on)});
    });
    await page.clock.install({time:new Date('2030-01-01Z')});await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    const enter=async selector=>{
      const button=page.locator(selector);await button.waitFor();
      if(touch)return button.tap();
      if(!pad)return button.press('Enter');
      await button.focus();
      for(const on of [true,false]){await page.evaluate(v=>pressPad(0,v),on);await page.clock.runFor(32);}
    };
    await page.goto(site+'#tutorial/smash-timing');await enter('#rematch-mark');
    assert.equal(await page.locator('#rematch-rink output').textContent(),'Contact');
    assert.deepEqual(await page.locator('#rematch-rink figcaption span').allTextContents(),
      ['Pip 0% / Brisket 13%','Pip 7% / Brisket 0%']);
    await page.waitForFunction(()=>document.querySelector('#replays-sheet')?.sheet,null,{polling:25});
    const size=await page.locator('#dialog-body').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,
      outside:Array.from(el.querySelectorAll('*')).filter(n=>n.getBoundingClientRect().right>el.getBoundingClientRect().right+1).map(n=>n.id || n.tagName)}));
    assert(size.scroll<=size.width+1,device+' replay layout '+JSON.stringify(size));
    await enter('#smash-takeover');
    if(touch){
      const p=await page.locator('[data-touch=shield]').boundingBox();assert(p);
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x+p.width/2,y:p.y+p.height/2}]});
      await page.clock.runFor(2200);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
      if(pad)await page.evaluate(()=>pressPad(4,true));else await page.keyboard.down('l');
      await page.clock.runFor(2200);
      if(pad)await page.evaluate(()=>pressPad(4,false));else await page.keyboard.up('l');
    }
    assert.match(await page.locator('#smash-after').textContent(),/shielded Brisket/);
    await enter('[data-do=trial-results]');await enter('#rematch-film-back');
    await enter('#record-smash');assert.equal(await page.locator('#dialog-title').textContent(),'One frame on Picnic Table');
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
async function personal(browser,site){
  const page=await browser.newPage({reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  try{
    await page.addInitScript(()=>{
      const random=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=a=>a instanceof Uint32Array && a.length===1?a.fill(42):random(a);
    });
    await page.clock.install({time:new Date('2030-01-01Z')});await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await page.goto(site+'#tutorial/first-match');await page.locator('#match:visible').waitFor();
    await page.evaluate(()=>{
      const step=DogFight.Battle.prototype.step;
      window.fought=0;
      DogFight.Battle.prototype.step=function(...args){
        const original=step.apply(this,args);
        if(this.mode==='solo')window.fought=this.matchFrames;
        return original;
      };
    });
    const advance=async frame=>{
      for(let i=0;i<200 && await page.evaluate(()=>fought)<frame;i++)await page.clock.runFor(16);
      assert.equal(await page.evaluate(()=>fought),frame);
    };
    await page.keyboard.down('d');await advance(33);await page.keyboard.down('i');
    await advance(36);await page.keyboard.up('d');await advance(57);await page.keyboard.up('i');
    await page.keyboard.down('a');
    for(let i=0;i<45 && !await page.locator('.school-result').count();i++)await page.clock.runFor(1600);
    await page.keyboard.up('a');
    const review=page.locator('[data-smash-review]');
    await review.waitFor();assert.match(await page.locator('.school-verdict').textContent(),/while Bolt Kick was charging/);
    assert.equal(await page.locator('.school-result-actions button').count(),2);
    await review.press('Enter');await page.locator('#rematch-mark').press('Enter');
    assert.equal(await page.locator('#rematch-rink output').textContent(),'Contact');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-smash-review')),true);
    await page.goto(site+'?saved-smash#records');await page.locator('[data-record-id]').first().press('Enter');
    await page.locator('[data-saved-clip=smash]').press('Enter');
    assert.match(await page.locator('#smash-verdict').textContent(),/while Bolt Kick was charging/);
    await page.locator('#smash-takeover').press('Enter');await page.clock.runFor(2600);
    assert(await page.locator('#smash-after').isVisible());
    await page.locator('[data-do=trial-results]').press('Enter');await page.locator('#rematch-film-back').press('Enter');
    await page.locator('[data-saved-clip=smash]').waitFor();
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}
module.exports={sample,personal};
if(require.main===module)(async()=>{
  const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
  const b=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const site='http://127.0.0.1:8080/';
  try{
    const failures=[];
    for(const d of ['keyboard','touch','controller','first match']){
      try{if(d==='first match')await personal(b,site);else await sample(b,site,d);}
      catch(err){console.error(d,err);failures.push(d);}
    }
    assert.deepEqual(failures,[]);
  }
  finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
