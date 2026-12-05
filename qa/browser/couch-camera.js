'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
if(process.env.GITHUB_ACTIONS!=='true' || process.env.RUNNER_OS!=='Linux')throw Error('Run on hosted Linux.');
const {chromium}=require('playwright-core');
const root=process.argv.includes('--public')?'https://caleb-guyer.github.io/dog-fight-3/':'http://127.0.0.1:8080/';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(root+'pack.html?local&pairs');
    await page.locator('#couch-start').waitFor();
    await page.evaluate(()=>{
      const draw=DogFightView.drawFighter;
      window.drawing=[];window.splitFrames=0;
      DogFightView.drawFighter=function(ctx,f,world,time){
        if(ctx.canvas.id==='ring'){
          window.fight=world;
          const m=ctx.getTransform();
          drawing[f.index]={z:m.a,tx:m.e,x:m.a*f.x+m.e,y:m.d*f.y+m.f};
          if(f.index===3 && drawing.every(Boolean) && drawing.length===4){
            const apart=Math.abs(drawing[0].tx-drawing[1].tx)>120 &&
              drawing[0].x>0 && drawing[0].x<640 && drawing[1].x>640 && drawing[1].x<1280;
            window.splitFrames=apart?window.splitFrames+1:0;
          }
        }
        return draw.call(this,ctx,f,world,time);
      };
    });
    await page.locator('#couch-start').click();await page.locator('[data-vote=garden]').click();
    await page.waitForFunction(()=>window.splitFrames>=12);
    assert.equal(await page.evaluate(()=>fight.dogs.length),4);
    await page.screenshot({path:'pack-paired-couch.png'});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>drawing.every(d=>Math.abs(d.tx-drawing[0].tx)<.001));
    assert.match(await page.locator('#stage-title').innerText(),/Thistle Steps/);
    // Measure both layouts in the same stock-match renderer, with identical dogs, terrain and inputs.
    await page.goto(root+'pack.html?local&pairs');await page.locator('#couch-start').waitFor();
    const result=await page.evaluate(async()=>{
      const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
      canvas.style.cssText='position:fixed;inset:0;z-index:100;width:100vw;height:100vh';document.body.append(canvas);
      const ctx=canvas.getContext('2d'),seats=['pip','brisket','fern','otis'].map((dog,i)=>({dog,slot:i,source:i<2?'keys'+i:'cpu',name:'P'+(i+1)}));
      const percentile=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length*p)];
      async function sample(paired){
        const world=new DogPack.PackBattle(seats,'garden',42);world.openPairFights();
        let previous=0;const work=[],intervals=[];
        for(let n=0;n<148;n++){
          const now=await new Promise(requestAnimationFrame);
          const start=performance.now();
          world.frame(seats.map(()=>DogFight.idleInput));
          DogPack.scene(ctx,1280,720,world,world.time,seats,[],now,null,paired?3:0,90,null,false,55,false,null,world);
          if(n>=60){work.push(performance.now()-start);intervals.push(now-previous);}
          previous=now;
        }
        return {workP95:percentile(work,.95),intervalP95:percentile(intervals,.95),samples:work.length};
      }
      return {shared:await sample(false),paired:await sample(true)};
    });
    console.log('Hosted Chrome 1280x720',JSON.stringify(result));
    assert(result.paired.workP95<16.7,'Paired scene missed the frame work budget');
    assert(result.paired.intervalP95<=Math.max(35,result.shared.intervalP95+17),'Paired frame delivery regressed');
    await page.goto(root+'#training/practice');
    await page.locator('#practice-query').fill('four player edgeguards');
    await page.locator('[data-exercise=edge-pairs]').press('Enter');
    await page.locator('#couch-start').waitFor();
    assert.equal(await page.locator('#mode').textContent(),'Four-player edgeguards');
    assert.match(await page.locator('#status').textContent(),/60%/);
    await page.clock.install({time:new Date('2031-08-01Z')});
    await page.clock.pauseAt(new Date('2031-08-01T00:00:02Z'));
    await page.evaluate(()=>{
      const open=DogPack.PackBattle.prototype.openPairFights;
      window.openings=[];
      DogPack.PackBattle.prototype.openPairFights=function(...args){
        const result=open.apply(this,args);
        if(result){
          window.edgeFight=this;
          openings.push([this.random.state,this.dogs.map(f=>[f.x,f.y,f.damage,f.face])]);
        }
        return result;
      };
    });
    await page.locator('#couch-start').press('Enter');
    await page.locator('[data-vote=wharf]').press('Enter');
    await page.clock.runFor(64);
    assert.deepEqual(await page.locator('#hud .stock-count').count(),4);
    assert.match(await page.locator('#stage-title').innerText(),/Edgeguards · Saltwind Wharf/);
    assert.deepEqual(await page.evaluate(()=>edgeFight.dogs.map(f=>f.damage)),[0,0,60,60]);
    for(let n=0;n<90 && await page.locator('#call').textContent()!=='Go!';n++)await page.clock.runFor(16);
    await page.keyboard.down('u');await page.clock.runFor(32);await page.keyboard.up('u');
    await page.clock.runFor(280);await page.keyboard.down('a');await page.clock.runFor(240);await page.keyboard.up('a');
    assert(await page.evaluate(()=>edgeFight.matchFrames>15));
    await page.locator('#fight-menu').press('Enter');
    assert.equal(await page.locator('#retry-drill').innerText(),'Restart opening');
    await page.locator('#retry-drill').press('Enter');await page.clock.runFor(32);
    const openings=await page.evaluate(()=>window.openings);
    assert.equal(openings.length,2);assert.deepEqual(openings[1],openings[0]);
    console.log('Training opened four-player edgeguards on Saltwind Wharf and restored both fights and the seed');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
