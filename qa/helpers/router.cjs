'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{resolve}=require('node:path'),vm=require('node:vm');
const {EventEmitter}=require('node:events');
const source=readFileSync(resolve(__dirname,'../../docs/online.js'),'utf8');
const turn=()=>new Promise(done=>setImmediate(done));
async function until(predicate){
  const end=Date.now()+2500;
  while(!predicate()){if(Date.now()>end)assert.fail('Network event not delivered');await turn();}
}
function lab(Transport){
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
    const env={DogFight:{},crypto:require('node:crypto').webcrypto,WebSocket:Transport||WebSocket,TextEncoder,TextDecoder,ArrayBuffer,setInterval,clearInterval,
      structuredClone,performance,clearTimeout(token){pending.delete(token);clearTimeout(token);},
      setTimeout(fn,ms){if(ms<300||ms>2000)return setTimeout(fn,ms);pending.add(fn);return fn;}};
    env.window=env;
    vm.runInNewContext(source,env);
    return Object.assign(new EventEmitter(),{options:{host:'0.peerjs.com'},api:env.DogOnline,
      begin(){for(const fn of pending)fn();pending.clear();}});
  }
  const host=client();
  function pair(answered=true,guest=client()){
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

module.exports={lab,turn,until};
