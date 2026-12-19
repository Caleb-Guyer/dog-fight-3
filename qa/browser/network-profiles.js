'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const root='http://127.0.0.1:8080/pack.html';
function profile({i,rtt}){
  const {PackRoom,PackRollback,PackBattle}=DogPack;
  const p=PackRoom.prototype,send=p.send,check=p.reportState;
  const stats=window.stats={corrected:0,stalls:0,stallMs:0,delayed:0,frames:{},pressMs:null};
  const queue=new WeakMap();
  let n=19*i,first,blocked=0,waiting=0,press=0;
  const now=()=>performance.now();
  // A single ordered queue for each RTCDataChannel, above the actual WebRTC link.
  p.send=function(link,msg){
    if(!link?.open)return send.call(this,link,msg);
    const q=queue.get(link)||[];queue.set(link,q);
    let lag=rtt/2;
    if(msg[0]==='frame'){
      n++;
      lag*=.75+((n*17)%41)/80;
      if(n%67===0){lag+=rtt+32;stats.delayed++;}
    }
    const at=now()+lag;
    q.push({msg,at});
    if(q.length!==1)return;
    const flush=()=>{
      while(q.length && q[0].at<=now()+.5)send.call(this,link,q.shift().msg);
      if(q.length)setTimeout(flush,Math.max(1,q[0].at-now()));
    };
    setTimeout(flush,lag);
  };
  p.reportState=function(frame,stamp){
    stats.frames[frame]=stamp;
    if(frame===240)stats.elapsed=Math.round(now()-first);
    return check.call(this,frame,stamp);
  };
  addEventListener('keydown',e=>{if(!press&&e.code==='KeyJ')press=now();},true);
  const tick=PackRollback.prototype.tick,copy=PackBattle.prototype.copyFightFrom;
  PackBattle.prototype.copyFightFrom=function(...args){stats.corrected++;return copy.apply(this,args);};
  PackRollback.prototype.tick=function(input){
    first??=now();
    const played=tick.call(this,input);
    if(played && input.attack && press && stats.pressMs===null)stats.pressMs=Math.round(now()-press);
    stats.confirmed=this.confirmed;stats.slowRoom=this.slowRoom;stats.depth=Math.max(stats.depth||0,this.head-this.confirmed);
    if(i===0 && this.head>108 && blocked<2 && this.head>108+blocked*72){
      blocked++;const stop=now()+45;
      while(now()<stop){} // a slow host misses part of one animation loop
    }
    window.netSample=this;return played;
  };
  let prior;
  function observe(){
    const frozen=window.netSample?.waiting && netSample.confirmed===prior;
    prior=window.netSample?.confirmed;
    if(frozen){
      if(!waiting){stats.stalls++;waiting=now();}
    }else if(waiting){stats.stallMs+=Math.round(now()-waiting);waiting=0;}
    requestAnimationFrame(observe);
  }
  observe();
}
async function run(browser,seats,rtt){
  const errors=[],pages=[];
  try{
    for(let i=0;i<seats;i++){
      const p=await browser.newPage({viewport:{width:960,height:640}});
      pages.push(p);p.setDefaultTimeout(15000);
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
      await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
        const res=await r.fetch();
        await r.fulfill({response:res,body:await res.text()+
          "\nwindow.Peer=class extends Peer {constructor(id,o){super(id,{...o,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}})}};"});
      });
      await p.goto(root);await p.locator('[data-dog=fern]').waitFor({state:'attached'});
      await p.evaluate(profile,{i,rtt});
      if(!i)await p.locator('#create').click();
      else{
        await p.locator('#code').fill(await pages[0].locator('#address').innerText());
        await p.locator('#join').click();
      }
      await p.locator('#address').waitFor();
    }
    await Promise.all(pages.map(p=>p.waitForFunction(n=>document.querySelectorAll('#seats li').length===n,seats)));
    if(rtt>=150||seats===4&&rtt>=80)await Promise.all(pages.map(p=>p.locator('#room-lag').waitFor()));
    const warning=await pages[0].locator('#room-lag').isVisible();
    for(const p of pages)await p.locator('#ready').click();
    const results=await Promise.all(pages.map(async p=>{
      await p.waitForFunction(()=>stats.confirmed>86,null,{timeout:30000});
      await p.keyboard.down('j');
      await p.waitForFunction(()=>stats.pressMs!==null);
      await p.keyboard.up('j');
      await p.waitForFunction(()=>stats.elapsed>0,null,{timeout:30000});
      return p.evaluate(()=>stats);
    }));
    console.log('::notice::'+JSON.stringify({seats,rtt,warning,results}));
    for(const result of results){
      for(const frame of [120,240]){
        assert.notEqual(result.frames[frame],undefined);
        assert.equal(result.frames[frame],results[0].frames[frame]);
      }
      assert(result.delayed>0);
      assert(result.depth<=(seats>2 && result.slowRoom ? 12:8));
      if(seats>2 && rtt>=80)assert(result.slowRoom);
    }
    const last=pages.at(-1);
    if(seats===4 && rtt===30){
      // Hold one guest at its prediction limit without cutting the channel.
      // Its cue must appear, then clear as soon as confirmation resumes.
      await last.evaluate(()=>{window.savedConfirm=netSample.confirm;netSample.confirm=()=>{};});
      await last.getByText('Waiting for room inputs…',{exact:true}).waitFor();
      await last.evaluate(()=>{netSample.confirm=window.savedConfirm;});
      await last.locator('#ledge-cue').waitFor({state:'hidden'});
      await Promise.all(pages.map(p=>p.waitForFunction(()=>stats.frames[360]!==undefined)));
      const marks=await Promise.all(pages.map(p=>p.evaluate(()=>stats.frames[360])));
      assert.equal(new Set(marks).size,1);
    }
    await last.locator('#fight-menu').click();await last.locator('#exit').click();
    await last.locator('#create').waitFor();
    await Promise.all(pages.slice(0,-1).map(p=>p.waitForFunction(n=>document.querySelectorAll('#seats li').length===n && !document.querySelector('#room').hidden,seats-1)));
    console.log('departure delivered',seats,rtt);
    assert.deepEqual(errors,[]);
  }catch(e){
    for(const p of pages)console.log(await p.evaluate(()=>[stats,document.querySelector('#status').innerText,document.querySelector('#ledge-cue').innerText,document.querySelector('#seats').childElementCount]));
    throw e;
  }finally{await Promise.all(pages.map(p=>p.context().close()));}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),
    args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  try{for(const seats of [2,4])for(const ms of [30,80,150,250])await run(browser,seats,ms);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
