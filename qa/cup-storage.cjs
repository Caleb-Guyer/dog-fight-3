'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
// Schedule the callback in a microtask, with no browser or OS-managed locks.
const locks={request:(_key,commit)=>Promise.resolve().then(commit)};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks}});
for(const f of ['engine','roster','arcade','versus-rules'])require('../docs/'+f+'.js');
const {updateCup,openCupRound}=VersusRulebook;
const kind='pip',key='dog-fight-3.cup.'+kind;
const run=()=>YardCup.begin(YardCup.read(null),'pip-a',0);
const copy=value=>JSON.parse(JSON.stringify(value));
function slot(){
  let blocked=false,full=false,saved=run(),writes=0;
  const temp=new Map();
  global.localStorage={
    getItem(id){assert.equal(id,key);if(blocked)throw new DOMException('denied','SecurityError');return JSON.stringify(saved);},
    setItem(id,data){assert.equal(id,key);writes++;if(full)throw new DOMException('full','QuotaExceededError');saved=JSON.parse(data);}
  };
  const current=()=>YardCup.read(temp.get(kind)||copy(saved));
  const change=(dog,fn,durable)=>updateCup(dog,fn,durable,null,temp,current);
  return {current,change,temp,block:value=>blocked=value,fill:value=>full=value,writes:()=>writes,
    replace:value=>saved=value,saved:()=>copy(saved)};
}
const retry=e=>YardCup.begin(e,e.active.id,0);
test('a temporary Cup run resumes saving only over its original slot',async()=>{
  for(const conflict of [false,true]){
    const s=slot(),first=s.saved();
    s.fill(true);await s.change(kind,retry);
    assert.equal(s.current().active.retries,1);assert.deepEqual(s.saved(),first);
    s.fill(false);
    if(conflict)s.replace({...first,active:{...first.active,id:'from-another-tab'}});
    await s.change(kind,retry);
    assert.equal(s.current().active.retries,2);assert.equal(s.temp.has(kind),conflict);
    if(conflict){
      assert.equal(s.saved().active.id,'from-another-tab');assert.equal(s.saved().active.retries,0);
      await assert.rejects(s.change(kind,retry,true),/slot changed/);
    }else assert.equal(s.saved().active.retries,2);
  }
});
test('storage that cannot be read cannot be overwritten with a temporary run',async()=>{
  const s=slot(),first=s.saved();
  s.block(true);await s.change(kind,retry);s.block(false);
  await s.change(kind,retry);
  assert.deepEqual(s.saved(),first);assert.equal(s.writes(),0);
});
test('denied locks fall back once and durable failures do not charge another retry',async()=>{
  const s=slot(),first=s.saved();
  Object.defineProperty(navigator,'locks',{configurable:true,get(){throw new DOMException('private','SecurityError');}});
  try{
    s.fill(true);await assert.rejects(s.change(kind,retry,true),/full/);
    assert.equal(s.writes(),1);assert.deepEqual(s.saved(),first);assert.equal(s.temp.size,0);
  }finally{Object.defineProperty(navigator,'locks',{configurable:true,value:locks});}
});
test('interrupted launch returns the retry and suspended position without undoing another tab',async()=>{
  for(const state of ['retry','saved','stale','left']){
    const s=slot();
    if(state==='saved'){const old=s.saved();old.active.saved='fight-key';s.replace(old);}
    const before=s.saved();let active=true,played=0,back=0;
    global.DispatchSuspend={readCup:()=>({frame:56}),discardCup:()=>assert.fail('discarded position')};
    await openCupRound(kind,{querySelector:()=>null},s.current(),{
      current:()=>active,loadDispatch:async()=>{},coat:()=>0,back(){back++;},
      updateCup:async(...args)=>{const value=await s.change(...args);if(state==='left')active=false;return value;},
      play(){
        played++;
        if(state==='stale')s.replace({...before,active:{...before.active,id:'newer'}});
        throw Error('Could not start');
      }
    });
    assert.equal(back,state==='left'?0:1);assert.equal(played,back);
    if(state==='stale')assert.equal(s.saved().active.id,'newer');
    else assert.deepEqual(s.saved().active,before.active);
  }
});
