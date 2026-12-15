'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),{execFileSync}=require('node:child_process');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.on('pageerror',e=>console.error(e.stack));
    await page.clock.install({time:new Date('2030-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2030-01-01T00:00:05Z'));
    await page.goto('http://127.0.0.1:8080/pack.html?local&duel=edge');
    await page.locator('[data-dog=brisket]').click();
    await page.locator('#couch-slots [data-slot="1"]').click();
    await page.locator('[data-dog=pip]').click();
    // Only observe. All actions below use the ordinary keyboard controls.
    await page.evaluate(()=>{
      const proto=DogPack.PackBattle.prototype, frame=proto.frame;
      window.sim=0;window.sequence=[];
      proto.frame=function(...args){
        if(!window.sim){
          const emit=this.emit;
          this.emit=(type,data)=>{window.sequence.push([sim,type,data?.moveId]);return emit.call(this,type,data);};
        }
        window.sim++;return frame.apply(this,args);
      };
    });
    await page.locator('#couch-start').click();
    await page.waitForFunction(()=>document.fonts.status==='loaded');
    const events=[[12,15,'ShiftRight'],[12,32,'ArrowRight'],[36,95,'ArrowLeft'],[58,61,'ArrowUp'],[58,61,'Period'],[96,112,'ArrowRight'],[128,130,'ArrowLeft'],[157,165,'Comma'],[144,164,'KeyL'],[173,215,'KeyD'],[173,215,'KeyI']];
    let current=0,processed=-1,count=0;
    fs.mkdirSync('footage',{recursive:true});
    for(let i=0;i<505&&current<318;i++){
      if(current>processed){
        for(const [start,stop,key] of events){
          if(stop<=current && stop>processed)await page.keyboard.up(key);
          if(start<=current && start>processed)await page.keyboard.down(key);
        }
        if(current>0 && current%2===0){
          const png=await page.screenshot();
          fs.writeFileSync('footage/'+String(count++).padStart(4,'0')+'.png',png);
          if([56,76,92,166,172,204,228,232,236,242,252,280].includes(current))fs.writeFileSync('moment-'+current+'.png',png);
        }
        processed=current;
      }
      await page.clock.runFor(16);
      current=await page.evaluate(()=>window.sim);
    }
    const sequence=await page.evaluate(()=>window.sequence);
    console.log('::notice::'+JSON.stringify({count,sequence}));
    assert(count>145);
    for(const [kind,id] of [['recover','pipHopper'],['parry','pipJab'],['hit','brisketHaymaker'],['ko']])
      assert(sequence.some(([,type,move])=>type===kind&&(!id||move===id)),kind);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});