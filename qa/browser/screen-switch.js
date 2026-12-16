'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const root='http://127.0.0.1:8080/';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
    p.setDefaultTimeout(9500);p.on('pageerror',e=>errors.push(e.message));
    const wait=s=>p.locator(s).waitFor(),click=s=>p.locator(s).click();
    const full=()=>p.evaluate(()=>!!document.fullscreenElement);
    async function toggle(want,selector){
      const before=await full();
      if(want===before)return;
      if(selector)await click(selector);else await p.keyboard.press('f');
      await p.waitForFunction(want=>!!document.fullscreenElement===want,want);
    }
    async function size(width,height,selector){
      await p.setViewportSize({width,height});
      await p.waitForFunction(selector=>{
        const el=document.querySelector(selector),r=el.getBoundingClientRect();
        return r.width>=innerWidth-2 && r.height>=innerHeight-2 && Math.abs(r.left)<2 && Math.abs(r.top)<2 &&
          el.width>0 && el.height>0;
      },selector);
    }
    await p.goto(root);await wait('#home:not([inert])');
    assert(await p.evaluate(()=>document.fullscreenEnabled));
    for(const mode of ['online','local']){
      await toggle(true,'#fullscreen');
      await click(mode==='local'?'[data-enter-mode=local]':'#home-online');
      await wait('#select:not([inert])');await wait('#select-full');
      console.log(mode,'fullscreen on arrival',await full());
      await toggle(false,'#select-full');
      if(mode==='online'){
        await p.locator('#tag').fill('Flo');await p.keyboard.press('f');
        assert.equal(await p.locator('#tag').inputValue(),'Flof');assert(!await full());
        await p.keyboard.press('Tab');
        assert.match(await p.locator('#duel').innerText(),/1v1/);
      }
      await p.locator('#select-full').focus();await toggle(true);
      if(mode==='local'){
        await click('#couch-start');await click('[data-vote=garden]');await wait('#fight-menu');
        await p.keyboard.press('p');await wait('#break[open]');
        await toggle(false,'#fight-full');
        await click('#resume');await size(390,844,'#ring');
        await size(844,390,'#ring');
        await p.keyboard.press('p');await wait('#break[open]');
        await size(320,700,'#ring');await wait('#resume');
        await click('#exit');await wait('#couch-start');
        await sizeSelect();
      }
      await click('#home');await wait('#home:not([inert]) #home-online');
      await toggle(false,'#fullscreen');
    }
    async function sizeSelect(){await p.setViewportSize({width:1280,height:720});await wait('#select-full');}
    await p.goto(root+'?resize#cutscenes');await click('[data-reel=opening]');await wait('#film-pause:enabled');
    if(await p.locator('#film-pause').getAttribute('data-paused')==='false')await click('#film-pause');
    await wait('#film-pause[data-paused=true]');
    await toggle(false);
    const read=()=>p.evaluate(()=>['film-time','story-speaker','story-text'].map(id=>document.getElementById(id).textContent));
    const story=await read();
    for(const [width,height] of [[2560,900],[390,844],[844,390],[1280,720]]){
      await size(width,height,'#story-cover');
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      assert.deepEqual(await read(),story);
      assert.equal(await p.locator('#film-pause').getAttribute('data-paused'),'true');
      for(const id of ['film-pause','story-next','story-text']){
        const b=await p.locator('#'+id).boundingBox();
        assert(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=height+1,JSON.stringify({width,height,id,b}));
      }
    }
    await click('#film-pause');await wait('#film-pause[data-paused=false]');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
