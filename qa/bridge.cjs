'use strict';
// No network. Give each simulated browser its own WebCrypto and router client.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{resolve}=require('node:path'),vm=require('node:vm');
const {EventEmitter}=require('node:events');
const source=readFileSync(resolve(__dirname,'../docs/online.js'),'utf8');
const turn=()=>new Promise(done=>setImmediate(done));
async function until(predicate){
  const end=Date.now()+2500;
  while(!predicate()){if(Date.now()>end)assert.fail('Network event not delivered');await turn();}
}
function lab(){
  const sockets=[],rooms=new Map(),packets=[];
  class WebSocket{
    constructor(url){
      assert.match(url,/^wss:\/\/router\.metapage\.io\/df3-[a-f0-9-]{36}$/);
      sockets.push(this);this.readyState=1;this.bufferedAmount=0;
      if(!rooms.has(url))rooms.set(url,new Set());
      this.members=rooms.get(url);this.members.add(this);
      queueMicrotask(()=>this.onopen());
    }
    receive(data){
      queueMicrotask(()=>{if(this.readyState===1)this.onmessage({data:typeof data==='string'?data:Uint8Array.from(data).buffer});});
    }
    send(b){
      for(const peer of this.members)if(peer!==this){
        const packet=typeof b==='string'?b:Array.from(b);
        if(typeof packet!=='string')packets.push({peer,packet});
        peer.receive(packet);
      }
    }
    close(){this.readyState=3;this.members.delete(this);}
  }
  function client(){
    const pending=new Set();
    const env={DogFight:{},crypto:require('node:crypto').webcrypto,WebSocket,TextEncoder,TextDecoder,ArrayBuffer,setInterval,clearInterval,
      structuredClone,performance,clearTimeout(token){pending.delete(token);clearTimeout(token);},
      setTimeout(fn,ms){if(ms<300||ms>2000)return setTimeout(fn,ms);pending.add(fn);return fn;}};
    env.window=env;
    vm.runInNewContext(source,env);
    return Object.assign(new EventEmitter(),{options:{host:'0.peerjs.com'},api:env.DogOnline,
      begin(){for(const fn of pending)fn();pending.clear();}});
  }
  const host=client();
  function pair(answered=true){
    const guest=client();
    const raw=()=>Object.assign(new EventEmitter(),{peerConnection:{remoteDescription:answered?{type:'answer'}:null},
      close(){this.emit('close');}});
    const a=raw(),b=raw();
    a.send=m=>b.emit('data',m);b.send=m=>a.emit('data',m);
    guest.connect=(id,opts)=>{a.metadata=structuredClone(opts.metadata);return b;};
    const g=guest.api.dialRoom(guest,'host',{}),h=host.api.acceptRoom(host,a);
    const received=[],reply=[];
    h.on('data',m=>received.push(structuredClone(m)));g.on('data',m=>reply.push(structuredClone(m)));
    return {h,g,a,b,guest,received,reply,begin(){guest.begin();host.begin();}};
  }
  return {pair,host,sockets,packets};
}

test('fast direct ICE and an unanswered offer never open a WebSocket',()=>{
  const {pair,sockets}=lab(),fast=pair();
  fast.a.emit('open');fast.b.emit('open');fast.begin();const missing=pair(false);missing.guest.begin();
  assert(fast.g.open && fast.h.open && !fast.h.relayed);
  assert.equal(sockets.length,0);assert(!missing.g.open);fast.g.close();fast.h.close();missing.h.close();missing.g.close();
});
test('a late direct route wins before relay confirmation and stays selected',async()=>{
  const {pair,sockets}=lab(),p=pair();
  p.begin();p.b.emit('open');p.a.emit('open');
  await turn();
  assert.equal(sockets.length,2);assert(sockets.every(s=>s.readyState===3));
  p.h.send(['direct']);assert.deepEqual(p.reply,[['direct']]);p.h.close();p.g.close();
});
test('three fallback seats use separate channels and preserve frames when a guest leaves',async()=>{
  const {pair,host,sockets,packets}=lab(),links=[pair(),pair(),pair()];
  for(const p of links)p.begin();
  await until(()=>links.every(p=>p.g.open && p.h.open));
  assert.equal(sockets.length,6);
  const v=[-127,127,-23,0,1,0,0,2047,1023],round=0xffffffff;
  const frames=[['frame',round,3,129,v],['input',round,188,v],['frame',round,17,v]];
  links[0].g.close();
  const p=links[1];p.a.emit('open');p.b.emit('open');
  for(const m of frames)p.h.send(m);
  p.g.send(['hello','Nicknamed player']);
  await until(()=>p.reply.length===3 && p.received.length && !links[0].h.open);
  assert(p.g.relayed && p.h.relayed);assert.deepEqual(p.reply,frames);
  assert.deepEqual(p.received,[['hello','Nicknamed player']]);
  assert(!packets.some(x=>Buffer.from(x.packet).includes('Nicknamed player')));
  assert.equal(links[2].received.length,0);assert(links[2].h.open);
  host.emit('close');await until(()=>sockets.every(s=>s.readyState===3));
});
test('duplicate encrypted packets fail closed without replaying an input',async()=>{
  const {pair,packets}=lab(),p=pair();p.begin();await until(()=>p.h.open);
  p.g.send(['ready']);await until(()=>p.received.length);
  const {packet,peer}=packets.at(-1);peer.receive(packet);
  await until(()=>!p.h.open);assert.equal(p.received.length,1);
});
test('a router outage leaves the direct connection available',async()=>{
  const {pair,sockets}=lab(),p=pair();
  p.begin();sockets.forEach(ws=>ws.onerror());
  p.b.emit('open');
  assert(p.g.open && p.h.open && !p.g.relayed);
  p.h.close();p.g.close();
});
test('final departure precedes the close signal, even when still batched',async()=>{
  const {pair,sockets}=lab(),p=pair();p.begin();await until(()=>p.h.open);
  p.g.send(['depart',121]);p.g.close();
  await until(()=>sockets.every(s=>s.readyState===3));
  assert.deepEqual(p.received,[['depart',121]]);
});
