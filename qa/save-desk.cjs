'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
global.window=globalThis;
for(const name of ['engine','roster','dispatch-script','arcade','fight-school','save-desk'])require('../docs/'+name+'.js');
const {prefix,inventory,backup,preview,change}=SaveDesk;
function memory(){
  const map=new Map();
  return {map,setItem(k,v){map.set(k,String(v));},getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k)};
}
function seed(){
  const storage=memory();
  storage.setItem('other-game.preference','leave me');
  storage.setItem(prefix+'tag.0','Private name');
  storage.setItem(prefix+'controls','Personal controls');
  storage.setItem(prefix+'school',JSON.stringify({seen:true,started:true,passed:[FightSchool.lessons[0].id],lesson:FightSchool.lessons[1].id}));
  for(const ch of DispatchScript.chapters){
    const value=ch.record(ch.readSave(storage),{room:0,checkpoint:0});
    storage.setItem(ch.saveKey,JSON.stringify(value));
  }
  storage.setItem(prefix+'lantern-shift.v1',3);
  for(const dog of Object.keys(YardCup.courses)){
    const cup=YardCup.begin(YardCup.read(null),'private-run-'+dog,0);
    cup.active.wins.push({frames:3400,stocks:2});cup.playedAt=112233;
    storage.setItem(prefix+'cup.'+dog,JSON.stringify(cup));
  }
  return storage;
}
test('ten progress slots round trip independently without nicknames, controller settings or unrelated data',()=>{
  const storage=seed(),other=memory();
  const initial=backup(storage).text;
  assert.doesNotMatch(initial,/Private name|Personal controls|leave me/);
  const slots=preview(initial);assert.equal(slots.length,10);
  for(const item of slots)change(other,item.key,null,item.value);
  assert.equal(backup(other).text,initial);
  const slot=slots.find(v=>v.key==='cup.fern');
  assert.equal(slot.value.active.wins.length,1);
  assert.equal(slot.value.active.retries,0);
  assert.equal(slot.value.playedAt,112233);
  change(other,slot.key,other.getItem(prefix+slot.key),null);
  assert.equal(inventory(other).entries.length,9);
  assert.equal(storage.getItem(prefix+'tag.0'),'Private name');
});
test('stale restores, quota failure and malformed files leave good saves intact',()=>{
  const storage=seed(),key='cup.fern',data=backup(storage),original=storage.getItem(prefix+key);
  const item=preview(data.text).find(e=>e.key===key);
  assert.throws(()=>change(storage,key,null,item.value),/another tab/);
  assert.throws(()=>change({...storage,setItem(){throw new Error('Quota');}},key,original,item.value),/Quota/);
  assert.equal(storage.getItem(prefix+key),original);
  for(const text of ['{','null','{}','0'.repeat(256001),'{"format":"dog-fight-3.progress.1","slots":{"__proto__":1}}',
    data.text.replace('"frames":3400','"frames":-1'),data.text.replace('"cup.fern"','"controls"')])assert.throws(()=>preview(text));
  assert.throws(()=>change(storage,'other-game.preference',null,null));
  assert.equal(backup(storage).text,data.text);
  storage.setItem(prefix+key,'{');
  const damaged=backup(storage);
  assert.equal(preview(damaged.text).length,9);assert.equal(damaged.damaged[0].key,key);
  assert.equal(storage.getItem(prefix+key),'{');
});
test('old yard saves migrate at the same stop as the game and blocked storage is never reported as empty',()=>{
  const disk=memory();
  disk.setItem(DispatchScript.saveKey,JSON.stringify({version:1,started:true,room:1,midway:true,stamps:3}));
  const [entry]=preview(backup(disk).text);
  assert.deepEqual(entry.value,DispatchScript.readSave(disk));
  assert.equal(entry.value.room,3);assert.equal(entry.value.stamps,9);
  assert.throws(()=>inventory({getItem(){throw Error('Storage blocked');}}),/blocked/);
});

test('Lantern restores its own Continue time or none, including a failed timestamp write',()=>{
  const key='lantern-shift.v1',name=prefix+key,when=name+'.time',storage=memory();
  storage.setItem(name,2);storage.setItem(when,1732111111111);
  const {text}=backup(storage),[slot]=preview(text);
  assert.equal(slot.playedAt,1732111111111);
  change(storage,key,'2',null);
  assert.equal(storage.getItem(when),null);
  change(storage,key,null,slot.value,slot.playedAt);
  assert.equal(backup(storage).text,text);
  const older=JSON.parse(text);delete older.shiftPlayedAt;
  const [old]=preview(JSON.stringify(older));
  change(storage,key,'2',old.value,old.playedAt);assert.equal(storage.getItem(when),null);
  storage.setItem(name,3);storage.setItem(when,98);
  const failing={...storage,setItem(k,v){if(k===when)throw Error('Full');storage.setItem(k,v);}};
  assert.throws(()=>change(failing,key,'3',slot.value,slot.playedAt),/Full/);
  assert.equal(storage.getItem(name),'3');assert.equal(storage.getItem(when),'98');
  for(const bad of [0,-3,0.3,'123',Number.MAX_VALUE]){
    older.shiftPlayedAt=bad;assert.throws(()=>preview(JSON.stringify(older)));
  }
});
