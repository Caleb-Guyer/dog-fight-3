'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
global.window=globalThis;
for(const name of ['engine','roster','online','pack-battle','pack-room'])require('../docs/'+name+'.js');
function setup(t){
  t.mock.timers.enable({apis:['Date','setTimeout','setInterval'],now:100000});
  const messages=[],events=[];
  const r=new DogPack.PackRoom({status:m=>messages.push(m),lobby:()=>{},invites:v=>events.push(v)}, {name:'Host',dog:'pip'},()=>{
    const p=new EventEmitter();
    p.disconnect=()=>{p.open=false;p.disconnected=true;p.emit('disconnected');};
    p.reconnect=()=>{p.disconnected=false;};
    p.register=()=>{p.disconnected=false;p.open=true;p.emit('open');};
    p.destroy=()=>{p.destroyed=true;};
    return p;
  });
  r.open('create','GAB234');r.peer.register();
  t.after(()=>r.close());
  return {r,p:r.peer,messages,events,tick:n=>t.mock.timers.tick(n)};
}
test('Group keeps the same seat, vote and rules when the directory returns',t=>{
  const {r,p,events,tick}=setup(t);
  r.setStocks(5);r.seats[0].vote=r.stage;
  const expected=structuredClone(r.seats);
  p.disconnect();tick(1000);
  assert.equal(p.disconnected,false);
  assert.equal(r.invitesPaused,true,'waiting for registration to finish');
  tick(18000);p.register();tick(45000);
  assert.deepEqual(events,[true,false]);assert.equal(r.phase,'lobby');
  assert.equal(r.code,'GAB234');assert.equal(r.stocks,5);assert.deepEqual(r.seats,expected);
});
test('Group ends an empty offline lobby after 20 s even across votes and failed attempts',t=>{
  const {r,p,events,tick,messages}=setup(t);
  p.disconnect();tick(11000);p.disconnect();r.publish();tick(8999);
  assert.equal(r.phase,'lobby');tick(1);
  assert.equal(r.phase,'idle');assert.equal(p.destroyed,true);
  assert.match(messages.at(-1),/offline/i);assert.deepEqual(events,[true]);
});
test('Group keeps guests indefinitely then allows a fresh grace period after the last leaves',t=>{
  const {r,p,tick}=setup(t),sent=[];
  r.peers.set(1,{open:true,send:m=>sent.push(m)});
  r.seats.push({id:1,name:'Guest',dog:'fern',ready:true});r.publish();
  p.disconnect();tick(60000);
  assert.equal(r.phase,'lobby');assert.equal(r.seats[1].ready,true);
  assert(sent.some(m=>m[0]==='invites'&&m[1]===true));
  r.peers.clear();r.seats.pop();r.publish();tick(19999);
  assert.equal(r.phase,'lobby');tick(1);assert.equal(r.phase,'idle');
});
test('An old registration cannot unlock the new Group room or end it early',t=>{
  const {r,p,tick}=setup(t);
  p.disconnect();tick(14000);
  r.open('create','BCE579');r.peer.register();r.peer.disconnect();p.register();tick(7000);
  assert.equal(r.code,'BCE579');assert.equal(r.invitesPaused,true);assert.equal(r.phase,'lobby');
  r.peer.register();tick(45000);assert.equal(r.phase,'lobby');assert.equal(r.invitesPaused,false);
});
