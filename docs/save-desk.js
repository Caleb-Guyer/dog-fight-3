/* One slot per write. Ask the game's own readers to migrate old checkpoints.
   A backup is data only. It never supplies a storage key or executable action. */
(() => {
  'use strict';
  const {YardCup,DispatchScript,FightSchool,DogFight}=window;
  const prefix='dog-fight-3.',format='dog-fight-3.progress.1';
  const slots=Object.create(null);
  function add(key,label,read,describe){slots[key]={key,label,read,describe};}
  function requireValue(value){
    if(!value)throw new Error('That save is incomplete or is from a different version.');
  }
  add('school','Fight School',raw=>{
    requireValue(raw && typeof raw.seen==='boolean' && Array.isArray(raw.passed));
    const {index,rematch,...safe}=FightSchool.readProgress(raw);
    return {...safe,lesson:FightSchool.lessons[index].id};
  },s=>s.firstFightWon?'First match won':s.passed.length+' / '+FightSchool.lessons.length+' lessons');
  for(const book of DispatchScript.chapters){
    add(book.saveKey.slice(prefix.length),book.title,raw=>{
      requireValue(typeof raw?.pending!=='object');
      const save=book.readSave({getItem:()=>JSON.stringify(raw)});
      requireValue(save.started && (raw.version===1 || raw.room===save.room && raw.checkpoint===save.checkpoint));
      return save;
    },s=>s.complete?'Complete':'Stop '+(s.room+1)+' / '+book.rooms.length);
  }
  const shift='lantern-shift.v1';
  add(shift,'Lantern Shift',n=>{
    requireValue(Number.isInteger(n) && n>=0 && n<=4);return n;
  },n=>n+' / 4 calls');
  function route(run){
    if(!run)return null;
    const {id,coat,retries,started,wins}=run;
    requireValue(/^[a-zA-Z0-9_-]{1,80}$/.test(id));
    return {id,coat,retries,started,wins:wins.map(({frames,stocks,relayLead})=>
      relayLead?{frames,stocks,relayLead}:{frames,stocks})};
  }
  for(const dog of Object.keys(YardCup.courses)){
    add('cup.'+dog,'Cup · '+DogFight.fighters[dog].name,raw=>{
      const safe=YardCup.read(raw);
      requireValue(safe.clears===raw?.clears);
      const result={clears:safe.clears};
      for(const key of ['active','best','last']){
        requireValue(raw[key]==null || safe[key]);
        result[key]=route(safe[key]);
      }
      if(safe.relayBests)result.relayBests=Object.fromEntries(Object.entries(safe.relayBests).map(([key,r])=>[key,route(r)]));
      if(safe.playedAt)result.playedAt=safe.playedAt;
      return result;
    },s=>s.active?'Round '+(s.active.wins.length+1)+' / 4':s.clears+' clear'+(s.clears===1?'':'s'));
  }
  function inventory(storage){
    const entries=[],damaged=[];
    for(const slot of Object.values(slots)){
      const text=storage.getItem(prefix+slot.key);
      if(text===null)continue;
      try{entries.push({...slot,value:slot.read(JSON.parse(text)),text});}
      catch{damaged.push({...slot,text});}
    }
    return {entries,damaged};
  }
  function backup(storage){
    const {entries,damaged}=inventory(storage);
    requireValue(entries.length);
    const data={format,slots:Object.fromEntries(entries.map(v=>[v.key,v.value]))};
    const playedAt=Number(storage.getItem(prefix+shift+'.time'));
    if(shift in data.slots && Number.isSafeInteger(playedAt) && playedAt>0)data.shiftPlayedAt=playedAt;
    return {text:JSON.stringify(data),damaged};
  }
  function preview(text){
    requireValue(typeof text==='string' && text.length<=256000);
    const doc=JSON.parse(text);
    requireValue(doc?.format===format && doc.slots && Object.keys(doc.slots).length);
    return Object.entries(doc.slots).map(([key,raw])=>{
      const slot=slots[key];requireValue(slot);
      const entry={...slot,value:slot.read(raw)};
      if(key===shift && doc.shiftPlayedAt!==undefined){
        requireValue(Number.isSafeInteger(doc.shiftPlayedAt) && doc.shiftPlayedAt>0);
        entry.playedAt=doc.shiftPlayedAt;
      }
      return entry;
    });
  }
  function change(storage,key,before,value,playedAt){
    const slot=slots[key];requireValue(slot);
    const k=prefix+key;
    if(storage.getItem(k)!==before)throw new Error('This save changed in another tab. Check the latest copy first.');
    const next=value===null?null:JSON.stringify(slot.read(value));
    const store=text=>text===null?storage.removeItem(k):storage.setItem(k,text);
    store(next);
    if(key===shift){
      // Old backups have the call number only. Don't inherit a timestamp
      // from a different run, or keep a partial import if the second write fails.
      try{
        if(next!==null && Number.isSafeInteger(playedAt) && playedAt>0)storage.setItem(k+'.time',String(playedAt));
        else storage.removeItem(k+'.time');
      }catch(error){
        if(storage.getItem(k)===next)store(before);
        throw error;
      }
    }
  }
  window.SaveDesk={prefix,slots,inventory,backup,preview,change};
})();
