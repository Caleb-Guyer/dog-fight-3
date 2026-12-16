'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict');
module.exports=async function library(page){
  // Use only the reels unlocked by playing both chapters. Preserve the same tab,
  // the completed progress and the installed browser clock.
  const screens=[[1024,768],[1280,720],[1680,720],[2560,720],[390,844],[844,390]];
  const click=s=>page.locator(s).click();
  const ready=async()=>page.locator('#film-pause:enabled').waitFor();
  async function shelf(number){
    if(!(await page.locator('#route-number').textContent()).endsWith(String(number)))await click('#route-switch');
    await click('#route-films');
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await shelf(1);
  let attempts=0;
  await page.route(/\/film-opening\.js/,async route=>{
    if(!attempts++)return route.abort();
    await new Promise(resolve=>setTimeout(resolve,350));
    await route.continue();
  });
  await click('[data-reel=opening]');
  await page.getByText('Retry cutscene',{exact:true}).waitFor();
  await click('#story-next');
  assert(await page.locator('#story-next').isDisabled());
  await ready();
  assert.equal(attempts,2);
  await click('#story-map');
  await page.evaluate(()=>{
    const start=DispatchFilm.play;
    DispatchFilm.play=function(...args){
      const film=window.projected=start.apply(this,args);
      const sound=film.score.cue;
      film.score.cue=function(...a){
        window.signals=(window.signals||0)+1;
        return sound.apply(this,a);
      };
      return film;
    };
  });
  let views=0;
  for(const key of ['opening','rescue','boss','ending','nightmail','firstlight']){
    if(key==='nightmail'){
      await click('#dialog-close');await shelf(2);
    }
    await click('[data-reel='+key+']');await ready();
    assert.equal(await page.locator('#film-pause').textContent(),'Play');
    await page.clock.runFor(90);
    assert.equal(await page.evaluate(()=>projected.time),0);
    const captions=await page.evaluate(()=>DispatchFilm.captions[projected.key]);
    for(const [i,[speaker,line]] of captions.entries()){
      assert.equal(await page.locator('#story-speaker').textContent(),speaker);
      assert.equal(await page.locator('#story-text').textContent(),line);
      for(const [width,height] of screens){
        await page.setViewportSize({width,height});await page.clock.runFor(85);
        // Playwright's virtual clock does not flush Chromium's native ResizeObserver.
        await page.evaluate(()=>new Promise(resolve=>{
          const observer=new ResizeObserver(()=>{observer.disconnect();resolve();});
          observer.observe(document.querySelector('#story-cover'));
        }));
        const check=await page.evaluate(()=>{
          const r=s=>document.querySelector(s).getBoundingClientRect();
          const c=r('#story-cover'),t=r('#story-text'),tools=r('.film-controls');
          const {left,right,top,bottom}=projected.view;
          const x=c.width/(right-left),y=c.height/(bottom-top);
          const bounds=DispatchFilm.area();
          return {full:Math.abs(c.width-innerWidth)<=2&&Math.abs(c.height-innerHeight)<=2&&Math.abs(c.left)<=1&&Math.abs(c.top)<=1,
            scaled:Math.abs(x/y-1)<.012,actors:left<=0&&right>=320&&top<=0&&bottom>=180&&
              c.top-top*y>=bounds.above-4&&c.top+(180-top)*y<=c.bottom-bounds.below+4,
            caption:t.width>50&&t.left>=0&&t.right<=innerWidth&&t.top>0&&t.bottom<=tools.top+1&&tools.bottom<=innerHeight+1,
            buttons:['#story-next','#film-pause','#story-map'].every(s=>r(s).left>=0&&r(s).right<=innerWidth+1),
            detail:[left,right,top,bottom,c.width,c.height,t.top,t.bottom,tools.top,tools.bottom,bounds]};
        });
        const bad=['full','scaled','actors','caption','buttons'].filter(k=>!check[k]);
        assert.deepEqual(bad,[],[key,i,width,JSON.stringify(check)].join(' '));
        if(!i&&[390,2560].includes(width))await page.screenshot({path:'cinema-'+key+'-'+width+'.png'});
        views++;
      }
      await click('#story-next');
    }
    await page.locator('[data-reel='+key+']:focus').waitFor();
    await page.setViewportSize({width:1280,height:720});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await click('[data-reel='+key+']');await ready();
    await page.clock.runFor(1350);await click('#film-pause');
    const marker=()=>page.evaluate(()=>[projected.time,projected.frame,projected.cue,window.signals||0]);
    const frozen=await marker();
    assert(frozen[0]>0&&frozen[1]>0);
    await page.clock.runFor(370);assert.deepEqual(await marker(),frozen);
    await click('#film-pause');await page.clock.runFor(330);assert((await marker())[0]>frozen[0]);
    await click('#story-map');await page.emulateMedia({reducedMotion:'reduce'});
  }
  const count=await page.evaluate(()=>window.signals||0);
  assert(count>0);assert.equal(views,90);
  console.log('::notice::Cutscenes on six screen sizes, '+views+' shots, '+count+' cue calls, pause, resume, skip, failure and retry');
};
