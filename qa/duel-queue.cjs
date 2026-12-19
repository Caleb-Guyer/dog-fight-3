'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
global.window=globalThis;require('../docs/engine.js');require('../docs/online.js');
function queue(t){
  t.mock.timers.enable({apis:['setTimeout','setInterval','Date'],now:100000});
  const hosts=[],notes=[],sent=[];
  global.RTCPeerConnection=class {};
  global.Peer=class extends EventEmitter{
    constructor(id){super();this.id=id;if(id.includes('quickplay'))hosts.push(id);}
    connect(id,options){
      const c=new EventEmitter();c.peer=id;c.open=true;c.send=m=>sent.push(m);
      c.close=()=>{if(c.open){c.open=false;c.emit('close');}};
      this.link=c;return c;
    }
    destroy(){this.destroyed=true;this.open=false;}
    register(){this.open=true;this.emit('open');}
  };
  const duel=new DogOnline.OnlineSession({status:()=>{},closed:m=>notes.push(m),playerTag:()=>''});
  t.after(()=>{duel.close();delete global.Peer;delete global.RTCPeerConnection;});
  duel.start('quick','pip');
  function collision(){
    duel.peer.emit('error',{type:'unavailable-id'});duel.peer.register();
    const c=duel.peer.link;c.emit('open');return c;
  }
  return {duel,hosts,notes,sent,collision,tick:n=>t.mock.timers.tick(n)};
}
test('two Quickplay Duels can occupy distinct addresses while the first keeps its return path',t=>{
  const {duel,collision,tick,hosts}=queue(t);
  collision().emit('data',['full']);tick(300);
  assert.equal(hosts.length,2);assert.notEqual(hosts[0],hosts[1]);
  duel.peer.register();tick(20000);assert.equal(duel.phase,'search');assert.equal(duel.side,0);
});
test('Quickplay stops after the last occupied Duel and suggests a friend room',t=>{
  const {duel,collision,tick,hosts,notes}=queue(t);
  for(let i=0;i<8;i++){collision().emit('data',['full']);tick(300);}
  assert.equal(new Set(hosts).size,8);assert.equal(duel.phase,'idle');
  assert.match(notes[0],/Create a room/);
});
test('Duel skips a silent host, bounds the search and cancels without a late registration',t=>{
  const {duel,collision,tick,hosts,notes}=queue(t);
  const start=Date.now();
  for(let i=0;i<3;i++){
    collision();tick(Math.min(5500,15000-(Date.now()-start)));if(i<2)tick(300);
  }
  assert.equal(new Set(hosts).size,3);assert.equal(duel.phase,'idle');
  assert.match(notes[0],/Quickplay/);
  duel.start('quick','pip');collision().emit('data',['full']);duel.close();tick(20000);
  assert.equal(duel.peer,null);assert.equal(hosts.length,4);assert.equal(notes.length,1);
});
test('a reused Quickplay address receives no Duel return ticket',t=>{
  const {duel,sent}=queue(t);
  const peer=duel.peer,c=peer.connect('other',{});duel.side=1;
  duel.match={received:15};duel.quickReturnId=crypto.randomUUID();duel.roomTicket=crypto.randomUUID();
  duel.recovery={dial:c};duel.useConnection(peer,c,false,true,1);c.emit('open');
  assert.equal(sent.length,0);c.emit('data',['return-host',crypto.randomUUID()]);
  assert(!c.open);assert.equal(sent.length,0);
  const back=peer.connect('other',{});duel.recovery.dial=back;
  duel.useConnection(peer,back,false,true,2);back.emit('open');back.emit('data',['return-host',duel.quickReturnId]);
  assert.deepEqual(sent,[['resume',duel.roomTicket,0,2,15]]);
});