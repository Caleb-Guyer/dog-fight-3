'use strict';
// No network. Give each simulated browser its own WebCrypto and router client.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {lab,turn,until}=require('./helpers/router.cjs');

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

test('a full host can authenticate a returning seat while the original socket looks alive',async t=>{
  const {pair,host,sockets}=lab(),guests=[pair(),pair(),pair()];
  t.after(()=>{host.emit('close');for(const p of guests)p.guest.emit('close');});
  for(const p of guests)p.begin();
  await until(()=>guests.every(p=>p.g.open&&p.h.open));
  // Sudden network loss never delivered a departure. Only the guest knows yet.
  sockets[0].close();sockets[0].onclose();
  assert(guests[0].h.open && !guests[0].g.open);
  const fresh=pair(true,guests[0].guest);
  fresh.begin();
  await turn();
  assert.equal(sockets.length,8,'the host should answer a fourth handshake');
  await until(()=>fresh.h.open && fresh.g.open);
  fresh.g.send(['check-room']);await until(()=>fresh.received.length);
  assert.deepEqual(fresh.received,[['check-room']]);
  assert(guests[1].g.open && guests[2].g.open);
});

test('simultaneous requests respect the socket budget and cancellation silences route prompts',async t=>{
  const {pair,sockets,host}=lab(),links=Array.from({length:6},()=>pair());
  t.after(()=>{for(const p of links)p.guest.emit('close');host.emit('close');});
  let prompts=0;
  for(const p of links)p.g.on('relay-attempt',()=>prompts++);
  links.at(-1).g.close();links.at(-1).h.close();
  for(const p of links)p.begin();
  assert.equal(prompts,5);assert.equal(sockets.length,5+4);
  await until(()=>links.slice(0,4).every(p=>p.g.open && p.h.open));
  assert(!links[4].h.open);
});
