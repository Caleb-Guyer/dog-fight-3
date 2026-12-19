'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-room'])require('../docs/'+name+'.js');
function setup(t){
  t.mock.timers.enable({apis:['Date','setTimeout','setInterval'],now:100000});
  const notes=[],peers=[],packets=[];
  function makePeer(name){
    const p=new EventEmitter();peers.push(p);
    p.destroy=()=>{p.destroyed=true;};p.name=name;
    p.connect=()=>link();p.reconnect=()=>{p.disconnected=false;};
    p.drop=()=>{p.open=false;p.disconnected=true;p.emit('disconnected');};
    p.register=()=>{p.open=true;p.disconnected=false;p.emit('open');};
    p.taken=()=>p.emit('error',{type:'unavailable-id'});
    return p;
  }
  function link(){
    const c=new EventEmitter();c.open=true;c.send=m=>packets.push(m);
    c.close=()=>{if(c.open){c.open=false;c.emit('close');}};return c;
  }
  const room=new DogPack.PackRoom({status:m=>notes.push(m),lobby:()=>{}},{name:'Player',dog:'pip'},makePeer);
  t.after(()=>room.close());
  return {room,peers,notes,packets,link,tick:ms=>t.mock.timers.tick(ms)};
}
test('a stalled Quickplay channel tries a different slot and ignores the late first host',t=>{
  const {room:r,tick}=setup(t);
  r.open('quick');r.peer.taken();r.peer.register();const original=r.link;
  tick(5500);assert.equal(r.code,'QUCKAB');
  r.peer.register();original.emit('data',['welcome',2,11]);
  assert.equal(r.phase,'lobby');assert.equal(r.id,0);assert.equal(r.seats.length,1);
});
test('a failed search visits more than one slot but stops within fifteen seconds',t=>{
  const {room:r,tick,notes,peers}=setup(t);
  r.open('quick');
  for(let i=0;i<15&&r.phase==='connecting';i++){
    if(r.host){r.peer.taken();if(r.peer)r.peer.register();}
    tick(1000);
  }
  assert.equal(r.phase,'idle');assert.match(notes.at(-1),/Quickplay.*[Cc]reate a room/);
  assert(new Set(peers.filter(p=>p.name.includes('QUCKA')).map(p=>p.name)).size>=2);
});
test('cancelling on a later pool slot leaves no retry behind',t=>{
  const {room:r,tick,peers}=setup(t);
  r.open('quick');r.peer.taken();r.peer.register();tick(5500);assert.equal(r.pool,1);
  r.peer.taken();r.peer.register();const n=peers.length;
  r.leave();tick(90000);assert.equal(peers.length,n);assert.equal(r.phase,'idle');
});
for(const mode of ['create','quick'])test(mode+' keeps an existing host if the directory reports the code is taken',t=>{
  const {room:r,tick,link}=setup(t);
  r.open(mode);const p=r.peer,code=r.code;p.register();
  r.peers.set(1,link());r.seats.push({id:1,dog:'fern',name:'G',ready:true});
  p.drop();tick(1000);p.taken();p.drop();tick(2000);
  assert.equal(r.code,code);assert.equal(r.peer,p);assert(r.invitesPaused);
  p.register();assert.equal(r.phase,'lobby');assert.equal(r.seats[1].ready,true);assert(!r.invitesPaused);
});
test('a returning lobby seat checks the original room before sending its name or taking a seat',t=>{
  const {room:r,tick,packets}=setup(t),id=crypto.randomUUID();
  r.open('join','GAB234');r.peer.register();r.link.emit('open');r.link.emit('data',['welcome',1,11,id]);
  r.link.close();packets.length=0;r.peer.register();r.link.emit('open');
  assert.deepEqual(packets,[['check-room']]);
  r.link.emit('data',['room-id',crypto.randomUUID()]);assert(!packets.some(m=>m[0]==='hello'));
  tick(1400);r.peer.register();r.link.emit('open');r.link.emit('data',['room-id',id]);
  assert.equal(packets.at(-1)[0],'hello');
  r.link.emit('data',['welcome',1,11,id]);tick(16000);assert.equal(r.phase,'lobby');
});
test('an older client returning to a previous round cannot silently join an unrelated lobby',t=>{
  const {room:r,link,packets}=setup(t);
  r.open('quick');r.peer.register();
  const c=link();r.peer.emit('connection',c);
  const hello=['hello',{dog:'fern',name:'Guest'},crypto.randomUUID(),11];hello[19]='seat-return-1';hello[20]=1234;
  c.emit('data',hello);assert.equal(r.seats.length,1);
  assert(!packets.some(m=>m[0]==='welcome'));
});