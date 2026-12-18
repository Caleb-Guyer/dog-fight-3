'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const root=process.argv.includes('--public')?'https://caleb-guyer.github.io/dog-fight-3/':'http://127.0.0.1:8080/';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(13000);
    await p.goto(root+'help.html');
    await p.locator('a[aria-label="Play Dog Fight 3"]').tap();
    await p.locator('#welcome-dismiss').waitFor();
    const site=await p.evaluate(async()=>{
      const meta=key=>document.querySelector('meta[property="og:'+key+'"]').content;
      const logo=new Image(),card=new Image();
      const url=new URL(meta('image'));
      if(url.origin!=='https://caleb-guyer.github.io'||url.pathname!=='/dog-fight-3/assets/screens/night-mail.png')throw Error('Unexpected preview URL');
      card.src=location.hostname==='127.0.0.1'?'./assets/screens/night-mail.png':url.href;
      logo.src=document.querySelector('link[rel="icon"]').href;
      await Promise.all([card.decode(),logo.decode()]);
      if(card.naturalWidth!==Number(meta('image:width')) || card.naturalHeight!==Number(meta('image:height')))throw Error('Preview dimensions');
      const preview=document.createElement('div');preview.id='crop-test';
      preview.style='position:fixed;inset:0;z-index:9999;background:#252337;display:grid;gap:10px;padding:12px;align-content:start;';
      for(const ratio of ['2 / 1','1200 / 630','1 / 1']){
        const tile=document.createElement('div');tile.style.aspectRatio=ratio;tile.style.background='url('+card.src+') center / cover';preview.append(tile);
      }
      document.body.append(preview);
      return {title:document.title,og:meta('title'),image:[card.naturalWidth,card.naturalHeight],alt:meta('image:alt'),icon:logo.naturalWidth};
    });
    assert.match(site.title,/Dog Fight 3/);assert.equal(site.og,'Dog Fight 3');assert(site.icon>=16);
    assert.deepEqual(site.image,[1200,630]);assert.match(site.alt,/Pip and Brisket/);
    await p.screenshot({path:'preview-390.png'});
    await p.evaluate(()=>document.getElementById('crop-test').remove());
    await p.locator('#welcome-dismiss').tap();await p.locator('#home:not([inert]) [data-enter-mode=solo]').tap();
    await p.locator('#roster [data-kind=pip]').waitFor();
    console.log('Signed-out phone launch',site);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
