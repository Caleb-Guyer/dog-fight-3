'use strict';
// Use a private loopback router only. No public matchmaking or player traffic.
const assert=require('node:assert/strict');
const {lab,until}=require('./helpers/router.cjs');
const {setTimeout:sleep}=require('node:timers/promises');
if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_OS!=='Linux')throw Error('Hosted Linux only');
const frames=1800, duelRooms=8, groupRooms=8;
const sockets=new Set(), counts=new Map();
class Loopback extends WebSocket {
  constructor(address){
    const url=new URL(address);
    assert.equal(url.origin,'wss://router.metapage.io');
    assert.match(url.pathname,/^\/df3-[a-f0-9-]{36}$/);
    super('ws://127.0.0.1:3077'+url.pathname);
    sockets.add(this);
    this.addEventListener('close',()=>sockets.delete(this));
  }
  send(message){
    if(typeof message!=='string'){
      const row=counts.get(this.url)||{bytes:0,max:0};
      row.bytes+=message.byteLength;
      row.max=Math.max(row.max,message.byteLength);
      counts.set(this.url,row);
    }
    super.send(message);
  }
}
function controls(seat,t){
  return [t%255-127,seat-2,0,0,2,1,0,((seat+1)*7+t)%2048,t%1024];
}
async function test(){
  const rooms=[],latencies=[],sent=[];
  let received=0;
  try{
    for(let id=0;id<duelRooms+groupRooms;id++){
      const {host,pair}=lab(Loopback),group=id>=duelRooms;
      const guests=Array.from({length:group?3:1},()=>pair());
      rooms.push({host,guests,group,id});
      for(const [index,p] of guests.entries()){
        let expected=0;
        const seat=index+1,next=[0,0,0,0];
        p.h.on('data',m=>{
          assert.equal(m[1],id);
          assert.equal(m[2],expected++);
          assert.deepEqual([...m[3]],controls(seat,m[2]));
          if(group)for(const other of guests)if(other!==p)other.h.send(['frame',id,seat,m[2],m[3]]);
          received++;
        });
        p.g.on('data',m=>{
          const owner=group?m[2]:0,t=m.at(-2);
          assert.equal(m[1],id);
          assert.notEqual(seat,owner);
          assert.equal(t,next[owner]++);
          assert.deepEqual([...m.at(-1)],controls(owner,t));
          latencies.push(performance.now()-sent[t]);
          received++;
        });
        p.begin();
      }
    }
    const connected=()=>rooms.every(r=>r.guests.every(p=>p.h.open&&p.g.open&&p.h.relayed&&p.g.relayed));
    await until(connected);
    assert.equal(sockets.size,64);
    const start=performance.now();
    for(let t=0;t<frames;t++){
      const wait=start+t*1000/60-performance.now();
      if(wait>0)await sleep(wait);
      sent.push(performance.now());
      for(const {guests,group,id} of rooms){
        for(const [j,p] of guests.entries()){
          p.g.send([group?'frame':'input',id,t,controls(j+1,t)]);
          p.h.send(group?['frame',id,0,t,controls(0,t)]:['input',id,t,controls(0,t)]);
        }
      }
    }
    await until(()=>received===(duelRooms*2+groupRooms*12)*frames);
    assert(connected());
    assert.equal(counts.size,32);
    const seconds=(performance.now()-start)/1000;
    latencies.sort((a,b)=>a-b);
    const pct=n=>+latencies[Math.ceil(n*latencies.length/100)-1].toFixed(2);
    console.log('::notice::'+JSON.stringify({node:process.version,rooms:rooms.length,seats:48,
      frames,seconds:+seconds.toFixed(2),received,guestP95:pct(95),guestP99:pct(99),
      largestMessage:Math.max(...Array.from(counts.values(),r=>r.max)),
      bytesPerSecond:Math.round(Array.from(counts.values()).reduce((sum,r)=>sum+r.bytes,0)/seconds)}));
  }finally{
    for(const {host,guests} of rooms){
      host.emit('close');
      for(const p of guests)p.guest.emit('close');
    }
    await until(()=>sockets.size===0);
  }
}
test().catch(err=>{console.error(err);process.exitCode=1;});
