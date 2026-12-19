'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const round=n=>Math.round(n*100)/100;
const pct=(list,p)=>round([...list].sort((a,b)=>a-b)[Math.ceil(list.length*p)-1]);
async function profile(browser){
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await page.goto('http://127.0.0.1:8080/pack.html?local');await page.locator('#couch-start').waitFor();
    const events=[];
    cdp.on('Tracing.dataCollected',({value})=>events.push(...value));
    await cdp.send('Tracing.start',{categories:'v8,devtools.timeline,blink.user_timing',transferMode:'ReportEvents'});
    const result=await page.evaluate(async()=>{
      const nav=performance.getEntriesByType('navigation')[0];
      const canvas=document.createElement('canvas');canvas.width=844;canvas.height=390;
      canvas.style.cssText='position:fixed;inset:0;z-index:100';document.body.append(canvas);
      const ctx=canvas.getContext('2d');
    const seats=['fern','clover','otis','clover'].map((dog,slot)=>({slot,dog,name:'P'+(slot+1)}));
    const {PackRollback,PackBattle,scene,confirmedStamp}=DogPack;
    const net=new PackRollback(seats,'signal',33,0,()=>{},0,true,0,0,true,2,3);
    net.slowRoom=true;
    const straight=new PackBattle(seats,'signal',33,3);
    const trace=[];
    for(const w of [net.known,net.world,straight])w.openPairFights();
    for(let index=0;index<260;index++)trace.push(seats.map((s,i)=>{
      const n=index%84,side=i%2?-1:1;
      return {...DogFight.idleInput,x:n>=30&&n<60?side:0,jump:n===31+i,
        special:i%2===1&&n===2,attack:i%2===0&&(n===24||n===41||n===67),shield:n===19+i};
    }));
    let corrections=0,discs=0,stall=0;
    const restore=net.world.copyFightFrom;
    net.world.copyFightFrom=function(...a){corrections++;return restore.apply(this,a);};
    let sent=0;
    function deliver(limit){
      while(sent<limit){
        for(let i=1;i<4;i++)if(!net.receive(i,sent,DogOnline.pack(trace[sent][i],true)))throw Error('Unexpected frame rejection');
        sent++;
      }
    }
    function advance(n){
      // Hold remote inputs for four frames. Two longer bursts cause a bounded wait.
      if(n<82||n>93&&n<168||n>179)deliver(Math.max(0,net.head-3));
      const ok=net.tick(trace[net.head][0]);
      if(!ok)stall++;
      discs=Math.max(discs,net.known.projectiles.length);
      return ok;
    }
    function finish(){
      deliver(net.head);net.confirm();
      for(let i=0;i<net.head;i++)straight.frame(trace[i].map(v=>DogOnline.unpack(DogOnline.pack(v,true))));
      if(net.confirmed!==net.head||confirmedStamp(net.known,true)!==confirmedStamp(straight,true))throw Error('Input or simulation mismatch');
      return {confirmed:net.confirmed,discs,corrections,stall};
    }

      const samples=[],camera={};
      const rect=Element.prototype.getBoundingClientRect;
      let reads=0;
      Element.prototype.getBoundingClientRect=function(){reads++;return rect.call(this);};
      performance.mark('groupBegin');
      for(let n=0;n<240;n++){
        const stamp=await new Promise(requestAnimationFrame);
        const a=performance.now(),before=corrections;
        const sent=advance(n),b=performance.now();
        scene(ctx,844,390,net.displayWorld,stamp/1000,seats,[],stamp,null,1,48,0,false,34,false,null,camera,net.known);
        const c=performance.now();
        samples.push({stamp,draw:c-b,sim:b-a,total:c-a,waiting:!sent,correction:corrections>before});
      }
      performance.mark('groupEnd');Element.prototype.getBoundingClientRect=rect;
      return {samples,reads,ready:nav.domContentLoadedEventEnd,loaded:nav.loadEventEnd,...finish()};
    });
    const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
    await cdp.send('Tracing.end');await done;
    const edge=key=>events.find(e=>e.name===key);
    const a=edge('groupBegin'),b=edge('groupEnd');assert(a && b,'trace range');
    const garbage=events.filter(e=>e.pid===a.pid&&e.tid===a.tid&&e.ts>=a.ts&&e.ts<b.ts&&e.dur&&['MinorGC','MajorGC'].includes(e.name));
    const pauses=garbage.map(e=>e.dur/1000);
    const {samples,reads,ready,loaded,...counts}=result;
    const intervals=samples.slice(1).map((v,i)=>v.stamp-samples[i].stamp);
    const column=(key,filter=()=>true)=>samples.filter(filter).map(r=>r[key]);
    const pair=list=>[pct(list,.95),pct(list,.99)];
    assert.deepEqual(errors,[]);// The original four-frame baseline and both 12-frame bursts are unchanged.
    // Eight prediction frames used to stall 16 times. Twelve should miss only eight ticks.
    assert.equal(counts.confirmed,232);assert(counts.discs>=2&&counts.corrections>=30&&counts.stall===8);
    return {...counts,ready:round(ready),loaded:round(loaded),sim:pair(column('sim',v=>!v.waiting&&!v.correction)),
      correction:pair(column('sim',v=>v.correction)),draw:pair(column('draw')),total:pair(column('total')),
      interval:pair(intervals),worst:[intervals.indexOf(Math.max(...intervals))+1,round(Math.max(...intervals))],slow:intervals.filter(n=>n>34).length,reads,
      gc:[garbage.length,round(pauses.reduce((a,b)=>a+b,0)),round(Math.max(0,...pauses))]};
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const samples=[];
    for(let i=0;i<3;i++){const row=await profile(browser);samples.push(row);console.log('Frame sample',i+1,JSON.stringify(row));}
    const fields=['ready','loaded','sim','correction','draw','total','interval','worst','slow','reads','gc','stall','corrections','confirmed'];
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,[
      '### Signal Crossing · four seats · Ubuntu 24.04 · '+browser.version()+' · 844 × 390 · 4× CPU slowdown',
      'Each row is a new profile. Times are in milliseconds. Pairs give p95 / p99. GC gives collection count / total time / longest pause. GC can overlap other work. The stall count comes from two scripted packet delays. All accepted inputs are replayed for comparison.',
      '| DOM ready | Load | Sim | Correction | Draw | Frame work | Interval | Worst frame / ms | Over 34 ms | Layout reads | GC | Stalls | Corrections | Confirmed |',
      '|'+fields.map(()=> '---:').join('|')+'|',
      ...samples.map(row=>'|'+fields.map(key=>[].concat(row[key]).join(' / ')).join('|')+'|'),''].join('\n'));
    // Budget only recurrent misses. Each simulation still has to match its replay.
    const median=get=>pct(samples.map(get),.5);
    assert(median(s=>s.total[0])<=16.67,'repeated p95 work over one frame');
    assert(median(s=>s.interval[0])<=33.5,'repeated p95 interval over two frames');
    assert(median(s=>s.reads)===0,'layout reads during drawing');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
