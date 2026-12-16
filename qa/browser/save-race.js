'use strict';
const assert=require('node:assert/strict');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const root=process.argv.includes('--public')?'https://caleb-guyer.github.io/dog-fight-3/':'http://127.0.0.1:8080/';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const key='dog-fight-3.lantern-shift.v1';
  try{
    const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'});
    const p=await context.newPage(),errors=[];
    context.setDefaultTimeout(12000);
    context.on('weberror',e=>errors.push(e.error().stack));
    await p.goto(root+'pack.html?story');
    await p.evaluate(k=>localStorage.setItem(k,'3'),key);
    await p.reload();await p.locator('#take-call').waitFor();
    assert.equal(await p.locator('#act').textContent(),'First Boat Home');
    await p.evaluate(()=>{
      const frame=DogPack.PackBattle.prototype.frame;
      DogPack.PackBattle.prototype.frame=function(...args){window.storyFight=this;return frame.apply(this,args);};
    });
    await p.locator('#take-call').click();await p.locator('#roll').click();
    await p.waitForFunction(()=>window.storyFight?.matchFrames>1);
    await p.locator('#fight-menu').click();await p.locator('#break[open]').waitFor();
    const second=await context.newPage();
    await second.goto(root+'help.html#saves');
    await second.getByRole('button',{name:'Clear Lantern Shift',exact:true}).click();
    await second.locator('#apply').click();
    await second.waitForFunction(k=>localStorage.getItem(k)===null,key);
    await second.close();
    await p.locator('#resume').click();await p.locator('#break').waitFor({state:'hidden'});
    await p.evaluate(()=>{
      const dogs=storyFight.dogs.slice(2);
      for(const f of dogs)f.stocks=1;
      storyFight.knockouts(dogs);
    });
    await p.locator('#film[open]').waitFor();await p.locator('#roll').click();
    await p.locator('#record-warning').waitFor();
    assert.match(await p.locator('#record-warning').textContent(),/another tab/);
    assert.deepEqual(await p.evaluate(k=>[localStorage.getItem(k),localStorage.getItem(k+'.time')],key),[null,null]);
    await p.locator('#again').click();await p.locator('#take-call').waitFor();
    assert.equal(await p.locator('#room-title').textContent(),'Call 1 of 4');
    assert.deepEqual(errors,[]);
    console.log('Clearing a paused last call in another tab survives victory, including Continue time.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
