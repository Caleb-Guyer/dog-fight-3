'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const phone=process.argv[2]==='phone',duration=(phone?30:60)*60000;
const {execFileSync}=require('node:child_process');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const errors=[],page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},hasTouch:phone,isMobile:phone});
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    page.on('pageerror',error=>{errors.push(error.message);console.error(error);});
    page.setDefaultTimeout(15000);
    await page.goto('http://127.0.0.1:8080/pack.html?local');
    await page.locator('#couch-start').waitFor();
    await page.evaluate(()=>{
      // Seat one uses the same CPU as the other seats in lieu of a human.
      // Every frame, knockout, winner, record and stage change remains live.
      const proto=DogPack.PackBattle.prototype,sim=proto.frame;
      let intervals=[],last=0,frames=0;
      proto.frame=function(inputs){
        if(this.end==null && this.seats.length===4 && !document.querySelector('#stock-review').open){
          inputs=[this.cpuSeat(0),...inputs.slice(1)];frames++;
        }
        return sim.call(this,inputs);
      };
      requestAnimationFrame(function sample(now){
        if(last)intervals.push(now-last);
        last=now;requestAnimationFrame(sample);
      });
      window.report=()=>{
        intervals.sort((a,b)=>a-b);
        const pct=q=>Math.round(10*intervals[Math.floor(q*intervals.length)])/10;
        const info={frames,raf:intervals.length,p95:pct(.95),p99:pct(.99),over50:intervals.filter(n=>n>50).length};
        intervals=[];frames=0;return info;
      };
    });
    const press=selector=>phone?page.locator(selector).tap():page.locator(selector).click();
    for(let i=1;i<4;i++){
      await press('#couch-slots [data-slot="'+i+'"]');
      await page.locator('#couch-source').selectOption('cpu');
      await press('[data-dog='+['pip','fern','otis','clover'][i]+']');
    }
    await page.locator('#couch-stocks').selectOption('1');
    await press('#couch-start');await press('[data-vote=signal]');
    const stages=await page.evaluate(()=>DogPack.stageIdsForPlayers(4));
    const start=Date.now(),history=[];
    let sample=start,rounds=0,reviews=0,full=0,iterations=0,lastWin=start;
    do{
      const result=page.locator('#result');
      if(await result.isVisible()){
        rounds++;lastWin=Date.now();
        if(rounds%3===1 && await page.locator('#review-result').isVisible()){
          await press('#review-result');await page.locator('#review-close').waitFor();
          await page.waitForTimeout(800);
          if(await page.locator('#review-close').isVisible())await press('#review-close');
          reviews++;
        }
        if(rounds%2===1)await press('#rematch');
        else{
          await press('#next-stage');
          await press('[data-vote='+stages[(rounds/2)%stages.length]+']');
        }
      }else if(await page.locator('#break').isVisible()){
        await press('#resume');
      }else if(iterations%260===4 && await page.locator('#fight-menu').isVisible()){
        await press('#fight-menu');
        if(await page.locator('#fight-full').isVisible()){await press('#fight-full');full++;}
        await press('#resume');
      }
      iterations++;
      if(Date.now()-sample>60000){
        const report=await page.evaluate(()=>window.report());
        const memory=await cdp.send('Memory.getDOMCounters');
        const metrics=(await cdp.send('Performance.getMetrics')).metrics;
        const heapMB=Math.round(metrics.find(x=>x.name==='JSHeapUsedSize').value/1048576);
        const row={seconds:Math.round((Date.now()-start)/1000),rounds,reviews,full,...report,...memory,heapMB};
        history.push(row);console.log('::notice::'+JSON.stringify(row));sample=Date.now();
        assert(report.frames>0,'stopped simulating');assert.deepEqual(errors,[]);
        assert(Date.now()-lastWin<540000,'unresolved one-stock match');
      }
      await page.waitForTimeout(750);
    }while(Date.now()-start<duration);
    assert(rounds>=5 && reviews>=1);
    assert.deepEqual(errors,[]);
    const quarter=Math.floor(history.length/4);
    const mean=(s,key)=>Math.round(s.reduce((n,r)=>n+r[key],0)/s.length);
    for(const k of ['heapMB','jsEventListeners','nodes','p95','p99','frames']){
      console.log('::notice::'+k+' early '+mean(history.slice(0,quarter),k)+' late '+mean(history.slice(-quarter),k));
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});