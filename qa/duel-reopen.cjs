'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
global.window=globalThis;
require('../docs/engine.js');
require('../docs/online.js');

function simulate(t,host){
  t.mock.timers.enable({apis:['setTimeout','setInterval','Date'],now:100000});
  const dials=[],phases=[],closed=[];
  global.Peer=class extends EventEmitter{
    connect(id,options){
      dials.push(options.label);
      const c=new EventEmitter();
      c.peer=id;c.open=true;c.send=()=>{};
      c.close=()=>{if(c.open){c.open=false;c.emit('close');}};
      this.current=c;
      return c;
    }
    reconnect(){this.disconnected=false;this.open=true;this.emit('open');}
    destroy(){this.destroyed=true;this.open=false;}
  };
  const session=new DogOnline.OnlineSession({status:phase=>phases.push(phase),closed:s=>closed.push(s)});
  t.after(()=>{session.close();delete global.Peer;});
  session.action=host?'create':'join';session.code='DAB234';session.round=0;
  session.register(host);
  const peer=session.peer;
  peer.reconnect();
  const attach=()=>{
    const link=host?Object.assign(new EventEmitter(),{peer:'guest',open:true,close(){this.open=false;},send(){}}):peer.current;
    session.attach(link);session.roomTicket='room-ticket';session.phase='review';
    return link;
  };
  return {session,peer,dials,phases,closed,attach};
}
for(const host of [true,false]){
  const side=host?'host':'guest';
  test(side+' restores signaling without rejoining, resetting the match or arming a new join timeout',t=>{
    const {session:r,peer,dials,phases,closed,attach}=simulate(t,host);
    attach();
    r.match={sent:[],received:3};r.phase='playing';r.round=2;
    const duel=r.match,n=dials.length,k=phases.length;
    peer.disconnected=true;peer.open=false;peer.emit('disconnected');
    r.startRecovery();
    assert.equal(r.phase,'playing');
    assert.equal(dials.length,n);
    assert.equal(phases.length,k);
    t.mock.timers.tick(501);
    if(!host)assert.deepEqual(dials.slice(n).map(label=>label.endsWith('-resume')),[true]);
    r.stopRecovery();
    t.mock.timers.tick(15500);
    assert.equal(r.match,duel);assert.equal(r.round,2);assert.deepEqual(closed,[]);
  });
  test(side+' keeps ready checks over an open data channel even if matchmaking drops',t=>{
    const {session:r,peer,dials,closed,attach}=simulate(t,host);
    const link=attach(),offer=r.offer=['start',1];
    r.phase=host?'review':'ready';r.accepted=!host;r.guestReady=host;
    const n=dials.length;
    peer.emit('error',{type:'network'});peer.emit('disconnected');
    peer.reconnect();
    assert.equal(r.link,link);assert.equal(r.offer,offer);assert(link.open);
    assert.equal(r.accepted,!host);assert.equal(r.guestReady,host);
    assert.equal(r.phase,host?'review':'ready');assert.deepEqual(closed,[]);assert.equal(dials.length,n);
  });
  test(side+' exits cleanly when matchmaking disappears before pairing',t=>{
    const {session:r,peer,closed}=simulate(t,host);
    peer.emit('disconnected');peer.emit('open');
    assert.equal(r.phase,'idle');assert.match(closed[0],/Lost contact/);
    assert.equal(r.peer,null);assert.equal(r.pending.size,0);assert(peer.destroyed);
  });
}
