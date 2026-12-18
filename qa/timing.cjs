'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../docs/help.timing.js'),'utf8');
const key='df3Times.abcdef00';
function rig(group,mode='1'){
  const ids=group?['arena','film','break','result','stock-review','room','entry','select','join-form']:
    ['match','dialog','dispatch-story','online-review','online-wait','online-actions','online-join-form'];
  const events={},on=(k,fn)=>{events[k]=fn;},el=Object.fromEntries(ids.map(id=>[id,{hidden:true,open:false,addEventListener:on}]));
  const sessionStorage={df3Meter:mode,getItem(k){return this[k]??null;},setItem(k,v){this[k]=v;}},document={documentElement:{dataset:{build:'abcdef00'}},getElementById:id=>el[id],addEventListener:on};
  let now=0,next;
  const ctx={document,URLSearchParams,location:{search:''},performance:{now:()=>now},sessionStorage,
    requestAnimationFrame:fn=>{next=fn;},cancelAnimationFrame:()=>{next=null;},addEventListener:on};
  vm.runInNewContext(src,ctx);
  return {document,events,el,sessionStorage,step(ms){now+=ms;next?.(now);},read(){return JSON.parse(sessionStorage[key]);}};
}
test('a hidden tab, pause and the gap on returning are excluded from frame readings',()=>{
  const {document,events,el,step,read}=rig(false);
  el.match.hidden=false;step(2);step(16.7);step(16.7);
  document.hidden=true;events.visibilitychange();step(4000);
  document.hidden=false;events.visibilitychange();step(2000);step(60);
  el.dialog.open=true;step(200);step(400);el.dialog.open=false;step(90);step(16.7);events.pagehide();
  const f=read().frames[0];
  assert.equal(f.bins[167],3);assert.equal(f.long,1);assert.equal(f.bins[600],1);
  assert.equal(f.bins.reduce((n,b)=>n+b),4);assert.equal(Math.round(f.ms*10),1101);
});
test('closed join, actual lobby and separate stock review with no code in the log',()=>{
  const {el,events,read,step,sessionStorage}=rig(true);
  el.select.hidden=false;el.room.textContent='G23456';events.submit();
  step(15);el.entry.hidden=false;step(70);el.entry.hidden=true;events.submit();
  step(300);el.room.hidden=false;step(180);
  el.arena.hidden=false;step(16);step(20);
  el['stock-review'].open=true;step(17);step(21);events.pagehide();
  assert.deepEqual(read().joins,[[1,85,false],[1,480,true]]);
  assert.equal(read().frames[1].ms,20);assert.equal(read().frames[3].ms,21);
  assert(!sessionStorage[key].includes('G23456'));
});
test('a disabled meter saves nothing and clearing the tab before browser Back cannot revive an old run',()=>{
  const off=rig(false,'0');off.el.match.hidden=false;off.step(10);off.step(19);off.events.pagehide();
  assert.equal(off.sessionStorage[key],undefined);
  const t=rig(false);t.el.match.hidden=false;t.step(0);t.step(20);t.events.pagehide();
  delete t.sessionStorage[key];t.events.pageshow();t.step(300);t.step(21);t.events.pagehide();
  assert.equal(t.read().frames[0].ms,21);
});
