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
async function probe(browser,to,controller){
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const row={to,controller,steps:[],errors:[]};
  p.setDefaultTimeout(4000);
  try{
    p.on('pageerror',e=>row.errors.push(e.message.slice(0,120)));
    if(controller)await p.addInitScript(()=>{
      const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
      const gamepad={id:'Standard',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[gamepad]});
      window.pulse=async n=>{
        const tick=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        buttons[n].pressed=true;await tick();buttons[n].pressed=false;await tick();
      };
    });
    await p.goto(site+to);
    await p.evaluate(()=>document.fonts.ready);
    const state=async()=>{
      await p.locator('#dispatch-loading').waitFor({state:'hidden'});
      return p.evaluate(async()=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const vis=e=>e.getClientRects().length;
        const el=document.querySelector('dialog[open]')||[...document.querySelectorAll('#home,#match,#online-lobby,#lobby,#dispatch-route,#dispatch-story,#cup-select')].find(vis);
        const a=document.activeElement;
        const focused=vis(a)&&a!==document.body&&(el?.tagName!=='DIALOG'||el.contains(a));
        return {screen:el?.dataset.view||el?.id,focus:focused?(a.id||a.dataset.do||a.tagName):null,
          heading:[...el.querySelectorAll('h1,h2,h3')].find(vis)?.textContent?.trim().slice(0,36)};
      });
    };
    for(let i=0;i<8;i++){
      const s=await state(),prev=row.steps.at(-1);
      row.steps.push(s);
      if(s.screen==='controls' && !s.focus)row.errors.push('Controls lost focus');
      if(s.screen==='home'){
        if(!s.focus)row.errors.push('Home lost focus');
        break;
      }
      if(s.screen==='dispatch-load')continue;
      if(prev?.screen==='match'&&s.screen!=='match')break;
      if(s.screen==='pause' && i>0)break;
      if(prev?.screen===s.screen&&prev?.focus===s.focus&&prev?.heading===s.heading){row.errors.push('No transition');break;}
      if(!s.screen){row.errors.push('No screen');break;}
      // In a live controller test, B must register as a button. Start exits.
      if(controller && s.screen==='bindings' && await p.locator('.check-pad').count()){
        await p.evaluate(()=>pulse(1));
        assert(await p.locator('.check-pad').isVisible());
        await p.evaluate(()=>pulse(9));
      }else if(controller)await p.evaluate(n=>pulse(n),s.screen==='match'?9:1);
      else await p.keyboard.press('Escape');
    }
    if(row.steps.length>=8)row.errors.push('Long return');
  }catch(e){row.errors.push(e.message.split('\n')[0]);}
  finally{await p.close();}
  return row;
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
 try{
   const paths=[...links.keys()].filter(s=>s.startsWith('#')&&s!=='#online');
   assert(paths.length>=225);
   const queue=paths.flatMap(to=>[false,true].map(controller=>({to,controller}))),out=[];
   async function visit(){
     while(queue.length){
       const {to,controller}=queue.shift();
       const r=await probe(browser,to,controller);out.push(r);
       if(r.errors.length)console.log('Problem',JSON.stringify(r));
       if(!(out.length%50))console.log('checked',out.length);
     }
   }
   await Promise.all([visit(),visit(),visit()]);
   fs.writeFileSync('navigation.json',JSON.stringify(out,null,2));
   const failed=out.filter(r=>r.errors.length);
   console.log('::notice title=Keyboard and pad::'+out.length+' fresh profiles. '+failed.length+' problems.');
   assert.equal(failed.length,0);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
