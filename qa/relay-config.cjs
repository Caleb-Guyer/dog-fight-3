'use strict';
// No sockets or browser. Exercise the real duel and group room lifecycles.
const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),{readFileSync}=require('node:fs'),{resolve}=require('node:path');
const load=file=>readFileSync(resolve(__dirname,'../docs',file),'utf8');
const url='https://issuer.invalid/rooms';
const good={ttl:3600,iceServers:[{urls:'stun:stun.invalid:3478'},{urls:['turn:turn.invalid:3478','turns:turn.invalid:443?transport=tcp'],username:'expires',credential:'temporary',ignore:true}]};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(endpoint=url,metered=''){
  const calls=[],opens=[],timers=new Map();
  let now=10000,seq=0;
  class Peer{
    constructor(id,options){this.options=options;opens.push(JSON.parse(JSON.stringify(options)));}
    on(){} destroy(){}
  }
  const env={
    Peer,crypto:require('node:crypto').webcrypto,navigator:{onLine:true},URL,AbortController,
    DogFight:{fighters:{pip:{}},stageForms:{},arenas:{},validCoat:()=>true},DogPack:{},
    Date:{now:()=>now},clearInterval:()=>{},clearTimeout:id=>timers.delete(id),
    setTimeout(fn,duration){timers.set(++seq,{fn,duration});return seq;},
    fetch(uri,options){return new Promise((resolve,reject)=>calls.push({uri,options,reject,reply:(body=good,ok=true)=>resolve({ok,json:async()=>body})}));},
    RTCPeerConnection:class{close(){}}
  };
  env.window=env;
  const source=load('online.js').replace(/const meteredTurn = '[^']*';/,'const meteredTurn = '+JSON.stringify(metered)+';');
  assert(source.includes("const relayIssuer = '';"));
  vm.runInNewContext(source.replace("const relayIssuer = '';",'const relayIssuer = '+JSON.stringify(endpoint)+';'),env);
  vm.runInNewContext(load('pack-room.js'),env);
  const events={status(){},closed:assert.fail};
  const duel=new env.DogOnline.OnlineSession(events),group=new env.DogPack.PackRoom(events);
  return {env,duel,group,calls,opens,timers,advance:ms=>now+=ms};
}
test('pasting or autofilling a full invite keeps its original entrance until edited',()=>{
  const {env:{DogOnline:{readCode,codeField}}}=fixture('');
  const field={dataset:{}};
  codeField(field,'GAAAAA');
  assert.equal(readCode(field).kind,'duel');
  for(const [code,kind,link] of [['DAAAAA','group','pack.html?room=daaaaa'],['GAAAAA','duel','#room/gaaaaa']]){
    const invite='https://example.invalid/game/'+link;
    for(const paste of [true,false]){
      if(paste){
        let handled=false;
        field.onpaste({clipboardData:{getData:()=>invite},preventDefault(){handled=true;}});
        assert(handled);
      }else{field.value=invite;field.oninput();}
      assert.equal(field.value,code);assert.equal(readCode(field).kind,kind);
      field.value=code.toLowerCase();field.oninput();
      assert.notEqual(readCode(field).kind,kind);
    }
  }
  field.value='bad';field.oninput();assert.equal(readCode(field),null);
});
test('empty or unsafe issuer leaves normal signaling synchronous and makes no request',()=>{
  for(const endpoint of ['', 'http://issuer.invalid','/rooms','https://user:x@issuer.invalid','https://issuer.invalid/?token=a','https://issuer.invalid/#override']){
    const {duel,group,opens,calls}=fixture(endpoint);
    duel.start('create','pip');group.open('join','GAAAAA');
    assert.deepEqual(opens,[{secure:true},{secure:true}]);
    assert.equal(calls.length,0);
  }
});
test('only ICE fields reach both transports, a retry reuses the result, later rooms refresh',async()=>{
  const {duel,group,calls,opens,advance}=fixture();
  duel.start('join','pip','DAAAAA');
  assert.equal(calls.length,1);
  assert.equal(calls[0].uri,url);
  const {signal,...policy}=calls[0].options;
  assert.equal(signal.aborted,false);
  assert.deepEqual(policy,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error'});
  calls[0].reply();await tick();
  group.open('quick');
  assert.equal(calls.length,1);
  assert.equal(opens.length,2);
  const expected={secure:true,config:{iceServers:[{urls:['stun:stun.invalid:3478']},{urls:good.iceServers[1].urls,username:'expires',credential:'temporary'}]}};
  assert.deepEqual(opens,[expected,expected]);
  advance(60001);group.open('create');
  assert.equal(calls.length,2);
  calls[1].reply();await tick();
  assert.deepEqual(opens[2],expected);
});
test('unavailable or unusable relay never prevents normal room opening',async()=>{
  for(const invalid of [null,{}, {...good,ttl:90},{...good,ttl:999999}, {iceServers:[good.iceServers[0]],ttl:300}, ...['https://a','turn:x@y','turn:bad/path',[], 'turn:one.invalid'].map(urls=>({ttl:300,iceServers:[{urls,username:'joe',credential:urls==='turn:one.invalid'?'':'abc'}]})), 'unsupported','offline','http']){
    const {env,group,calls,opens,advance}=fixture();
    group.open('create');
    if(invalid==='unsupported')env.RTCPeerConnection=class{constructor(){throw Error('rejected ICE');}};
    if(invalid==='offline')calls[0].reject(Error('offline'));
    else calls[0].reply(typeof invalid==='string'?good:invalid,invalid!=='http');
    await tick();
    group.open('create');
    assert.deepEqual(opens,[{secure:true},{secure:true}]);assert.equal(calls.length,1);
    advance(15001);group.open('create');assert.equal(calls.length,2);group.close();
  }
});
test('timeout, Back and starting another room dispose of late promises',async()=>{
  const {timers,group,duel,calls,opens}=fixture();
  duel.start('create','pip');duel.close();
  group.open('quick');group.close();
  duel.start('quick','pip');duel.start('create','pip');
  assert.equal(timers.size,1);
  const pending=Array.from(timers.values())[0];
  assert.equal(pending.duration,1600);
  assert.deepEqual(calls.map(c=>c.options.signal.aborted),[true,true,true,false]);
  pending.fn();
  assert(calls[3].options.signal.aborted);
  for(const c of calls)c.reply();
  await tick();assert.deepEqual(opens,[{secure:true}]);
});
test('an open host and returning guest renew the peer before expiry without reopening',async()=>{
  for(const mode of ['duel','group']){
    const {duel,group,timers,calls,opens,advance}=fixture();
    const room=mode==='group'?group:duel;
    if(mode==='group')group.open('create');else duel.start('join','pip','DAAAAA');
    calls[0].reply({...good,ttl:120});await tick();
    const peer=room.peer;
    assert.equal(peer.options.config.iceServers[1].username,'expires');
    advance(90000);
    const due=Array.from(timers.values()).find(t=>t.duration===90000);
    due.fn();assert.equal(calls.length,2);
    calls[1].reply({...good,ttl:120,iceServers:[{...good.iceServers[1],username:'replacement'}]});await tick();
    assert.equal(room.peer,peer);assert.equal(opens.length,1);
    assert.equal(peer.options.config.iceServers[0].username,'replacement');
    advance(90000);
    Array.from(timers.values()).find(t=>t.duration===90000).fn();
    room.close();
    assert(calls[2].options.signal.aborted);
    calls[2].reply(good);await tick();
    assert.equal(peer.options.config.iceServers[0].username,'replacement');
    assert.equal(opens.length,1);
    assert(!Array.from(timers.values()).some(t=>t.duration===90000));
  }
});
test('a renewal outage preserves a usable route, drops expired credentials and recovers on focus',async()=>{
  const {env,group,calls,timers,advance,opens}=fixture();
  const handlers=new Map();
  env.addEventListener=(name,fn)=>handlers.set(name,fn);
  env.removeEventListener=(name,fn)=>{if(handlers.get(name)===fn)handlers.delete(name);};
  const fallback={iceServers:[{urls:'stun:default.invalid'}]};
  env.peerjs={util:{defaultConfig:fallback}};
  group.open('create');calls[0].reply({...good,ttl:120});await tick();
  const peer=group.peer;
  advance(90000);handlers.get('pageshow')();handlers.get('focus')();
  assert.equal(calls.length,2);
  calls[1].reject(Error('offline'));await tick();
  assert.equal(peer.options.config.iceServers[1].username,'expires');
  advance(32000);handlers.get('focus')();
  Array.from(timers.values()).find(t=>t.duration===1600).fn();
  assert.equal(peer.options.config,fallback);
  calls[2].reply(good);await tick();assert.equal(peer.options.config,fallback);
  advance(15001);handlers.get('focus')();
  calls[3].reply(good);await tick();
  assert.equal(peer.options.config.iceServers[1].username,'expires');
  assert.equal(opens.length,1);
  group.close();assert.equal(handlers.size,0);
});

const browserURL='https://dog-fight-test.metered.live/api/v1/turn/credentials?apiKey=example_only_1234';
const meterRows=[
  {urls:'stun:standard.relay.metered.ca:80'},
  ...['turn:standard.relay.metered.ca:80','turn:standard.relay.metered.ca:80?transport=tcp',
     'turn:standard.relay.metered.ca:443','turns:standard.relay.metered.ca:443?transport=tcp']
    .map(urls=>({urls,username:'dog-fight',credential:'local-fixture'}))
];
test('the scoped Metered setting is fixed, HTTPS and cannot select an account or proxy URL',()=>{
  for(const v of [browserURL.replace('https','http'),browserURL.replace('apiKey','secretKey'),
    browserURL+'&key=extra',browserURL+'#other',browserURL.replace('.live/','.live.example/'),
    browserURL.replace('dog-fight','name@dog-fight'),browserURL.replace('credentials','account')]){
    const {group,opens,calls}=fixture('',v);
    group.open('create');assert.equal(calls.length,0);assert.deepEqual(opens,[{secure:true}]);
  }
});
test('Duel and Group use Metered TURN over UDP, TCP and TLS without sending room or player details',async()=>{
  const {duel,group,opens,calls}=fixture('',browserURL);
  assert.equal(calls.length,0);
  duel.start('join','pip','DAAAAA');assert.equal(calls[0].uri,browserURL);
  const opts=calls[0].options;
  for(const [k,v] of Object.entries({cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'}))assert.equal(opts[k],v);
  assert(!opts.body);calls[0].reply(meterRows);await tick();
  group.open('quick');assert.equal(calls.length,1);
  assert.deepEqual(opens[0],opens[1]);assert.equal(opens[0].config.iceServers.length,5);
  assert.deepEqual(opens[0].config.iceServers.map(s=>s.urls[0]),meterRows.map(s=>s.urls));
  assert(!JSON.stringify(opens).includes('example_only'));
});
test('empty, expired, off-provider and malformed replies leave the normal direct route intact',async()=>{
  for(const value of [null,[],good,{},meterRows.slice(0,1),[...meterRows,{urls:'turn:other.example:443'}],
      Array(14).fill(meterRows[1]),[{...meterRows[2],credential:''}], [{...meterRows[2],urls:'turn:localhost:80'}],
      [{...meterRows[2],urls:'turn:bad.metered.ca.example:443'}]]){
    const {duel,group,calls,opens}=fixture('',browserURL);
    group.open('create');calls[0].reply(value);await tick();duel.start('quick','pip');
    assert.deepEqual(opens,[{secure:true},{secure:true}]);assert.equal(calls.length,1);
  }
});
test('late guest gets updated credentials without touching the live match and can cancel in flight',async()=>{
  const {calls,group,opens,timers,advance}=fixture('',browserURL);
  group.open('create');calls[0].reply([meterRows[1]]);await tick();
  const peer=group.peer;assert.match(peer.options.config.iceServers[0].urls[0],/^stun:/);
  advance(450000);Array.from(timers.values()).find(t=>t.duration===450000).fn();
  calls[1].reply([{...meterRows[1],username:'late'}]);await tick();
  assert.equal(opens.length,1);assert.equal(group.peer,peer);
  assert.equal(peer.options.config.iceServers[1].username,'late');
  advance(450000);Array.from(timers.values()).find(t=>t.duration===450000).fn();group.close();
  assert(calls[2].options.signal.aborted);
});
