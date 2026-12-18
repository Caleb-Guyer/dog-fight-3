'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Run only on a hosted Linux runner');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
async function mix(group){
  const {Player,scores,playStep}=YardScore,rows=[];
  for(const rate of [44100,48000])for(const song of Object.values(scores)){
    if(song.id.startsWith('win-'))continue;
    const ctx=new OfflineAudioContext(1,rate*5,rate);
    const p=new Player(ctx);
    p.bus=ctx.createGain();p.bus.gain.value=1;p.bus.connect(ctx.destination);
    const notes=group?ctx.createDynamicsCompressor():ctx.destination;
    if(group){
      notes.threshold.value=-9;notes.knee.value=4;notes.ratio.value=10;notes.attack.value=.002;notes.release.value=.08;
      notes.connect(ctx.destination);
    }
    const cue=(at,type,detail={})=>FightAudio.cue((start,end,len,delay=0,...rest)=>
      FightAudio.voice(ctx,notes,10000/7500,start,end,len,at+delay,...rest),type,detail);
    // Full music during the entire exchange, even where gameplay would duck.
    let time=.02;
    for(let i=0;time<3.2;i++){
      playStep(song,i%(song.form.length*song.meter),true,(inst,n,d,v)=>p.voice(inst,n,time,d,v));
      time+=30/song.bpm*(1+(i%2?-1:1)*song.swing);
    }
    cue(.01,'menu');cue(.12,'tick');cue(.38,'go');
    const count=group?4:2;
    for(let i=0;i<count;i++){
      cue(.82,'hit',{emphatic:true});cue(.82,'sweetSpot');
      cue(1.26,'parry');cue(1.58,'break');
      cue(1.94,'hit',{emphatic:true});
      cue(2.6,'ko',{zone:'top'});
    }
    cue(1.58,'clockBeat',{seconds:1});cue(2.74,'win');
    const data=(await ctx.startRendering()).getChannelData(0);
    let peak=0,tail=0,squares=0,countOver=0;
    for(let i=0;i<data.length;i++){
      const a=Math.abs(data[i]);
      peak=Math.max(peak,a);squares+=a*a;
      if(a>=1)countOver++;
      if(i>rate*4.7)tail=Math.max(tail,a);
    }
    rows.push({song:song.id,rate,peak,rms:Math.sqrt(squares/data.length),tail,countOver});
  }
  return rows;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    for(const group of [false,true]){
      const page=await browser.newPage();
      await page.goto('http://127.0.0.1:8080/'+(group?'pack.html?local':'#sound-test'));
      await page.waitForFunction(()=>window.YardScore&&window.FightAudio);
      const rows=await page.evaluate(mix,group);
      console.log('::notice::'+JSON.stringify({group,count:rows.length,worst:rows.sort((a,b)=>b.peak-a.peak)[0],tail:Math.max(...rows.map(r=>r.tail))}));
      assert(rows.length>=20&&rows.every(row=>row.peak<1 && row.rms>.009 && row.countOver===0 && row.tail<.0001));
      await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
