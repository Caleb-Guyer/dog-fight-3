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
  if(drop==='bridge'||drop==='direct'){
    const scope=require('node:crypto').createHash('sha256').update('df3-'+process.env.GITHUB_RUN_ID+drop).digest('hex').slice(0,20);
    await p.route('**/online.js*',async r=>{
      const res=await r.fetch(),body=await res.text();
      assert(body.includes('dogfight3-cg-versus-v71-'));
      await r.fulfill({response:res,body:body.replace('dogfight3-cg-versus-v71-','df3-test-'+scope+'-')});
    });
    await p.addInitScript(forced=>{
      sessionStorage.df3Meter='1';
      const Native=window.RTCPeerConnection,W=window.WebSocket;
      window.relays=0;
      window.WebSocket=class extends W{
        constructor(...args){super(...args);if(String(args[0]).startsWith('wss://router.metapage.io/df3-'))relays++;}
      };
      window.RTCPeerConnection=class extends Native{
        constructor(options){super({...options,iceServers:[],iceTransportPolicy:forced?'relay':'all'});}
      };
    },drop==='bridge');
  }else{
    await p.route('**/vendor/peerjs-1.5.5.min.js',async r=>{
      const res=await r.fetch();
      await r.fulfill({response:res,body:(await res.text())+
        "\nwindow.Peer=class extends window.Peer {constructor(id,options){super(id,{...options,host:'127.0.0.1',port:9001,path:'/df3',secure:false,config:{iceServers:[]}});"+
        "window.dials=[];window.opens=0;this.on('open',()=>opens++);}connect(id,opt){dials.push(opt.label.endsWith('-resume')?'resume':'join');return super.connect(id,opt);}};"});
    });
  }
  await p.goto(root+'#online/duel');
  await p.locator('#online-create').waitFor();
  await p.evaluate(()=>{
    const proto=DogOnline.OnlineSession.prototype,attach=proto.attach;
    const start=proto.start;
    proto.start=function(...args){window.session=this;return start.apply(this,args);};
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

async function pair(browser){
  const a=await open(browser,false),b=await open(browser,true);
  const start=Date.now();
  await a.locator('#online-quick').click();
  await a.waitForFunction(()=>window.session?.peer?.open&&session.side===0);
  await b.locator('#online-quick').tap();
  await Promise.all([a,b].map(p=>p.locator('#room-ready').waitFor()));
  log({pair:pages.length/2,readyMs:Date.now()-start,slot:await a.evaluate(()=>room.quickSlot??0)});
  await b.locator('#room-ready').tap();await a.waitForFunction(()=>room.guestReady);
  await a.locator('#room-ready').click();
  await Promise.all([a,b].map(p=>p.waitForFunction(()=>room.match?.confirmed>60)));
  return [a,b];
}
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  try{
    const first=await pair(browser);
    if(drop==='bridge'||drop==='direct'){
      await report('first fight');
      const path=()=>both(()=>[room.link.relayed,window.relays,room.match.confirmed]);
      const check=async()=>{
        const results=await path();log({drop,results});
        assert(results.every(([bridge,sockets])=>drop==='bridge'?bridge && sockets>0:!bridge && sockets===0));
      };
      await check();
      await first[1].evaluate(()=>room.link.close());
      await Promise.all(pages.map(p=>p.waitForFunction(()=>room.match?.confirmed>330 && room.link?.open && !room.recovery,null,{timeout:28000})));
      await check();
      const waits=await both(()=>JSON.parse(sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build)).rounds[0]);
      log({drop,waits});
      assert(waits.every(row=>row[0]===0 && row[1]===2 && !row[4] && !row[7]));
      assert(waits[1][5]===1 && waits[1][6]>0);
      assert.deepEqual(errors,[]);return;
    }
    if(drop==='second'){
      const second=await pair(browser);
      const slots=await both(()=>room.quickSlot);
      assert.deepEqual(slots,[0,0,1,1]);
      await second[1].evaluate(()=>room.link.close());
    }else await first[1].evaluate(()=>room.link.close());
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!room.match||room.match.confirmed>420)));
    await report('after dropped channel');
    assert((await both(()=>room.phase==='playing' && !room.recovery && room.match?.confirmed>420)).every(Boolean));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
