'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core'),drop=process.argv[2];
const root='http://127.0.0.1:8080/';
const log=row=>console.log('::notice::'+JSON.stringify(row));
const errors=[],pages=[];
async function open(browser,guest){
  const p=await browser.newPage({viewport:guest?{width:390,height:844}:{width:1160,height:760},
    isMobile:guest,hasTouch:guest});
  p.setDefaultTimeout(12500);
  pages.push(p);p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
    const res=await r.fetch();
    await r.fulfill({response:res,body:(await res.text())+
      "\nwindow.Peer=class extends window.Peer {constructor(id,options){super(id,{...options,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}});"+
      "window.dials=[];window.opens=0;this.on('open',()=>opens++);}connect(id,opt){dials.push(opt.label.endsWith('-resume')?'resume':'join');return super.connect(id,opt);}};"});
  });
  await p.goto(root+(guest?'#online/duel':'#online/best-of-three'));
  await p.locator('#online-create').waitFor();
  await p.evaluate(()=>{
    const proto=DogOnline.OnlineSession.prototype,attach=proto.attach;
    proto.attach=function(...args){window.room=this;return attach.apply(this,args);};
  });
  return p;
}
const both=fn=>Promise.all(pages.map(p=>p.evaluate(fn)));
async function report(stage){
  log({drop,stage,states:await both(()=>({
    phase:window.room?.phase,confirmed:window.room?.match?.confirmed,
    connected:!!window.room?.link?.open,restoring:!!window.room?.recovery,
    opens:window.opens,dials:window.dials,peer:!!window.room?.peer?.open,
    dialog:document.querySelector('#dialog-title').textContent.slice(0,64)
  })),errors});
}
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const a=await open(browser,false),b=await open(browser,true);
    await a.selectOption('#online-stage','laundry');
    await a.locator('#online-create').click();
    await a.locator('#online-invite').waitFor();
    const code=await a.locator('#online-room-code').textContent();
    await b.locator('#online-code').fill(code);await b.locator('#online-join').tap();
    await Promise.all(pages.map(p=>p.locator('#room-ready').waitFor()));
    await b.locator('#room-ready').tap();
    await a.waitForFunction(()=>room.guestReady);
    if(drop==='lobby'){
      await both(()=>room.peer.disconnect());
      await a.waitForTimeout(1200);await report('ready check');
      assert.deepEqual(await both(()=>[!!room.link?.open,room.phase]),[[true,'review'],[true,'ready']]);
    }
    await a.locator('#room-ready').click();
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.room?.match?.confirmed>30)));
    const target=Math.max(...await both(()=>room.match.confirmed))+540;
    for(const p of pages)await p.evaluate(frame=>{
      const {series,match,code,round,link}=room;
      window.beforeDrop={series,match,code,round,link};
      const record=match.onConfirmedInput;
      match.onConfirmedInput=(w,a,b)=>{
        record?.(w,a,b);
        if(match.confirmed===frame)window.checkpoint=[w.matchFrames,w.clockFrames,w.dogs.map(f=>[f.x,f.y,f.stocks,f.damage]),room.series.score];
      };
    },target);
    if(drop!=='lobby'){
      const affected=drop==='both'?pages:drop==='host'?[a]:[b];
      await Promise.all(affected.map(p=>p.evaluate(()=>room.peer.disconnect())));
      await b.waitForTimeout(300);
    }
    await b.evaluate(()=>room.link.close());
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!!window.checkpoint||!room.match,null,{timeout:26000})));
    await report('after drop');
    const frames=await both(()=>window.checkpoint);
    assert(frames[0]&&frames[1]);assert.deepEqual(...frames);
    const checks=await both(()=>room.phase==='playing' && room.match===beforeDrop.match && room.series===beforeDrop.series &&
      room.round===beforeDrop.round && room.code===beforeDrop.code && room.link!==beforeDrop.link && room.link.open &&
      !room.recovery && !room.pending.size);
    assert.deepEqual(checks,[true,true]);
    assert.equal(await b.evaluate(()=>dials.filter(v=>v==='join').length),1);
    // The original join timeout must not fire after a successful return.
    await b.waitForTimeout(7300);
    await report('past join timeout');
    for(const result of await both(()=>room.phase==='playing' && room.match?.confirmed>checkpoint[0]+90 && !!room.link?.open))assert(result);
    assert.deepEqual(errors,[]);
  }catch(e){await report('failure');throw e;}finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
