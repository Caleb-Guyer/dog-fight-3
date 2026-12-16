'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const site='http://127.0.0.1:8080/';
const links=new Map();
for(const file of ['REFERENCE.md','README.md']){
  const md=fs.readFileSync(file,'utf8');
  for(const [,label,to] of md.matchAll(/\[([^\]\n]+)\]\(https:\/\/caleb-guyer\.github\.io\/dog-fight-3\/([^)]*)\)/g)){
    const url=new URL(to,site);
    assert.equal(url.origin,new URL(site).origin);
    links.set(to,label);
  }
}
async function route(browser,to){
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const rec={to,label:links.get(to),errors:[]};
  p.setDefaultTimeout(5000);
  try{
    p.on('pageerror',e=>rec.errors.push(e.message.slice(0,120)));
    p.on('response',r=>{if(r.status()>=400)rec.errors.push('http '+r.status()+' '+new URL(r.url()).pathname);});
    await p.goto(site+to,{waitUntil:'load'});
    // Wait through the first visit screen and lazy-loaded drill catalog.
    await p.waitForFunction(to=>{
      const has=s=>document.querySelector(s)?.getClientRects().length;
      if(location.pathname.endsWith('help.html'))return has('a');
      if(location.pathname.endsWith('pack.html'))return has('#select:not([inert]) #home');
      if(!to)return has('#welcome-play');
      if(has('#dispatch-loading'))return false;
      return has('dialog[open]:not([data-view=loading])')||has('#pause')||has('#dispatch-route')||
        has('#dispatch-story')||has('#cup-select')||has('#online-lobby')||has('#lobby');
    },to,{timeout:3800}).catch(()=>{rec.timeout=true;});
    await p.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);});
    Object.assign(rec,await p.evaluate(()=>{
      const vis=e=>e&&e.getClientRects().length;
      const screen=[...document.querySelectorAll('dialog[open],#select,#home,#match,#online-lobby,#lobby,#dispatch-route,#dispatch-story,#cup-select')]
        .filter(vis).sort((a,b)=>Number(!!b.open)-Number(!!a.open))[0];
      const active=screen||document;
      const heading=[...active.querySelectorAll('h1,h2,h3,#match-stage,#heading,#dialog-title')].filter(vis).map(n=>n.textContent.trim().slice(0,80));
      const buttons=[...active.querySelectorAll('a,button:not(:disabled),summary')].filter(vis);
      return {page:screen?.id||location.pathname,view:screen?.dataset.view,title:heading.slice(0,2).join(' / '),
        focus:document.activeElement.id||document.activeElement.tagName,targets:buttons.length,
        back:buttons.filter(b=>/back|menu|pause|return|close|cancel|leave|home|resume|next|continue|skip/i.test([b.textContent,b.getAttribute('aria-label'),b.id].join(' '))).map(b=>b.id||b.textContent.trim()).slice(0,3)};
    }));
    if(rec.view==='dispatch-load')rec.errors.push('unresolved load');
    if(rec.page==='match'){
      await p.keyboard.press('Escape');
      await p.locator('dialog[open]').first().waitFor({timeout:1300});
      rec.escape=await p.locator('dialog[open]').first().getAttribute('data-view');
    }
    if(to && rec.page==='home')rec.errors.push('unexpected home');
    if(!to && (rec.page!=='home'||rec.focus!=='welcome-play'))rec.errors.push('unexpected first visit');
    if(!rec.targets)rec.errors.push('no enabled controls');
  }catch(e){rec.errors.push(e.message.split('\n')[0]);}
  finally{await p.close();}
  return rec;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const queue=[...links.keys()],out=[];
    assert(queue.length>=270);
    async function visit(){
      while(queue.length){
        const item=await route(browser,queue.shift());out.push(item);
        if(item.timeout||item.errors.length)console.log('Problem',JSON.stringify(item));
        if(!(out.length%25))console.log('checked',out.length);
      }
    }
    await Promise.all([visit(),visit()]);
    fs.writeFileSync('guide-paths.json',JSON.stringify(out.sort((a,b)=>a.to.localeCompare(b.to)),null,2));
    const failed=out.filter(r=>r.timeout||r.errors.length);
    console.log('::notice title=Guide links::'+out.length+' clean profiles, '+out.filter(r=>r.escape).length+' match escapes, '+failed.length+' failures');
    assert.equal(failed.length,0);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
