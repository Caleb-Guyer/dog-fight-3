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
async function back(browser,to,input){
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const rec={to,input,errors:[]};
  p.setDefaultTimeout(4500);
  try{
    p.on('pageerror',e=>rec.errors.push(e.message.slice(0,120)));
    if(input==='pad')await p.addInitScript(()=>{
      const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
      const gamepad={index:0,id:'Standard',connected:true,axes:[0,0,0,0],buttons,mapping:'standard'};
      window.pulse=async i=>{
        buttons[i].pressed=true;
        await new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)));
        buttons[i].pressed=false;
        await new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)));
      };
      Object.defineProperty(navigator,'getGamepads',{value:()=>[gamepad]});
    });
    await p.goto(site+to);
    await p.waitForSelector('#select:not([inert]) #home');
    const active=await p.evaluate(()=>[document.activeElement.id||document.activeElement.tagName,document.activeElement.closest('#select')!==null]);
    rec.focus=active[0];assert(active[1],'No active setup control');
    const dest=await p.locator('#home').evaluate(el=>({url:el.href,label:el.innerText.trim()}));
    rec.back=dest.label;
    if(to==='pack.html?local'){
      if(input==='pad'){
        const first=p.locator('#couch-slots [data-slot="0"]');
        await p.evaluate(()=>pulse(0));await p.evaluate(()=>pulse(0));
        assert.equal(await first.getAttribute('data-ready'),'true');
        await p.evaluate(()=>pulse(1));
        assert.equal(await first.getAttribute('data-ready'),'false');
      }else{
        await p.locator('#couch-start').press('Enter');
        await p.waitForSelector('#stage-ballot[open]');
        await p.keyboard.press('Escape');
        await p.waitForSelector('#couch-start:focus');
      }
    }
    if(input==='pad')await p.evaluate(()=>{pulse(1);});
    else await p.keyboard.press('Escape');
    await p.waitForURL(dest.url);
    rec.target=new URL(p.url()).hash||'home';
    await p.locator('#dispatch-loading').waitFor({state:'hidden'});
    await p.locator('dialog[open],#home,#dispatch-route').filter({visible:true}).first().waitFor();
  }catch(e){rec.errors.push(e.message.split('\n')[0]);}
  finally{await p.close();}
  return rec;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const out=[],paths=[...links.keys()].filter(to=>to==='#online'||to.startsWith('pack.html'));
    assert(paths.length>=36);
    const queue=paths.flatMap(to=>['keyboard','pad'].map(input=>({to,input})));
    async function visit(){
      while(queue.length){
        const {to,input}=queue.shift();
        const item=await back(browser,to,input);out.push(item);
        if(item.errors.length)console.log('Problem',JSON.stringify(item));
      }
    }
    await Promise.all([visit(),visit()]);
    fs.writeFileSync('back.json',JSON.stringify(out,null,2));
    const failed=out.filter(r=>r.errors.length);
    console.log('::notice title=Setup links::'+out.length+' clean returns checked, '+failed.length+' failures');
    assert.equal(failed.length,0);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
