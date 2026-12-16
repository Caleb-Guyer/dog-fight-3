'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const root='http://127.0.0.1:8080/';
const paths=[
  ['','#welcome-play'],['#solo','#roster'],['#local','#pick-together'],
  ['#solo','#choose-stage','#choose-stage'],['#local','#pick-together','#pick-together'],
  ['#online/duel','#online-code'],['pack.html','#select'],['pack.html?local','#select'],
  ['#arcade','#cup-select'],['#adventure','#dispatch-route'],
  ['#tutorial','dialog[open],#pause'],['#options','dialog[open]'],['#controls','dialog[open]'],
  ['#records','dialog[open]'],['#solo/last-stock','#pause','#pause'],['help.html','h1']
];
async function check(browser,viewport,[to,ready,open]){
  const p=await browser.newPage({viewport,reducedMotion:'reduce'});
  const row={width:viewport.width,to,open,errors:[],issues:[]};
  p.setDefaultTimeout(4500);
  try{
    p.on('pageerror',e=>row.errors.push(e.message.slice(0,150)));
    await p.goto(root+to);
    await p.locator(ready).filter({visible:true}).first().waitFor();
    if(open){
      await p.locator(open).press('Enter');
      await p.locator('dialog[open]').first().waitFor();
    }
    await p.locator('#dispatch-loading').waitFor({state:'hidden'});
    await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    Object.assign(row,await p.evaluate(async()=>{
      await document.fonts.ready;
      const result=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},
        resultTypes:['violations']});
      const issues=result.violations.map(v=>({rule:v.id,nodes:v.nodes.map(n=>({el:n.target.join(' '),why:n.failureSummary}))}));
      const active=document.activeElement;
      return {issues,focus:active.id||active.tagName,view:document.querySelector('dialog[open]')?.dataset.view,
        overflow:document.documentElement.scrollWidth-innerWidth};
    }));
    for(let i=0;i<4;i++){
      await p.keyboard.press('Tab');
      const hidden=await p.evaluate(()=>{
        const el=document.activeElement,r=el.getBoundingClientRect();
        if(el===document.body)return;
        if(el.closest('[hidden],[inert]')||!r.width||r.bottom<=0||r.top>=innerHeight||r.left>=innerWidth||r.right<=0)return el.id||el.tagName;
      });
      if(hidden)row.errors.push('Focus offscreen '+hidden);
    }
  }catch(e){row.errors.push(e.message.slice(0,130));}
  finally{await p.close();}
  return row;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const out=[];
    for(const viewport of [{width:1366,height:768},{width:683,height:384},{width:390,height:844}]){
      for(const path of paths){
        const r=await check(browser,viewport,path);
        out.push(r);
        console.log(r.width,r.to,r.open||'',r.issues.map(v=>v.rule+' '+v.nodes.length).join(', '),r.overflow,r.focus,r.errors);
      }
    }
    fs.writeFileSync('access.json',JSON.stringify(out,null,2));
    assert.equal(out.filter(r=>r.issues.length||r.errors.length||r.overflow>1).length,0);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
