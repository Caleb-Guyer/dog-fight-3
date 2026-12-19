'use strict';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {chromium}=require('playwright-core');
const site=process.env.DF3_PREVIEW?'http://127.0.0.1:8080/pack.html':'https://caleb-guyer.github.io/dog-fight-3/pack.html';
const seat=Number(process.env.STATION),size=Number(process.env.SIZE),start=Number(process.env.START);
const breakLink=!!process.env.DF3_BREAK_LINK;
const scope=createHash('sha256').update('hosted-'+process.env.GITHUB_RUN_ID+'-'+process.env.GITHUB_RUN_ATTEMPT).digest('hex');
assert([2,4].includes(size)&&seat>=0&&seat<size&&Number.isSafeInteger(start)&&Math.abs(start-Date.now())<120000);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function monitor(forced){
  const Web=window.WebSocket;
  window.paths=[];
  window.WebSocket=class extends Web{
    constructor(...args){
      super(...args);
      if(!String(args[0]).startsWith('wss://router.metapage.io/df3-'))return;
      window.latestWire=this;const stats=this.usage={tx:0,rx:0,bytes:0};paths.push(stats);
      this.addEventListener('message',e=>{if(e.data instanceof ArrayBuffer)stats.rx++;});
      this.addEventListener('close',e=>stats.closed=e.code);
    }
    send(b){
      if(this.usage && b instanceof Uint8Array){this.usage.tx++;this.usage.bytes+=b.length;}
      return super.send(b);
    }
  };
  const Native=window.RTCPeerConnection;
  window.links=[];window.iceErrors=new Set();window.candidates=new Set();
  window.RTCPeerConnection=class extends Native{
    constructor(...args){
      super(...(forced?[{...args[0],iceTransportPolicy:'relay',iceServers:[]}]:args));links.push(this);
      this.addEventListener('icecandidate',e=>{if(e.candidate)candidates.add([e.candidate.type,e.candidate.protocol].join('/'));});
      this.addEventListener('icecandidateerror',e=>iceErrors.add(e.url?.split(':')[0]+'/'+e.errorCode));
    }
  };
  // Record no addresses, credentials, room identifiers, or player tags.
  window.summary=async()=>Promise.all(links.map(async c=>{
    const rows=await c.getStats();
    const transport=[...rows.values()].find(x=>x.type==='transport'&&x.selectedCandidatePairId);
    const pair=rows.get(transport?.selectedCandidatePairId);
    return [c.iceConnectionState,rows.get(pair?.localCandidateId)?.candidateType,rows.get(pair?.remoteCandidateId)?.candidateType,Math.round(pair?.currentRoundTripTime*1000)];
  }));
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const p=await browser.newPage({viewport:{width:1120,height:680},reducedMotion:'reduce'});
  let step='load',errors=0;
  try{
    p.setDefaultTimeout(18000);p.on('pageerror',()=>errors++);
    if(breakLink)await p.addInitScript(()=>{sessionStorage.df3Meter='1';});
    await p.addInitScript(monitor,!!process.env.DF3_FORCE_BRIDGE);
    // Keep hosted tests away from people's rooms. Only change the peer ID namespace.
    await p.route('**/pack-room.js*',async route=>{
      const response=await route.fetch(),source=await response.text();
      assert(source.includes('dogfight3-pack-1-'));
      await route.fulfill({response,body:source.replace('dogfight3-pack-1-','df3-test-'+scope.slice(0,18)+'-')});
    });
    await p.goto(site);await p.locator('#select:not([inert]) #create').waitFor();
    const code=await p.evaluate(seed=>{
      const open=DogPack.PackRoom.prototype.open,tick=DogPack.PackRollback.prototype.tick;
      const code='G'+Array.from(seed,c=>DogOnline.roomAlphabet[parseInt(c,16)]).join('');
      DogPack.PackRoom.prototype.open=function(mode,id,...args){
        window.testRoom=this;return open.call(this,mode,mode==='create'?code:id,...args);
      };
      window.rounds=0;
      DogPack.PackRollback.prototype.tick=function(input){
        if(this!==window.activeMatch){window.activeMatch=this;rounds++;}
        const t=this.head-this.openingFrames,f=this.world.dogs[this.mine];
        // Use only legal inputs. After a brief exchange, guests run off the closest edge.
        if(t>=0){
          const center=this.world.layout.length/2,delta=center-f.x,run=this.mine>0 && t>300;
          input={...DogFight.idleInput,x:run?(f.x<center?-1:1):Math.abs(delta)>32?Math.sign(delta):0,
            jump:!run&&t%103<10,attack:!run&&t%25<2};
        }
        return tick.call(this,input);
      };
      return code;
    },scope.slice(-5));
    console.log('Seat',seat,'build',await p.locator('html').getAttribute('data-build'));
    await p.locator('[data-dog='+['pip','brisket','fern','clover'][seat]+']').click();
    await sleep(Math.max(0,start+(seat?seat*2700:-12000)-Date.now()));
    console.log('Test start offset',Date.now()-start);
    const joined=Date.now();
    step=seat?'join':'create';
    if(seat){await p.locator('#code').fill(code);await p.locator('#join').click();}
    else await p.locator('#create').click();
    await p.waitForFunction(()=>{
      const status=document.querySelector('#status').textContent;
      return document.querySelector('#address').getClientRects().length>0 ||
        /could not|can't reach|blocked|closed|failed|didn’t|couldn’t/i.test(status);
    },null,{timeout:26000});
    if(!await p.locator('#address').isVisible()){
      console.log('No seat',await p.locator('#status').evaluate(e=>e.textContent.replace(/[A-Z2-9]{6}/g,'(code)')));
      throw Error('No seat');
    }
    await p.waitForFunction(()=>document.querySelectorAll('#seats li').length>=1);
    console.log('Lobby ms',Date.now()-joined);
    // Start the 40-second wait at the last guest's scheduled arrival, even
    // for the host that opens early. Give every join its full retry window.
    const lastArrival=start+(size-1)*2700;
    step='seat count';await p.waitForFunction(n=>document.querySelectorAll('#seats li').length===n,size,
      {timeout:40000+Math.max(0,lastArrival-Date.now())});
    assert(await p.locator('#arena').isHidden());
    console.log('ICE',JSON.stringify(await p.evaluate(()=>summary())));
    if(!seat){
      step='stage vote';
      await p.locator('#stage').click();
      if(size===2)await p.locator('[data-filter=large]').click();
      await p.locator('[data-vote=viaduct]').click();
      step='set stocks';
      if(!breakLink)await p.locator('#room-stocks').selectOption('1');
    }
    step='stock sync';await p.waitForFunction(n=>document.querySelector('#room-stocks').value===n,breakLink?'3':'1');
    step='ready';await p.locator('#ready').click();
    for(let round=1;round<=2;round++){
      step='match '+round;await p.waitForFunction(n=>window.rounds===n,round,{timeout:32000});
      if(breakLink && round===1){
        await p.waitForFunction(()=>activeMatch.confirmed>180);
        const initial=await p.evaluate(()=>[testRoom.id,testRoom.seats.length,activeMatch.known.dogs.map(f=>f.stocks)]);
        assert.equal(initial[1],size);assert(initial[2].every(n=>n===3));
        if(seat===size-1){
          step='abrupt guest disconnect';
          await p.evaluate(()=>{
            window.beforeLoss={at:performance.now(),id:testRoom.id,match:activeMatch,confirmed:activeMatch.confirmed};
            if(!testRoom.link.relayed)throw Error('Expected relayed guest');
            latestWire.close();
          });
          await p.waitForFunction(()=>testRoom.rejoining,null,{timeout:2400});
          await p.waitForFunction(()=>!testRoom.holding && testRoom.link?.relayed &&
            activeMatch.confirmed>beforeLoss.confirmed+5,null,{timeout:24000});
          const recovery=await p.evaluate(()=>({same:beforeLoss.match===activeMatch && beforeLoss.id===testRoom.id,
            pauseMs:Math.round(performance.now()-beforeLoss.at),wires:paths.length}));
          console.log('Recovery',JSON.stringify(recovery));assert(recovery.same);
        }
        step='finish after lost link';
      }
      await p.locator('#result[open] #rematch:enabled').waitFor({timeout:breakLink?105000:46000});
      const score=await p.evaluate(()=>{
        const w=activeMatch.known;
        return [w.end,w.matchFrames,w.dogs.map(f=>f.stocks),DogPack.confirmedStamp(w,true)];
      });
      console.log('Result',round,JSON.stringify(score));
      assert.equal(score[0],0);
      if(round===1)await p.locator('#rematch').click();
    }
    if(process.env.DF3_FORCE_BRIDGE)assert(await p.evaluate(()=>paths.some(x=>x.rx>8)));
    if(breakLink){
      const readings=await p.evaluate(()=>{
        const value=sessionStorage.getItem('df3Times.'+document.documentElement.dataset.build);
        if(!value || value.includes(testRoom.code) || value.includes(testRoom.ticket))return null;
        return JSON.parse(value).rounds;
      });
      console.log('Readings',JSON.stringify(readings));
      assert.equal(readings?.length,2);
      for(const [i,row] of readings.entries())assert.deepEqual(row.slice(0,5),[1,size,seat===0?1:0,i,1]);
      if(seat===size-1)assert(readings[0][5]===1 && readings[0][6]>0 && readings[0][7]===0);
      assert.deepEqual(readings[1].slice(5),[0,0,0]);
    }
    assert.equal(errors,0);
    await sleep(2000);
  }catch(e){
    console.log('Progress',JSON.stringify(await p.evaluate(()=>({phase:window.testRoom?.phase,count:window.testRoom?.seats.length,held:window.testRoom?.holding,confirmed:window.activeMatch?.confirmed,rounds:window.rounds})).catch(()=>null)));
    console.log('Stopped at',step,e.name,'page errors',errors);
    console.log('ICE',JSON.stringify(await p.evaluate(async()=>[await summary(),Array.from(iceErrors),Array.from(candidates)]).catch(()=>[])));
    process.exitCode=1;
  }finally{console.log('Bridge',JSON.stringify(await p.evaluate(()=>paths).catch(()=>[])));await browser.close();}
})();
