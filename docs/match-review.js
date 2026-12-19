(() => {
  'use strict';
  const {Battle,FinishTape,seededRandom,fighters,moves,specials,smashes,pummels,throws}=window.DogFight;
  const replayTime=n=>Math.floor(n/3600)+':'+String(Math.floor(n/60)%60).padStart(2,'0');
  function decidingExchange(card,winner,openingStocks){
    if(!card?.reason || (winner!==0 && winner!==1))return null;
    const {losses,players}=card,other=1-winner;
    const seat='P'+(winner+1);
    const name=card.relayTeams?seat+'’s pack':(players[winner].kind===players[other].kind?seat+' ':'')+fighters[players[winner].kind].name;
    if(card.reason==='sudden'){
      const first=losses.findLastIndex(loss=>loss.suddenRound && loss.slot===other);
      if(first<0)return null;
      const loss=losses[first];
      return {first,text:name+' won round '+loss.suddenRound+' of Sudden Death at '+replayTime(loss.frame)+'.'};
    }
    let score=(card.openingPoints || (card.points?[0,0]:openingStocks)).slice();
    let margin=score[winner]-score[other], deficit=Math.max(0,-margin), first=null;
    for(let i=0;i<losses.length;){
      const start=i,frame=losses[i].frame;
      // The engine records both sides of a double KO before it declares a leader.
      do {
        const loss=losses[i++];
        if(card.points)score=loss.points;
        else score[loss.slot]=loss.remaining;
      }while(i<losses.length && losses[i].frame===frame);
      const next=score[winner]-score[other];
      if(next>0 && margin<=0)first=start;
      deficit=Math.max(deficit,-next);margin=next;
    }
    if(first===null)return {first:null,text:name+(card.reason==='time'?' led when the clock ran out.':' led from the start.')};
    const unit=card.points?'point':'stock',when=' at '+replayTime(losses[first].frame);
    if(deficit)return {first,text:'Down '+deficit+' '+unit+(deficit===1?'':'s')+', '+name+' went ahead'+when+'.'};
    if(card.reason==='ko' && losses[first].frame===losses.at(-1).frame)return {first,text:name+' got the last KO'+when+'.'};
    return {first,text:name+' took the lead'+when+'.'};
  }
  function stockPreview(button,clip){
    if(!button.isConnected)return;
    const loss=clip.losses.find(l=>l.slot===0 && !l.remaining),tape=clip.tape;
    const since=loss.frame-(loss.lastHit?.frame ?? -Infinity);
    const lead=since>=0 && since<=90?Math.max(1,since-2):36;
    const frame=Math.max(0,tape.length-lead);
    const shot=document.createElement('canvas');
    shot.width=320;shot.height=180;shot.setAttribute('aria-hidden','true');
    const battle=tape.playback(frame).battle,view=new window.DogFightView.FightView();
    view.shakeEnabled=false;view.draw(shot,battle,0,battle.time);
    button.prepend(shot);
    const line=document.createElement('p');line.id='last-stock-location';
    line.textContent='Pip at '+Math.floor(loss.damage)+'% · '+loss.zone[0].toUpperCase()+loss.zone.slice(1)+' blast line';
    button.nextElementSibling.append(line);button.setAttribute('aria-describedby',line.id);
  }
  function resultHighlight(anchor,battle,open){
    if(!anchor.isConnected)return;
    const {matchCard:card}=battle;
    const opening=battle.dogs.map((dog,i)=>dog.stocks+card.losses.filter(loss=>loss.slot===i).length);
    const moment=decidingExchange(card,battle.end,opening);
    if(!moment)return;
    const line=document.createElement('p'),button=document.createElement('button');
    line.textContent=moment.text;line.id='result-turning-point';
    anchor.after(line);button.type='button';button.className='utility';button.id='result-highlight';
    button.textContent='Replay deciding exchange';button.onclick=open;line.append(' ',button);
  }
  function groupTitle(entry){
    const champ=entry.players.find(p=>p.seat===entry.winner);
    return !champ?'Draw':(champ.team?champ.team+' team':fighters[champ.kind].name)+' wins';
  }
  function groupCard(entry,modes,cardTime,portrait){
    const label=entry.reason==='time'?'Time expired':entry.reason==='sudden'?'Sudden Death':'Knockout';
    const body=entry.players.map(p=>{
      const seat=p.cpu?'CPU '+(p.slot+1):entry.mode==='online' && p.seat===entry.side?'You':'P'+(p.slot+1);
      return '<tr><th scope="row">'+(p.team || p.place)+'</th><td>'+seat+' · '+fighters[p.kind].name+'</td>'+
        '<td>'+p.kos+'</td><td>'+p.falls+'</td><td>'+p.score+'</td></tr>';
    }).join('');
    return '<h3 class="card-stage">'+modes[entry.mode]+' · '+window.FightRecords.stageTitle(entry.stage)+'</h3>'+
      '<p class="card-finish">'+groupTitle(entry)+' · '+label+' · '+cardTime(entry.frames)+'</p>'+
      '<table class="group-record" aria-label="Final standings"><thead><tr><th>'+(entry.players[0].team?'Team':'Place')+
      '</th><th>Fighter</th><th>KOs</th><th>Self-KOs</th><th>'+(entry.timed?'Points':'Stocks')+'</th></tr></thead><tbody>'+
      body+'</tbody></table><div class="dialog-actions"><button class="primary" data-do="card-back">Back to Fight Records</button></div>';
  }
  function recordList(records,recordModes,portrait,showDialog,focusId,sample){
    const rows=records.list();
    const buttons=rows.map(({id,entry})=>{
      const date=new Date(entry.time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      if(entry.group===1){
        const top=entry.players.find(p=>p.seat===entry.winner) || entry.players[0];
        const label=entry.players[0].team?'Team battle':entry.players.length>2?entry.players.length+' fighters':
          entry.players.map(p=>fighters[p.kind].name).join(' vs. ');
        return '<button data-record-id="'+id+'"><img alt="" src="'+portrait(top.kind,top.coat)+'"><span><strong>'+label+
          '</strong><small>'+recordModes[entry.mode]+(entry.timed?' · Time Battle':'')+' · '+window.FightRecords.stageTitle(entry.stage)+
          ' · '+date+'</small></span><b>'+groupTitle(entry)+'</b></button>';
      }
      const dogs=entry.card.players, winner=dogs[entry.winner];
      return '<button data-record-id="'+id+'"><img alt="" src="'+portrait(winner.kind,winner.coat)+'"><span><strong>'+
        (entry.card.relayTeams?'Pack Relay':fighters[dogs[0].kind].name+' vs. '+fighters[dogs[1].kind].name)+'</strong><small>'+recordModes[entry.mode]+
        (entry.card.points?' · Time Battle':'')+(entry.round?' · Game '+entry.round:'')+' · '+window.DogFight.arenas[entry.stage].name+' · '+date+'</small></span><b>'+
        (entry.card.relayTeams?(entry.winner===0?'P1':entry.mode==='solo'?'CPU':'P2')+'’s pack':fighters[winner.kind].name)+' wins</b></button>';
    }).join('');
    showDialog('records','Fight Records',rows.length?
      '<p>Last '+window.FightRecords.limit+' completed fights on this device.</p><div class="saved-games">'+buttons+'</div>'+
      (rows.some(r=>records.transient.has(r.id))?'<p>Storage is unavailable. Recent games are kept in this tab.</p>':''):
      '<p>Finish a fight to see its KOs and stats here.</p>'+
      '<div class="dialog-actions"><button class="primary" data-do="record-solo">Play a solo fight</button></div>');
    const demo=document.createElement('button');demo.type='button';demo.className='utility';
    demo.id='record-example';demo.textContent='Study a sample replay';demo.onclick=sample;
    const timing=demo.cloneNode(false);timing.id='record-smash';timing.textContent='Study smash timing';
    timing.onclick=()=>sample('smash');
    document.getElementById('dialog-body').append(demo,timing);
    if(focusId==='smash'){timing.focus({preventScroll:true});return;}
    if(focusId==='sample'){demo.focus({preventScroll:true});return;}
    (Array.from(document.querySelectorAll('[data-record-id]')).find(b=>b.dataset.recordId===focusId) ||
      document.querySelector('[data-record-id],[data-do=record-solo]')).focus({preventScroll:true});
  }
  function cardHTML({games,index,mode,side,form,set,archived,clips,inRoom,recordModes,stageName,cardTime,tenth,portrait,stockLabel,backLabel}) {
    const game=games[index],card=game.card;
    const {players, losses, frames, reason} = card;
    const slot = i => i===1 && ['solo','school','cup'].includes(mode) ? 'CPU' : 'P'+(i+1);
    const heading=i=>slot(i)+(mode==='online' && i===side?' · YOU':'');
    const name = i => card.relayTeams?card.relayTeams[i].map(kind=>fighters[kind].name).join(' / '):fighters[players[i].kind].name;
    const headings = players.map((p,i) => '<th scope="col"><img alt="" src="' + portrait(p.kind,p.coat) +
      '"><small>' + heading(i) + '</small>' + name(i) + '</th>').join('');
    const row = (label, value) => '<tr><th scope="row">' + label + '</th>' +
      players.map((p,i) => '<td>' + value(p,i) + '</td>').join('') + '</tr>';
    const relayRows=card.relayTeams?['Lead','Second','Anchor'].map((label,k)=>row(label+' damage',(p,i)=>
      fighters[card.relayTeams[i][k]].name+' · '+(k>card.relayTeams[i].indexOf(p.kind)?'On bench':tenth(card.relayDamage[i][k])+'%'))).join(''):'';
    const stats = (card.stockCount?row('Starting stocks',()=>card.stockCount):'') + (card.handicap?row('Starting damage',(_,i)=>card.handicap[i]+'%'):'') + row('Damage dealt', p => tenth(p.damage) + '%') + relayRows + row('Hits landed', p => p.hits) +
      row('Hits blocked', p => p.blocks) + row('Parries', p => p.parries) + row('Shield breaks suffered',p=>p.shieldBreaks) +
      row('Landing techs',p=>p.techs) + row('Knockdowns taken',p=>p.knockdowns) +
      (card.points?(card.openingPoints?row('Opening points',(_,i)=>card.openingPoints[i]):'')+row('Regulation points',(_,i)=>card.points[i])+row('Credited KOs',(_,i)=>losses.filter(l=>l.slot!==i && l.credited).length)+
        row('Falls',(_,i)=>losses.filter(l=>l.slot===i && !l.suddenRound).length):row('Stocks lost', (_,i) => losses.filter(loss => loss.slot === i).length));
    const timeline = losses.map((loss,n) => {
      const clip=clips.find(c=>n>=c.first && n<c.first+c.losses.length);
      const hit = loss.lastHit, id = hit?.id;
      const move = (moves[id] || specials[id] || smashes[id] || pummels[id] || throws[id])?.label;
      const last = hit ? 'Last hit at ' + cardTime(hit.frame) + ' · ' + (move || (id === 'ball' ? 'Tennis ball' : 'Hit')) :
        (loss.points?'No hits since respawn':'No hits taken this stock');
      return '<li><time>' + cardTime(loss.frame) + '</time><div><strong>' + slot(loss.slot) + ' ' + (card.relayTeams?fighters[loss.kind].name:name(loss.slot)) +
        ' out at ' + tenth(loss.damage) + '%</strong><span>' +
        (loss.suddenRound ? 'Sudden Death ' + loss.suddenRound + ' · ' : '') +
        (loss.zone ? loss.zone + ' blast line · ' : '') + (loss.points?(loss.credited?'KO for '+name(1-loss.slot):'Self-destruct')+
          ' · P1 '+loss.points[0]+' / P2 '+loss.points[1]:stockLabel(loss.remaining)+' left')+'</span><span>' + last + '</span>'+
          (clip?'<button class="utility" data-card-ko="'+clip.first+'" data-ko-slot="'+loss.slot+'" aria-label="Replay P'+(loss.slot+1)+' knockout at '+cardTime(loss.frame)+'">Replay KO</button>':'')+'</div></li>';
    }).join('');
    const tabs = games.length > 1 ? '<nav class="card-games" aria-label="Game stats">' + games.map((g,i) =>
      '<button class="utility" data-card-game="' + i + '" aria-pressed="' + (i === index) + '">Game ' + (i+1) + '</button>'
    ).join('') + '</nav>' : '';
    const tips=(mode==='local'?[0,1]:[side]).map(i=>{
      const tip=window.FightRecords.coaching(game.card,i);
      const mark=Object.keys(defenseStats).find(type=>card.players[i][defenseStats[type]]>0);
      if(!tip && !mark)return '';
      return '<div class="record-tip"><strong>'+heading(i)+' · '+name(i)+'</strong>'+(tip?'<p>'+tip.why+'</p>':'')+
        (mark?'<button type="button" hidden class="utility" data-study-slot="'+i+'" data-study-type="'+mark+'">Review '+name(i)+'’s '+defenseNames[mark].toLowerCase()+'</button>':'')+(!tip?'':
        (inRoom?'<small>'+tip.label+' · Available from Fight Records after leaving the room.</small>':
          '<button class="utility" data-record-drill="'+i+'">'+tip.label+'</button>'))+'</div>';
    }).join('');
    return tabs + (archived && isRematch(archived)?'<button class="utility" data-do="rematch-film">Compare my rematch</button>':'')+'<h3 class="card-stage">' +
      (set ? 'Game ' + (index+1) + ' · ' : archived ? recordModes[mode]+' · ' : '') + stageName(game.stage,form) + '</h3><p class="card-finish">' +
      slot(game.winner) + (card.relayTeams?'’s pack':' '+name(game.winner)) + ' wins · ' +
      (reason === 'time' ? 'Time expired' : reason === 'sudden' ? 'Sudden Death' : 'Knockout') + ' · ' + cardTime(frames) + '</p>' +
      '<table class="card-stats" aria-label="Fighter stats"><thead><tr><td></td>' + headings +
      '</tr></thead><tbody>' + stats + '</tbody></table>'+
      (tips?'<h3 class="card-timeline-title">Corner practice</h3>'+tips:'')+'<h3 class="card-timeline-title">'+(card.points?'Scoring timeline':'Stock timeline')+'</h3>' +
      (timeline ? '<ol class="card-timeline">' + timeline + '</ol>' : card.points?'<p>No falls during regulation.</p>':'<p>Both fighters kept all their stocks.</p>') +
      '<div class="dialog-actions"><button class="primary" data-do="card-back">'+(backLabel || (archived?'Back to Fight Records':'Back to results'))+'</button></div>';
  }
  // Overlapping knockout windows share checkpoints. Store each block once per game.
  function pack(tape) {
    const blocks=new Map();
    function span(t) {
      for(const b of t.blocks) {
        if ((blocks.get(b.start)?.inputs.length ?? -1)>=b.inputs.length) continue;
        const {emit,random,...state}=b.battle;
        blocks.set(b.start,{state,seed:random.state,inputs:b.inputs});
      }
      const result={start:t.blocks[0].start,count:t.count};
      if(t.from!==undefined)result.from=t.from;
      return result;
    }
    const knockouts=tape.knockouts.map(c=>{
      const result={...span(c.tape),first:c.first,losses:c.losses.length};
      if(c.returnTape?.length)result.follow=span(c.returnTape);
      return result;
    });
    const film=tape.fullMatch();
    return {catalog:{version:1,knockouts,finish:span(tape),whole:!!film},blocks,film};
  }
  class MatchFilm {
    constructor(data){
      const {count,parts,falls}=data;
      if(!Number.isSafeInteger(count) || count<=0 || !Array.isArray(parts) || parts.length!==Math.ceil(count/120) ||
        !Array.isArray(falls))throw Error('Incomplete match replay');
      if(falls.some(f=>!Number.isSafeInteger(f?.at) || f.at<1 || f.at>count || !Array.isArray(f.slots) ||
        !f.slots.length || f.slots.some(slot=>slot!==0 && slot!==1)))throw Error('Invalid knockout timeline');
      for(const [i,part] of parts.entries()){
        const limit=Math.min(120,count-i*120);
        if(!part || !Array.isArray(part.runs) || part.runs[0]?.[0]!==0 ||
          (i%3===0 && (!['solo','local'].includes(part.state?.mode) || !Number.isInteger(part.seed))))throw Error('Missing replay checkpoint');
        let last=-1;
        for(const run of part.runs){
          if(!Array.isArray(run) || !Number.isInteger(run[0]) || run[0]<=last || run[0]>=limit || !run[1] || !run[2])
            throw Error('Invalid recorded controls');
          last=run[0];
        }
      }
      this.data=data;this.length=count;
    }
    inputAt(tick,slot){
      if(tick<0 || tick>=this.length)return window.DogFight.idleInput;
      const runs=this.data.parts[Math.floor(tick/120)].runs;
      return runs.findLast(r=>r[0]<=tick%120)[slot+1];
    }
    playback(target=0,emit=()=>{}){
      const stop=Math.max(0,Math.min(this.length,Math.trunc(target)));
      const checkpoint=Math.floor(Math.min(stop,this.length-1)/360)*3;
      const {parts}=this.data,part=parts[checkpoint],length=this.length;
      const battle=Object.assign(Object.create(Battle.prototype),structuredClone(part.state));
      battle.random=seededRandom(0);battle.random.state=part.seed;battle.emit=()=>{};
      let run=0;
      const player={frame:checkpoint*120,length,battle,step(record,first,second){
        if(this.frame>=length)return false;
        const at=this.frame%120,runs=parts[Math.floor(this.frame/120)].runs;
        if(!at)run=0;
        else if(runs[run+1]?.[0]===at)run++;
        const a=first ?? runs[run][1], b=second ?? runs[run][2];
        if(record)record.record(battle,a,b);
        battle.step(1/60,a,b);this.frame++;return true;
      }};
      while(player.frame<stop)player.step();
      battle.emit=emit;return player;
    }
    // Counters in the six-second checkpoints let older recordings locate events
    // without storing a second timeline or scanning quiet stretches of the fight.
    async defenses(card,active=()=>true){
      if(this.defenseMarks)return this.defenseMarks;
      const marks=[],parts=this.data.parts;
      let slice=performance.now();
      for(let start=0;start<this.length;start+=360){
        if(!active())return null;
        const before=parts[start/120].state.matchCard?.players;
        const after=(parts[start/120+3]?.state.matchCard || card)?.players;
        if(before && after && !before.some((p,i)=>Object.values(defenseStats).some(key=>p[key]!==after[i][key])))continue;
        const player=this.playback(start,(type,e)=>{
          if(!Object.hasOwn(defenseStats,type))return;
          marks.push({type,frame:player.frame+1,slot:e.f.index,dog:e.f.stats.name,dir:e.dir || 0,roll:e.type==='techRoll'});
        });
        const stop=Math.min(start+360,this.length);
        while(player.frame<stop){
          player.step();
          if(performance.now()-slice>6){
            await new Promise(resolve=>setTimeout(resolve,0));
            if(!active())return null;
            slice=performance.now();
          }
        }
      }
      return this.defenseMarks=marks;
    }
    exchange(frame,length=240){
      const player=this.playback(frame),tape=new FinishTape();
      for(let i=0;i<length && player.frame<player.length;i++)player.step(tape);
      return {tape,result:player.battle};
    }
  }
  function restore(span,blocks) {
    const tape=new FinishTape();
    tape.count=span.count;
    if(span.from!==undefined){
      if(!Number.isSafeInteger(span.from) || span.from<span.start || span.from>=span.start+120 ||
          span.from>=span.count || span.count-span.from>240)throw Error('Invalid stock return');
      tape.from=span.from;
    }
    if(!Number.isSafeInteger(tape.count) || !Number.isSafeInteger(span.start) || span.start<0 || span.start%120 ||
        tape.count<=span.start || tape.count-span.start>360 || blocks.length!==Math.ceil((tape.count-span.start)/120))
      throw Error('Invalid replay window');
    tape.blocks=blocks.map((b,i)=>{
      const start=span.start+120*i, length=Math.min(120,tape.count-start);
      if(!b || !Number.isInteger(b.seed) || !['solo','local'].includes(b.state?.mode) ||
          !Array.isArray(b.inputs) || b.inputs.length<length)throw Error('Incomplete replay');
      const battle=Object.assign(Object.create(Battle.prototype),b.state);
      battle.emit=()=>{}; battle.random=seededRandom(0); battle.random.state=b.seed;
      return {start,battle,inputs:b.inputs.slice(0,length)};
    });
    return tape;
  }
  function resumeTape(packed,losses,returning){
    if(!packed)return new FinishTape(true);
    const {catalog,blocks}=packed;
    const read=span=>{
      const length=Math.ceil((span.count-span.start)/120);
      if(!Number.isInteger(length) || length<1 || length>3)throw Error('Invalid saved replay');
      return restore(span,Array.from({length},(_,i)=>blocks.get(span.start+120*i)));
    };
    const tape=read(catalog.finish);
    if(catalog.whole && packed.film?.count===tape.count){
      try{
        const film=new MatchFilm(packed.film);
        tape.reel=film.data.parts.slice(0,tape.blocks[0].start/120);
        tape.fallFrames=film.data.falls.slice();
      }catch{/* An unavailable film should not cost the player their suspended fight. */}
    }
    tape.observedLosses=losses.length;
    tape.knockouts=catalog.knockouts.map(span=>{
      const clip={first:span.first,losses:losses.slice(span.first,span.first+span.losses),tape:read(span)};
      if(span.follow)clip.returnTape=read(span.follow);
      if(span.first===returning){
        const follow=clip.returnTape || new FinishTape();
        if(!clip.returnTape)follow.from=follow.count=tape.count;
        // The next recorded input extends the live block already in this return.
        follow.blocks=follow.blocks.map(b=>tape.blocks.find(live=>live.start===b.start) || b);
        tape.returning=clip.returnTape=follow;
      }
      return clip;
    });
    return tape;
  }
  const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  async function database() {
    const opening=indexedDB.open('dog-fight-3.replays',1);
    opening.onupgradeneeded=()=>{for(const name of ['games','blocks'])opening.result.createObjectStore(name);};
    const db=await request(opening); db.onversionchange=()=>db.close(); return db;
  }
  async function save(id,tape) {
    const {catalog,blocks,film}=pack(tape),db=await database();
    async function write(whole){
      const tx=db.transaction(['games','blocks'],'readwrite'),games=tx.objectStore('games'),data=tx.objectStore('blocks');
      const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error || Error('Save cancelled'));});
      try{
        games.put({...catalog,whole},id);
        if(whole)data.put(film,[id,-1]);
        for(const [n,b] of blocks)data.put(b,[id,n]);
        let keep=window.FightRecords.limit;
        games.openKeyCursor(null,'prev').onsuccess=e=>{
          const c=e.target.result;
          if(!c)return;
          if(keep--<=0){
            games.delete(c.key);
            data.delete(IDBKeyRange.bound([c.key,-1],[c.key,Number.MAX_SAFE_INTEGER]));
          }
          c.continue();
        };
      }catch(e){tx.abort();await done.catch(()=>{});throw e;}
      await done;
    }
    try{
      try{await write(!!film);}catch(error){if(!film || error.name!=='QuotaExceededError')throw error;await write(false);}
    }finally{db.close();}
  }
  async function catalog(id) {
    const db=await database();
    try{
      const c=await request(db.transaction('games').objectStore('games').get(id));
      return c?.version===1 && c.finish && Array.isArray(c.knockouts)?c:null;
    }finally{db.close();}
  }
  async function read(id,span) {
    const db=await database();
    try{
      const range=IDBKeyRange.bound([id,span.start],[id,span.count-1]);
      const blocks=await request(db.transaction('blocks').objectStore('blocks').getAll(range,4));
      return restore(span,blocks);
    }finally{db.close();}
  }
  // A seek uses the closest checkpoint. A linear replay must agree with
  // those checkpoints too, even for a fight saved before a balance change.
  function sameLoss(a,b){
    return a && b && a.frame===b.frame && a.slot===b.slot && a.zone===b.zone &&
      a.damage===b.damage && a.remaining===b.remaining && a.suddenRound===b.suddenRound &&
      a.credited===b.credited && a.lastHit?.id===b.lastHit?.id && a.lastHit?.frame===b.lastHit?.frame &&
      a.kind===b.kind && a.coat===b.coat && a.points?.[0]===b.points?.[0] && a.points?.[1]===b.points?.[1];
  }
  function sameCard(a,b){
    return a && b && a.frames===b.frames && a.reason===b.reason && a.losses.length===b.losses.length &&
      a.losses.every((loss,i)=>sameLoss(loss,b.losses[i])) &&
      a.players.length===b.players.length && a.players.every((p,i)=>a.points?.[i]===b.points?.[i] &&
        ['kind','coat','damage','hits','blocks','parries','techs','knockdowns','shieldBreaks'].every(k=>p[k]===b.players[i][k])) &&
      JSON.stringify(a.relayDamage)===JSON.stringify(b.relayDamage);
  }
  function matchesFinish(battle,entry){
    return battle.stage===entry.stage && battle.form===entry.form && battle.end===entry.winner &&
      sameCard(battle.matchCard,entry.card);
  }
  class ChangedReplay extends Error {}
  const replayNotice=error=>error instanceof ChangedReplay?
    'The replay no longer matches this scorecard. Your stats are safe.':
    'This replay could not be opened. Your match stats are still available.';
  async function verifyFilm(film,entry,active=()=>true){
    const player=film.playback(0),battle=player.battle,{parts,falls}=film.data;
    let next=0,seen=battle.matchCard.losses.length,deadline=performance.now()+5;
    const mismatch=()=>{throw new ChangedReplay('Replay differs from its scorecard');};
    while(player.frame<film.length){
      player.step();
      const n=battle.matchCard.losses.length;
      if(n>seen){
        const mark=falls[next++];
        if(mark?.at!==player.frame || mark.first!==seen || mark.slots.length!==n-seen ||
          mark.slots.some((slot,i)=>battle.matchCard.losses[seen+i].slot!==slot))mismatch();
        seen=n;
      }
      if(player.frame%360===0 && player.frame<film.length){
        const checkpoint=parts[player.frame/120].state;
        if(!sameCard(battle.matchCard,checkpoint.matchCard) ||
          battle.dogs.some((f,i)=>['kind','stocks','damage','x','y','vx','vy'].some(k=>f[k]!==checkpoint.dogs[i][k])))mismatch();
      }
      if(player.frame%16===0 && performance.now()>=deadline){
        if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
        else await new Promise(resolve=>setTimeout(resolve,0));
        if(!active())throw Error('Closed scorecard');
        deadline=performance.now()+5;
      }
    }
    if(next!==falls.length || !matchesFinish(battle,entry))mismatch();
    return film;
  }
  async function readClip(id,entry,span,finish,withReturn=true){
    const tape=await read(id,span),result=tape.playback(tape.length).battle;
    const losses=finish?[]:entry.card.losses.slice(span.first,span.first+span.losses);
    if(result.stage!==entry.stage || result.form!==entry.form ||
      (finish ? !matchesFinish(result,entry) :
        !losses.length || !losses.every((l,i)=>{
          const actual=result.matchCard.losses[span.first+i];
          return sameLoss(actual,l);
        })))throw new ChangedReplay('Replay differs from its scorecard');
    const clip={tape,first:span.first,losses};
    if(withReturn && span.follow && span.follow.from===span.count){
      try{clip.returnTape=await read(id,span.follow);}catch{/* The knockout is still playable. */}
    }
    return {clip,result};
  }
  async function wholeFilm(id,entry,active){
    const db=await database();let data;
    try{data=await request(db.transaction('blocks').objectStore('blocks').get([id,-1]));}finally{db.close();}
    return verifyFilm(new MatchFilm(data),entry,active);
  }
  const schoolPair=e=>e?.mode==='school' && e.stage==='picnic' && e.form==='original' &&
    e.card.players[0].kind==='pip' && e.card.players[1].kind==='brisket';
  const isRematch=e=>schoolPair(e) && /^\d{16}-[0-9a-f]{16}$/.test(e.rematch?.previous) &&
    ['return','guard','jab','stock'].includes(e.rematch.skill);
  async function firstFall(id,entry,pending){
    if(!entry?.replay || !entry.card.losses.length)return null;
    await pending;
    const c=await catalog(id),span=c?.knockouts.find(s=>s.first===0);
    return span?(await readClip(id,entry,span,false,false)).clip.tape:null;
  }
  class RematchFilm{
    constructor(before,after,clips,exchange){
      this.before=before;this.after=after;this.clips=clips;this.exchange=exchange;
      this.skill=after?.rematch?.skill;
    }
    attempt(tape,emit){
      const target=new window.FightSchool.Corner(this.skill).target;
      const player=tape.playback(0,(name,e)=>{target.contact(name,e,player.battle);emit(name,e);},0);
      target.step(player.battle);
      const step=player.step.bind(player);
      player.target=target;
      player.step=input=>{const moved=step(input);target.step(player.battle);return moved;};
      return player;
    }
    actions(){
      return '<div class="dialog-actions"><button class="primary" data-do="trial-retry">Try the target again</button>'+
        '<button class="utility" data-do="trial-results">Back to rematch film</button></div>';
    }
    report(player,showDialog){
      const met=player.target.doneAt!==null;
      showDialog('finish-comparison',met?'Target met again':'Target still to practice','<p>'+player.target.line+'</p>'+this.actions(),false);
      document.querySelector('[data-do=trial-retry]').focus();
    }
    panel(ui=this.ui){
      this.ui=ui;const {showDialog,back,trial,archived}=ui;
      if(!this.after){
        showDialog('finish-rematch','Rematch film','<p>This fight has left Fight Records.</p><button class="primary" id="rematch-film-back">Back</button>');
        document.getElementById('rematch-film-back').onclick=back;return;
      }
      const target=new window.FightSchool.Corner(this.skill).target,at=this.after.rematch.frame;
      const entries=[this.before,this.after],labels=['Earlier loss','Rematch'];
      const row=(title,read)=>'<tr><th scope="row">'+title+'</th>'+entries.map(e=>'<td>'+(e?read(e):'—')+'</td>').join('')+'</tr>';
      const firstKO=e=>{
        const losses=e.card.losses,first=losses[0];if(!first)return 'No knockout';
        return (losses[1]?.frame===first.frame?'Both dogs':first.slot===0?'Pip':'Brisket')+' out · '+replayTime(first.frame);
      };
      const stats=row('Winner',e=>e.winner?'Brisket':'Pip')+row('Brisket stocks taken',e=>e.card.losses.filter(l=>l.slot===1 && !l.suddenRound).length)+
        row('First knockout',firstKO)+row('Pip hits landed',e=>e.card.players[0].hits)+row('Pip blocks and parries',e=>e.card.players[0].blocks+e.card.players[0].parries);
      showDialog('finish-rematch','Compare my rematch','<p><strong>Rematch target</strong> · '+target.line+'</p><p>'+
        (at===null?'Still to practice.':'Target met at '+replayTime(at)+'.')+'</p>'+
        '<table class="finish-comparison"><thead><tr><th>Picnic Table</th><th>Earlier loss</th><th>Rematch</th></tr></thead><tbody>'+stats+'</tbody></table>'+
        (!this.before?'<p>The earlier scorecard has left Fight Records.</p>':'')+
        '<div id="rematch-rink"></div><div class="dialog-actions">'+(this.exchange?'<button class="utility" id="rematch-target-film">Watch my target</button>'+
          '<button class="utility" id="rematch-takeover">Try my target again</button>':'')+
        '<button class="utility" id="rematch-film-back">'+(archived?'Back to match stats':'Back to results')+'</button></div>');
      const el=id=>document.getElementById(id);
      el('rematch-film-back').onclick=back;
      const rink=el('rematch-rink');
      const kos=()=>this.player(rink,this.clips.map((t,i)=>t && {t,at:t.length,label:labels[i]}).filter(Boolean),false);
      kos();
      if(this.exchange){
        el('rematch-target-film').onclick=e=>{
          this.targetView=!this.targetView;
          if(this.targetView)this.player(rink,[{t:this.exchange.tape,at:this.exchange.at,label:'Target met'}],true);else kos();
          e.currentTarget.textContent=this.targetView?'Compare first knockouts':'Watch my target';
        };
        if(this.targetView){this.targetView=false;el('rematch-target-film').click();}
        el('rematch-takeover').onclick=()=>trial(0,0,{schoolFilm:this,from:archived?'archive':'result',slot:0,
          clip:{tape:this.exchange.tape,losses:[]},result:this.exchange.result,finish:true});
      }
      (el('rematch-play') || el('rematch-film-back')).focus({preventScroll:true});
    }
    player(root,clips,target){
      pairedFilm(root,clips,target?'Target':'First knockout',target?clips[0].t.length-clips[0].at:0);
    }
  }
  function pairedFilm(root,clips,heading,last,slot){
    if(!clips.length){root.innerHTML='<p>No opening knockout footage is available for these fights.</p>';return;}
    root.innerHTML='<div class="stock-films">'+clips.map(c=>'<figure><figcaption><strong>'+c.label+
      '</strong><span></span></figcaption><canvas width="480" height="270" role="img" aria-label="'+c.label+' replay"></canvas></figure>').join('')+
      '</div><label><output></output><input type="range" step="1" aria-label="Frames from '+heading.toLowerCase()+'"></label>'+
      '<div class="dialog-actions"><button class="primary" id="rematch-play">Play · ½ speed</button><button class="utility" id="rematch-mark">Go to '+heading.toLowerCase()+'</button>'+
      '<button class="utility" id="rematch-step">Step one frame</button></div>';
    const seek=root.querySelector('input'),out=root.querySelector('output'),play=root.querySelector('#rematch-play'),step=root.querySelector('#rematch-step');
    const first=-Math.min(90,...clips.map(c=>c.at));
    const lanes=clips.map((c,i)=>({...c,canvas:root.querySelectorAll('canvas')[i],caption:root.querySelectorAll('figcaption span')[i]}));
    let now=first,raf=0,prior=null,carry=0,running=false;
    seek.min=first;seek.max=last;
    function stop(){cancelAnimationFrame(raf);raf=0;running=false;prior=null;carry=0;}
    function paint(dt){
      for(const lane of lanes){
        const b=lane.replay.battle;lane.view.draw(lane.canvas,b,dt,b.time);
        const dog=b.dogs[slot];
        lane.caption.textContent=dog?dog.stocks+' stocks · '+Math.round(dog.damage)+'%':b.dogs.map(f=>f.stats.name+' '+Math.round(f.damage)+'%').join(' / ');
      }
      const label=now===0?heading:Math.abs(now)+' frames '+(now<0?'before ':'after ')+heading.toLowerCase();
      out.textContent=label;seek.value=now;seek.setAttribute('aria-valuetext',label);
      play.textContent=running?'Pause':now===last?'Watch again · ½ speed':'Play · ½ speed';step.disabled=now===last;
    }
    function jump(offset){
      stop();now=offset;
      for(const l of lanes){
        l.view=new window.DogFightView.FightView();l.view.shakeEnabled=false;
        const target=l.at+now;
        l.replay=l.t.playback(Math.max(0,target-1),(name,e)=>l.view.event(name,e));
        if(target>0)l.replay.step();
      }
      paint(0);
    }
    function advance(){for(const l of lanes)l.replay.step();now++;}
    function tick(stamp){
      if(!play.isConnected || !play.closest('dialog')?.open)return stop();
      if(!document.hidden && prior!==null)carry+=Math.min(100,stamp-prior)*.03;
      prior=document.hidden?null:stamp;let steps=0;
      while(carry>=1 && now<last){advance();carry--;steps++;}
      if(now===last)stop();if(steps)paint(steps/60);if(running)raf=requestAnimationFrame(tick);
    }
    play.onclick=()=>{if(running)stop();else{if(now===last)jump(first);running=true;raf=requestAnimationFrame(tick);}paint(0);};
    root.querySelector('#rematch-mark').onclick=()=>jump(0);
    seek.oninput=()=>jump(Number(seek.value));step.onclick=()=>{stop();advance();paint(1/60);};jump(first);
  }
  async function rematchStudy(book,id,live,pending){
    const after=book.get(id);
    if(!isRematch(after))return new RematchFilm(null,null,[],null);
    const {previous,frame}=after.rematch,prior=book.get(previous),before=schoolPair(prior) && prior.winner===1?prior:null;
    const validFrame=Number.isSafeInteger(frame) && frame>0;
    const [oldKO,newKO,film]=await Promise.all([
      firstFall(previous,before,pending.get(previous)).catch(()=>null),
      live?live.knockouts.find(c=>c.first===0)?.tape:firstFall(id,after,pending.get(id)).catch(()=>null),
      !validFrame?null:live?.reel?new MatchFilm(live.fullMatch()):wholeFilm(id,after).catch(()=>null)
    ]);
    let exchange=null;
    if(film && frame<=film.length){
      const start=Math.max(0,frame-90);
      exchange={...film.exchange(start,frame-start+60),at:frame-start};
    }
    return new RematchFilm(before,after,[oldKO,newKO],exchange);
  }
  async function schoolKnockout(id,entry,lesson){
    const i=window.FightSchool.reviewLoss(entry,lesson);
    if(i<0)return null;
    const c=await catalog(id),span=c?.knockouts.find(s=>s.first<=i && i<s.first+s.losses);
    if(!span)return null;
    const {clip,result}=await readClip(id,entry,span,false,false);
    const mark=window.FinishTools.analyze(clip.tape,0).escape;
    return {from:'lesson',slot:0,result,stock:new StockRetry(clip.tape,null,0,mark)};
  }
  const seconds=frames=>(frames/60).toFixed(1)+' s';
  function koList(clips,from,focus,{showDialog,back,label,open,fight}){
    const choices=clips.map(c=>'<div class="dialog-actions"><button type="button" class="utility" data-ko="'+c.first+'">'+label(c)+'</button>'+
      (fight && c.returnTape?.length?'<button type="button" class="utility" data-return-fight="'+c.first+'" aria-label="Fight from the return after '+label(c)+'">Fight from this return</button>':'')+'</div>').join('');
    showDialog('ko-replays','KO replays','<p>Choose a knockout to watch or play it from either side.</p>'+
      '<div class="option-list">'+choices+'</div><div class="dialog-actions"><button class="utility" id="ko-list-back">'+
      (from==='pause'?'Back to pause':'Back to results')+'</button></div>');
    const root=document.getElementById('dialog-body'), cancel=root.querySelector('#ko-list-back');
    for(const b of root.querySelectorAll('[data-ko]'))b.onclick=()=>open(clips.find(c=>c.first===Number(b.dataset.ko)));
    for(const b of root.querySelectorAll('[data-return-fight]'))b.onclick=()=>fight(clips.find(c=>c.first===Number(b.dataset.returnFight)));
    cancel.onclick=back;
    (root.querySelector('[data-ko="'+(focus ?? clips[0]?.first)+'"]') || cancel).focus();
  }
  class StockRetry {
    constructor(film,fall,slot=0,takeover=null){
      this.film=film;this.slot=slot;this.takeover=takeover;
      this.start=takeover?takeover.frame:film.data.falls.findLast(k=>k.at<fall.at && k.slots.includes(slot))?.at || 0;
      this.end=takeover?film.length:fall.at;
      this.original=film.playback(this.end).battle;
      const losses=this.original.matchCard.losses.filter(l=>l.slot===slot);
      this.number=losses.length;this.loss=losses.at(-1);
    }
    attempt(emit,from=this.start){
      const start=Math.max(this.start,Math.min(this.end-1,Math.trunc(from)));
      const film=this.film,slot=this.slot,clip=!!this.takeover,replay=film.playback(start,emit,clip?slot:null),battle=replay.battle;
      const take=new FinishTape();
      const damage=battle.matchCard.players[slot].damage,end=this.end;
      let seen=battle.matchCard.losses.length,stable=0;
      return {battle,take,start,frame:start,length:end+180,outcome:null,openingDamage:damage,
        step(input=window.DogFight.idleInput,partner){
          if(this.outcome)return false;
          const a=slot===0?input:partner, b=slot===1?input:partner;
          // After the recording ends, the absent opponent releases their controls.
          if(clip || !replay.step(take,a,b)){
            const other=partner ?? (clip?film.inputAt(film.count-film.length+this.frame,1-slot):window.DogFight.idleInput);
            const first=slot===0?input:other,second=slot===1?input:other;
            take.record(battle,first,second);battle.step(1/60,first,second);
          }
          this.frame++;
          const dog=battle.dogs[slot];
          const safe=dog.ground>=0 && !dog.stockLift && !dog.respawning && !dog.ledge && !dog.grip &&
            !dog.tumble && !dog.stun && !dog.floorAction && !dog.impactLag;
          stable=safe?stable+1:0;
          const losses=battle.matchCard.losses;
          if(losses.length>seen && losses.slice(seen).some(l=>l.slot===slot))this.outcome='lost';
          else if(battle.suddenDeath || battle.end!==null)this.outcome=battle.end===slot?'won':'ended';
          else if(this.frame>=end && stable>=12)this.outcome='saved';
          else if(this.frame>=this.length)this.outcome='unsettled';
          seen=losses.length;
          return true;
        }};
    }
    sheet({showDialog,back,play,shake,sample}){
      const begin=this.film.playback(this.start).battle,hero=begin.dogs[this.slot],rival=begin.dogs[1-this.slot],loss=this.loss;
      const versus=begin.mode==='local';
      const id=loss.lastHit?.id, move=(moves[id] || throws[id] || smashes[id] || specials[id] || pummels[id])?.label;
      showDialog('finish-stock','Retry '+(versus?'P'+(this.slot+1)+'’s ':'')+'stock '+this.number,
        '<p>'+(loss.kind?window.DogFight.fighters[loss.kind].name:hero.stats.name)+' lost this stock at '+Math.round(loss.damage)+'% through the '+loss.zone+' blast line.'+
        (move?' The last hit was '+move+'.':'')+'</p><p>Start '+(this.takeover?'at the marked moment':hero.stockLift?'on the respawn lift':begin.matchFrames?'from the recorded position':'at GO')+
        ' against '+rival.stats.name+' at '+Math.round(rival.damage)+'%. Keep your stock and regain your footing through '+
        seconds(this.end-this.start)+', or win the match first.</p>'+
        (versus?'<p>Use P1 controls for '+hero.stats.name+' against the recorded inputs. Choose Play together to use both original seats.</p>':'')+
        (sample?'<p>Brisket opens with Bear Hug. Try Shield + Right as play starts to roll past his paws.</p>':'')+
        '<canvas id="clip-arena" width="640" height="360" role="img" aria-label="Opening position for this stock"></canvas>'+
        '<p id="stock-caption" class="clip-caption" role="status">'+(this.takeover?this.takeover.label:'Opening position')+'</p>'+
        '<div class="dialog-actions"><button class="primary" id="stock-try">'+(this.takeover?'Take over as '+hero.stats.name:versus?'Face the recording':'Play this stock')+'</button>'+
        (versus?'<button class="utility" id="stock-together">Play together</button>':'')+
        '<button class="utility" id="stock-watch">Watch the knockout</button><button class="utility" id="stock-back">Back</button></div>');
      const el=id=>document.getElementById(id), canvas=el('clip-arena'),caption=el('stock-caption');
      const view=new window.DogFightView.FightView();view.shakeEnabled=shake;
      view.draw(canvas,begin,0,begin.time);
      let raf=0;
      el('stock-watch').onclick=()=>{
        cancelAnimationFrame(raf);
        const camera=new window.DogFightView.FightView();camera.shakeEnabled=shake;
        const replay=this.film.playback(this.takeover?this.start:Math.max(this.start,this.end-120),(name,e)=>camera.event(name,e));
        canvas.setAttribute('aria-label','Original knockout replay');caption.textContent='Your knockout · half speed';
        let last=null,carry=0;
        const tick=now=>{
          if(!canvas.isConnected || !canvas.closest('dialog')?.open)return;
          if(last!==null && !document.hidden)carry+=Math.min(100,now-last)*.03;
          last=now;let frames=0;
          while(carry>=1 && replay.frame<this.end){replay.step();carry--;frames++;}
          camera.draw(canvas,replay.battle,frames/60,replay.battle.time);
          if(replay.frame<this.end)raf=requestAnimationFrame(tick);
          else caption.textContent='Recorded knockout · '+loss.zone+' blast line';
        };
        raf=requestAnimationFrame(tick);
      };
      el('stock-back').onclick=()=>{cancelAnimationFrame(raf);back();};
      el('stock-try').onclick=()=>{cancelAnimationFrame(raf);play(false);};
      if(versus)el('stock-together').onclick=()=>{cancelAnimationFrame(raf);play(true);};
      el('stock-try').focus({preventScroll:true});
    }
    comparison(player){
      const original=this.original,elapsed=player.frame-player.start;
      const title={lost:'Stock lost',saved:'Stock saved!',won:'Match won!',ended:'Regulation ended',unsettled:'Still fighting for a landing'}[player.outcome];
      const text={lost:'Your dog crossed the blast line.',saved:'You stayed onstage past the original knockout.',
        won:'You won the match on this stock.',ended:'The clock expired during the attempt.',
        unsettled:'You passed the original knockout but were still in danger three seconds later.'}[player.outcome];
      const damage=b=>Math.round((b.matchCard.players[this.slot].damage-player.openingDamage)*10)/10+'%';
      return {title,html:'<p>'+text+'</p><table class="finish-comparison"><thead><tr><th>Stock '+this.number+'</th>'+
        '<th>Original</th><th>This attempt</th></tr></thead><tbody><tr><th>Time played</th><td>'+seconds(this.end-player.start)+
        '</td><td>'+seconds(elapsed)+'</td></tr><tr><th>Damage dealt</th><td>'+damage(original)+'</td><td>'+damage(player.battle)+'</td></tr></tbody></table>'};
    }
    compareRuns(attempt,{showDialog,back,retry,shake}){
      const film=this.film,take=attempt.take,slot=this.slot;
      const first=attempt.frame-take.length,last=attempt.frame;
      const focus=Math.max(first,Math.min(this.end,last)-45);
      showDialog('finish-stock-film','Compare both runs',
        '<div class="stock-films">'+['Original stock','Your retry'].map(label=>'<figure><figcaption><strong>'+label+
          '</strong><span data-stock-state></span></figcaption><canvas width="480" height="270" role="img" aria-label="'+label+
          ' replay"></canvas><p data-stock-input></p></figure>').join('')+'</div>'+
        '<label for="stock-film-seek" id="stock-film-time"></label><input type="range" step="1" id="stock-film-seek">'+
        '<div class="dialog-actions"><button id="stock-film-play" class="primary">Play both · ½ speed</button>'+
        '<button id="stock-film-prev" class="utility">Previous frame</button><button id="stock-film-next" class="utility">Next frame</button>'+
        '<button id="stock-film-change" class="utility">First different input</button>'+
        '<button id="stock-film-retry" class="utility">Retry original from here</button><button id="stock-film-back" class="utility">Back to result</button></div>');
      const el=id=>document.getElementById('stock-film-'+id),seek=el('seek'),play=el('play');
      const panels=[...document.querySelectorAll('.stock-films figure')].map(figure=>({
        canvas:figure.querySelector('canvas'),state:figure.querySelector('[data-stock-state]'),input:figure.querySelector('[data-stock-input]')
      }));
      seek.min=first;seek.max=last;
      let frame=focus,running=false,previous=null,carry=0,raf=0;
      const stop=()=>{running=false;previous=null;carry=0;cancelAnimationFrame(raf);};
      const laneFrame=i=>i?frame-first:Math.min(frame,this.end);
      // Before takeover, both dogs reached the selected frame using the original inputs.
      const retryInputs={length:attempt.frame,inputAt(tick,seat){
        return tick<attempt.start?film.inputAt((film.count ?? film.length)-film.length+tick,seat):take.inputAt(tick-attempt.start,seat);
      }};
      const controls=(source,n)=>{
        const input=window.FinishTools.inputFrame(source,n,slot);
        return [input.movement,...(input.aim?['Aim '+input.aim]:[]),...input.actions].join(' · ');
      };
      let change=null;
      for(let n=Math.max(first,attempt.start+1);n<=Math.min(this.end,last);n++){
        if(controls(film,n)!==controls(retryInputs,n)){change=n;break;}
      }
      el('change').disabled=change===null;
      if(change===null)el('change').textContent='Inputs match in this clip';
      function paint(dt){
        for(const [i,p] of panels.entries()){
          if(p.drawn===p.player.frame)continue;
          p.drawn=p.player.frame;
          const battle=p.player.battle,f=battle.dogs[slot];
          const ended=i?frame===last && attempt.outcome==='lost':frame>=originalEnd;
          p.view.draw(p.canvas,battle,dt,battle.time);
          const loss=ended && battle.matchCard.losses.findLast(l=>l.slot===slot);
          p.state.textContent=loss?'KO · '+loss.zone+' · '+Math.round(loss.damage)+'%':
            f.stats.name+' · '+Math.round(f.damage)+'% · '+f.stocks+(f.stocks===1?' stock':' stocks');
          p.input.textContent=controls(i?retryInputs:film,i?frame:p.player.frame);
        }
        seek.value=frame;
        const time='Stock frame '+(frame-stockStart)+' · '+seconds(frame-stockStart);
        el('time').textContent=time;seek.setAttribute('aria-valuetext',time);
        el('prev').disabled=frame===first;el('next').disabled=frame===last;
        el('retry').disabled=frame>=originalEnd;
        play.textContent=running?'Pause':frame===last?'Watch both again':'Play both · ½ speed';
      }
      const originalEnd=this.end,stockStart=this.start;
      function jump(next){
        stop();frame=next;
        for(const [i,p] of panels.entries()){
          p.drawn=null;
          p.view=new window.DogFightView.FightView();p.view.shakeEnabled=shake;
          p.player=(i?take:film).playback(laneFrame(i),(name,e)=>p.view.event(name,e));
        }
        paint(0);
      }
      function advance(){
        frame++;
        for(const [i,p] of panels.entries())if(p.player.frame<laneFrame(i))p.player.step();
      }
      function tick(now){
        if(!seek.isConnected || !seek.closest('dialog')?.open || !running)return stop();
        if(document.hidden)previous=null;
        carry+=previous===null?0:Math.min(.1,(now-previous)/1000)*30;previous=document.hidden?null:now;
        let steps=0;
        while(carry>=1 && frame<last){advance();steps++;carry--;}
        if(frame===last)stop();
        if(steps)paint(steps/60);
        if(running)raf=requestAnimationFrame(tick);
      }
      play.onclick=()=>{
        if(running)stop();
        else{if(frame===last)jump(first);running=true;raf=requestAnimationFrame(tick);}
        paint(0);
      };
      el('prev').onclick=()=>jump(frame-1);
      el('next').onclick=()=>{stop();advance();paint(1/60);};
      el('change').onclick=()=>jump(change);
      seek.oninput=()=>jump(Number(seek.value));
      el('retry').onclick=()=>{stop();retry(frame);};
      el('back').onclick=()=>{stop();back();};
      jump(focus);play.focus({preventScroll:true});
    }
    actions(from,sample){
      return '<div class="dialog-actions"><button class="primary" data-do="trial-retry">Retry stock</button>'+
        '<button class="utility" data-do="trial-replay">Review stock</button><button class="utility" data-do="trial-results">'+
        (sample?'Back to full match':from==='lesson'?'Back to lesson':from==='pause'?'Back to fight':from==='archive'?'Back to match stats':'Back to results')+'</button></div>';
    }
  }
  const defenseStats={knockdown:'knockdowns',tech:'techs',break:'shieldBreaks',parry:'parries'};
  const defenseNames={knockdown:'Missed landing',tech:'Landing tech',break:'Shield break',parry:'Parry'};
  async function sampleFight(){
    const config={mode:'local',stage:'nightmail',p1:'pip',p2:'brisket',minutes:0,fetch:false};
    const battle=new Battle(config,undefined,seededRandom(27)),tape=new FinishTape(true);
    const {idleInput}=window.DogFight;
    battle.resetTraining();battle.dogs[0].damage=35;
    for(let frame=1;frame<=1200;frame++){
      if(frame%90===0)await new Promise(resolve=>setTimeout(resolve,0));
      const gap=battle.dogs[0].x-battle.dogs[1].x;
      const pip={...idleInput,shield:frame===611 || frame>=796 && frame<820 || frame>=880};
      const brisket={...idleInput};
      if(frame===1 || frame===516)brisket.grab=true;
      if(battle.grapple?.phase==='hold')brisket.y=-1;
      if((frame>164 && frame<490 || frame>630 && frame<795) && Math.abs(gap)>52)brisket.x=Math.sign(gap)*.5;
      if(frame>=880 && Math.abs(gap)>57)brisket.x=Math.sign(gap)*.5;
      if(frame>=796 && frame<810 || frame>=900 && (frame-900)%100<40){brisket.smash=true;brisket.smashX=Math.sign(gap);}
      tape.record(battle,pip,brisket);battle.step(1/60,pip,brisket);
    }
    tape.captureKnockouts(battle);
    return {film:new MatchFilm(tape.fullMatch()),card:battle.matchCard,sample:true,selection:{sample:true}};
  }
  function smashLine(mark){
    if(!mark || !Number.isSafeInteger(mark.frame) || mark.frame<=0 ||
        !Object.values(window.DogFight.kits.pip.smashes).includes(mark.move))return '';
    const move=smashes[mark.move].label;
    switch(mark.outcome){
      case 'charge':return 'Brisket’s jab caught Pip while '+move+' was charging.';
      case 'startup':return 'Pip released '+move+', but Brisket’s jab landed before it could hit.';
      case 'through':return move+' broke through Brisket’s jab when their swings met.';
      case 'tie':return move+' and Brisket’s jab met. Both fighters recoiled.';
      case 'lost':return 'Brisket’s jab won the clash with '+move+'.';
      default:return '';
    }
  }
  function schoolSmashResult(root,mark,open){
    const line=smashLine(mark),button=root.querySelector('[data-school-review]');
    if(!line || !button)return;
    const drill=button.cloneNode(true);
    drill.className='utility';root.querySelector('#result-practice').append(drill);
    button.removeAttribute('data-school-review');button.dataset.smashReview='';
    button.textContent='Review my smash';button.onclick=open;
    root.querySelector('.school-verdict').textContent=line;
  }
  class SmashFilm{
    constructor(film,mark,ui){
      this.mark=mark;this.ui=ui;
      const start=Math.max(0,mark.frame-(ui.sample?22:60));
      this.exchange=film.exchange(start,mark.frame-start+35);this.at=mark.frame-start;
      this.prompt='Pip · Try your timing against Brisket';
    }
    panel(){
      const {showDialog,back,trial,entry,id}=this.ui,{tape,result}=this.exchange;
      showDialog('finish-rematch',this.ui.sample?'One frame on Picnic Table':'Your smash against the jab','<p id="smash-verdict"></p><div id="rematch-rink"></div>'+
        '<div class="dialog-actions"><button class="primary" id="smash-takeover">Try as Pip</button>'+
        '<button class="utility" id="rematch-film-back">'+(this.ui.sample?'Back to Fight Records':entry?'Back to match stats':'Back to results')+'</button></div>',false);
      document.getElementById('smash-verdict').textContent=this.ui.sample?
        'Pip charges Bolt Kick for ten frames in both fights. Starting one frame later lets Brisket’s jab hit first.':smashLine(this.mark);
      const lanes=[{t:tape,at:this.at,label:this.ui.sample?'Earlier kick':smashes[this.mark.move].label}];
      if(this.ui.sample)lanes.push({t:this.ui.sample.tape,at:this.at,label:'One frame later'});
      pairedFilm(document.getElementById('rematch-rink'),lanes,
        'Contact',tape.length-this.at);
      document.getElementById('smash-takeover').onclick=()=>trial(0,0,{schoolFilm:this,from:entry || this.ui.sample?'archive':'result',entry,id,
        slot:0,clip:{tape,losses:[]},result,finish:true});
      document.getElementById('rematch-film-back').onclick=back;
      document.getElementById('rematch-play').focus({preventScroll:true});
    }
    attempt(tape,emit){
      const player=tape.playback(0,(name,e)=>{
        const mark=window.FightSchool.smashContact(name,e);
        if(mark)player.exchangeLine=smashLine({...mark,frame:player.frame+1});
        else if(!player.exchangeLine && e.f?.index===0 && e.owner?.index===1 && e.moveId===e.owner.kit.ground[0]){
          if(name==='block')player.exchangeLine='Pip shielded Brisket’s jab.';
          if(name==='hit')player.exchangeLine='Brisket’s jab hit Pip.';
        }else if(!player.exchangeLine && name==='hit' && e.owner?.index===0 && e.f.index===1 &&
          Object.values(e.owner.kit.smashes).includes(e.moveId))player.exchangeLine=smashes[e.moveId].label+' hit Brisket.';
        emit(name,e);
      },0);
      return player;
    }
    actions(){return '<div class="dialog-actions"><button class="primary" data-do="trial-retry">Try again</button>'+
      '<button class="utility" data-do="trial-results">Back to the replay</button></div>';}
    report(player,showDialog){
      showDialog('finish-comparison','Your timing','<p id="smash-before"></p><p id="smash-after"></p>'+this.actions(),false);
      document.getElementById('smash-before').textContent='Original · '+smashLine(this.mark);
      document.getElementById('smash-after').textContent='This try · '+(player.exchangeLine || 'The jab and smash did not meet.');
      document.querySelector('[data-do=trial-retry]').focus();
    }
  }
  function smashSample(ui){
    function record(begin){
      const tape=new FinishTape(true);let mark;
      const world=new Battle({mode:'solo',p1:'pip',p2:'brisket',stage:'picnic',form:'original',cpuLevel:'rookie',
        stockCount:3,minutes:7,fetch:false},(name,e)=>{
        const contact=window.FightSchool.smashContact(name,e);
        if(contact && !mark)mark={...contact,frame:tape.count};
      },seededRandom(42));
      for(let n=0;n<90;n++){
        const smash=n>=begin && n<begin+10;
        const input={...window.DogFight.idleInput,x:n<36?1:0,smash,smashX:smash?1:0};
        tape.record(world,input,window.DogFight.idleInput);world.step(1/60,input,window.DogFight.idleInput);
      }
      return {film:new MatchFilm(tape.fullMatch()),mark};
    }
    const early=record(37),late=record(38);
    const sample=late.film.exchange(late.mark.frame-22,57);
    return new SmashFilm(early.film,early.mark,{...ui,sample});
  }
  function openFilm(context,at,{world,tape,smash,stageName,showDialog,shake,records,cardSheet,resultSheet,stockSheet,trial,clip}){
    if(!context){
      const data=tape?.fullMatch();if(!data)return;
      context={film:new MatchFilm(data)};
    }
    const {film,entry,id,sample}=context,origin=film.data.parts[0].state;
    const card=entry?.card || context.card || world.matchCard;
    const from=entry || sample?'archive':'result';
    const selection=context.selection??={};
    const mark=entry?entry.smash:smash;
    if((at==='smash' || selection.smash) && smashLine(mark) && mark.frame<=film.length){
      const back=()=>{if(entry)cardSheet(0,entry,id,{first:'smash'});else{
        resultSheet();document.querySelector('[data-smash-review]')?.focus({preventScroll:true});
      }};
      return new SmashFilm(film,mark,{showDialog,trial,entry,id,back}).panel();
    }
    if(at==='smash')at=0;
    const practice=(frame,slot,mark)=>{
      const landing=mark && ['tech','knockdown'].includes(mark.type) && (origin.mode==='local' || slot===0);
      const start=mark?Math.max(0,frame-(landing?84:24)):frame;
      const {tape,result}=film.exchange(start,mark?frame-start+(landing?60:90):240);
      if(!tape.length)return;
      const review={film:context,frame,entry,id,slot,finish:true,result,from,clip:{tape,losses:[]}};
      if(mark){
        review.moment={...mark,title:defenseNames[mark.type],at:frame-start};
        if(landing)return clip(frame-start,review);
        review.baseline=tape.playback(0).battle.matchCard.players.map(p=>({...p}));
      }
      trial(0,slot,review);
    };
    const moment=sample?null:decidingExchange(card,entry?.winner ?? world?.end,origin.dogs.map(d=>d.stocks));
    const fall=moment && film.data.falls.find(f=>f.first===moment.first);
    const leadIn=moment && (moment.first===null || fall)?Math.max(0,(fall?.at ?? film.length)-180):null;
    if(at==='highlight' || (at===null && selection.highlight)){
      context.highlightOrigin=true;at=leadIn ?? 0;
    }
    watchFilm(film,{stageName,showDialog,shake,card,selection,practice,moment,leadIn,study:m=>practice(m.frame,m.slot,m),
      retryStock:!origin.matchCard.points?(fall,frame,slot)=>stockSheet({film:context,fall,frame,slot,entry,id,
        from,result:from==='archive'?film.playback(film.length).battle:world}):null,
      back:()=>{
        if(sample){records('sample');return;}
        if(entry){cardSheet(0,entry,id,{first:context.highlightOrigin?'highlight':'full'});return;}
        resultSheet();document.querySelector(context.highlightOrigin?'#result-highlight':'[data-do=watch-match]')?.focus();
      }},at);
  }
  function defenseReport(review,attempt){
    const {slot,baseline,moment}=review,other=1-slot;
    const diff=(card,seat,key)=>Math.round((card.players[seat][key]-baseline[seat][key])*10)/10;
    const before=review.result.matchCard,after=attempt.matchCard;
    const row=(label,seat,key,unit='')=>'<tr><th scope="row">'+label+'</th><td>'+diff(before,seat,key)+unit+'</td><td>'+diff(after,seat,key)+unit+'</td></tr>';
    const key=defenseStats[moment.type],count=diff(after,slot,key);
    const title=moment.type==='break'?(count?'Shield broke again':'Shield break avoided'):
      moment.type==='parry'?(count?'Parry landed':'Parry attempt'):moment.title+' practice';
    return {title,html:'<p>P'+(slot+1)+' '+moment.dog+' · '+moment.title+' on match frame '+moment.frame+'</p>'+
      '<table class="finish-comparison"><thead><tr><th>Exchange</th><th>Original</th><th>This attempt</th></tr></thead><tbody>'+
      row('Parries',slot,'parries')+row('Shield breaks suffered',slot,'shieldBreaks')+row('Knockdowns',slot,'knockdowns')+
      row('Damage taken',other,'damage','%')+row('Damage dealt',slot,'damage','%')+'</tbody></table>'};
  }
  function defenseCue(type){
    if(type==='break')return 'Try releasing Shield to parry the incoming hit, or use a roll to escape.';
    if(type==='parry')return 'Hold Shield through the windup, then release it just before contact.';
    return 'Tap Shield just before touching down. Hold sideways with the tap to roll.';
  }
  function defenseActions(){
    return '<div class="dialog-actions"><button class="primary" data-do="trial-retry">Retry exchange</button>'+
      '<button class="utility" data-do="trial-results">Back to full match</button></div>';
  }
  function enableStudy(open){
    for(const b of document.querySelectorAll('[data-study-slot]')){
      b.hidden=false;b.onclick=()=>open({slot:Number(b.dataset.studySlot),type:b.dataset.studyType});
    }
  }
  function defensePanel(root,film,card,selected,watch,practice,stop,at){
    if(!card.players.some(p=>Object.values(defenseStats).some(key=>p[key]>0)))return;
    const panel=document.createElement('details');panel.id='film-defense';
    panel.innerHTML='<summary>Defensive moments</summary><p role="status"></p><div hidden>'+
      '<label>Exchange <select></select></label><div class="dialog-actions">'+
      '<button type="button" class="utility" data-prev>Previous moment</button><button type="button" class="utility" data-next>Next moment</button>'+
      '<button type="button" class="utility" data-lead>Watch lead-in</button>'+
      '<button type="button" class="primary" data-study></button></div></div>';
    root.append(panel);
    const select=panel.querySelector('select'),note=panel.querySelector('p'),controls=panel.querySelector('div');
    const study=panel.querySelector('[data-study]');let marks,revision=0;
    function choose(seek=true){
      const mark=marks[select.selectedIndex];selected.frame=mark.frame;selected.slot=mark.slot;selected.type=mark.type;
      const landing=['knockdown','tech'].includes(mark.type);
      panel.querySelector('[data-prev]').disabled=select.selectedIndex===0;
      panel.querySelector('[data-next]').disabled=select.selectedIndex===marks.length-1;
      note.textContent=landing?'Compare Shield timing on this landing, then try it yourself.':
        mark.type==='break'?'Take over before the shield breaks. Try releasing Shield to parry, or use a roll to escape.':
        'Take over before contact. Release Shield just before the hit to repeat the parry.';
      study.textContent=landing?'Review this landing':mark.type==='break'?'Prevent this break':'Repeat this parry';
      if(seek)watch(mark.frame,false);
    }
    select.onchange=choose;
    panel.querySelector('[data-prev]').onclick=()=>{select.selectedIndex--;choose();};
    panel.querySelector('[data-next]').onclick=()=>{select.selectedIndex++;choose();};
    study.onclick=()=>practice(marks[select.selectedIndex]);
    panel.querySelector('[data-lead]').onclick=()=>watch(Math.max(0,marks[select.selectedIndex].frame-60),true);
    panel.ontoggle=async()=>{
      const mine=++revision;selected.open=panel.open;if(!panel.open)return;
      stop();
      if(marks){choose();return;}
      note.textContent='Finding defensive moments…';
      const current=()=>panel.isConnected && panel.open && revision===mine;
      let found;
      try{found=await film.defenses(card,current);}
      catch{if(current())note.textContent='These moments could not be read. Close and reopen to retry.';return;}
      if(!found || !current())return;
      if(!found.length){note.textContent='The recording contains no defensive moments.';return;}
      marks=found;
      for(const [i,m] of marks.entries())select.add(new Option('P'+(m.slot+1)+' '+m.dog+' · '+defenseNames[m.type]+
        (m.roll?(m.dir<0?' left':' right'):'')+' · frame '+m.frame,String(i)));
      const initial=marks.findLastIndex(m=>(!selected.frame || m.frame===selected.frame) && m.slot===selected.slot && m.type===selected.type);
      select.selectedIndex=initial>=0?initial:0;controls.hidden=false;
      choose(at===selected.frame || (!selected.frame && (!selected.sample || !at)));
    };
    panel.open=selected.open ?? (!!selected.type || selected.sample===true);
  }
  function watchFilm(film,{showDialog,stageName,back,practice,retryStock,card,study,selection,shake,moment,leadIn},at=null){
    const losses=card.losses;
    const time=replayTime;
    showDialog('finish-film','Full match replay',
      '<p id="film-stage" class="clip-caption"></p><canvas id="clip-arena" width="640" height="360" role="img" aria-label="Full match replay"></canvas>'+
      '<div class="clip-status"><span id="clip-scores"></span><output id="clip-frame" aria-live="off"></output></div>'+
      '<input id="clip-seek" type="range" min="0" max="'+film.length+'" aria-label="Match timeline">'+
      '<div class="dialog-actions"><button class="primary" id="film-play"></button><button class="utility" id="film-speed">Speed · 1×</button>'+
      '<button class="utility" id="film-rewind">Back 5 seconds</button><button class="utility" id="film-forward">Forward 5 seconds</button>'+
      '<button class="utility" id="film-step">Step 1 frame</button></div>'+
      '<div id="film-marks" class="dialog-actions"></div><div class="dialog-actions"><button class="utility" id="film-p1"></button>'+
      '<button class="utility" id="film-p2"></button><button class="utility" id="film-back">Back</button></div>',false);
    const el=id=>document.getElementById(id),canvas=el('clip-arena'),seek=el('clip-seek');
    let player,view,raf=0,previous=null,carry=0,rate=1;
    let playing=at===null && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    function paint(dt){
      const fight=player.battle,frame=player.frame,end=frame===film.length;
      view.draw(canvas,fight,dt,fight.time);
      const write=(id,s)=>{const node=el(id);if(node.textContent!==s)node.textContent=s;};
      write('film-play',end?'Watch again':playing?'Pause':'Play');
      write('clip-scores',fight.dogs.map((f,i)=>'P'+(i+1)+' '+f.stats.name+' '+Math.round(f.damage)+'% · '+
        (fight.matchCard?.points?fight.matchCard.points[i]+' pts':f.stocks+' stock'+(f.stocks===1?'':'s'))).join(' / '));
      write('clip-frame',time(frame)+' / '+time(film.length)+' · Frame '+frame);
      seek.value=frame;seek.setAttribute('aria-valuetext',time(frame)+', frame '+frame);
      el('film-step').disabled=end;el('film-rewind').disabled=!frame;
      el('film-forward').disabled=end;
      for(const i of [0,1]){
        const id='film-p'+(i+1);
        write(id,'Practice as P'+(i+1)+' '+fight.dogs[i].stats.name);el(id).disabled=end;
      }
    }
    function jump(frame){
      view=new window.DogFightView.FightView();view.shakeEnabled=shake;
      player=film.playback(frame,(name,e)=>view.event(name,e));carry=0;previous=null;paint(0);
    }
    function tick(now){
      raf=0;if(!canvas.isConnected || !playing)return;
      if(document.hidden)previous=null;
      else{
        if(previous!==null)carry+=Math.min(.1,(now-previous)/1000)*60*rate;
        previous=now;let steps=0;
        while(carry>=1 && player.frame<player.length){player.step();carry--;steps++;}
        if(player.frame===player.length)playing=false;
        if(steps)paint(steps/60);
      }
      if(playing)raf=requestAnimationFrame(tick);
    }
    const stop=()=>{playing=false;cancelAnimationFrame(raf);raf=0;previous=null;carry=0;};
    const pauseAt=frame=>{stop();jump(frame);};
    jump(at??0);
    el('film-stage').textContent=stageName(player.battle.stage,player.battle.form);
    // Scrubbing pauses immediately, even if Home lands on the current frame.
    function holdTimeline(){if(playing){stop();paint(0);}}
    seek.onpointerdown=holdTimeline;
    seek.onkeydown=e=>{if(['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.key))holdTimeline();};
    seek.oninput=()=>pauseAt(Number(seek.value));
    el('film-rewind').onclick=()=>pauseAt(Math.max(0,player.frame-300));
    el('film-forward').onclick=()=>pauseAt(Math.min(player.length,player.frame+300));
    el('film-step').onclick=()=>{stop();if(player.step())paint(1/60);};
    el('film-play').onclick=()=>{
      if(playing)stop();
      else{if(player.frame===player.length)jump(0);playing=true;previous=null;raf=requestAnimationFrame(tick);}
      paint(0);
    };
    el('film-speed').onclick=e=>{rate=rate===1?2:rate===2?.5:1;e.currentTarget.textContent='Speed · '+(rate===.5?'½':rate)+'×';};
    const marks=el('film-marks');
    if(moment && leadIn!=null){
      const line=document.createElement('p'),button=document.createElement('button');
      line.textContent=moment.text;line.id='film-turning-point';
      button.type='button';button.className='utility';button.textContent='Cue deciding exchange';
      button.onclick=()=>{pauseAt(leadIn);el('film-play').focus();};
      line.append(' ',button);marks.before(line);
    }
    if(film.data.falls.length){
      const details=document.createElement('details'),heading=document.createElement('summary');
      details.id='film-knockouts';
      heading.textContent='Knockout lead-ins';details.append(heading);marks.append(details);
      for(const [i,fall] of film.data.falls.entries()){
        const b=document.createElement('button');b.type='button';b.className='utility';
        b.textContent='KO '+(i+1)+' · '+fall.slots.map(n=>'P'+(n+1)).join(' & ')+' · '+time(fall.at);
        b.onclick=()=>{pauseAt(Math.max(0,fall.at-120));el('film-play').focus();};details.append(b);
        for(const [index,slot] of fall.slots.entries()){
          if(!retryStock || (film.data.parts[0].state.mode==='solo' && slot!==0) || losses?.[fall.first+index]?.suddenRound!==0)continue;
          const retry=document.createElement('button');retry.type='button';retry.className='utility';
          retry.dataset.stockAt=fall.at;retry.dataset.stockSlot=slot;
          retry.textContent='Retry '+(film.data.parts[0].state.mode==='local'?'P'+(slot+1)+'’s ':'')+'stock lost at '+time(fall.at);
          retry.onclick=()=>{stop();retryStock(fall,player.frame,slot);};details.append(retry);
        }
      }
    }
    defensePanel(marks,film,card,selection,(frame,play)=>{pauseAt(frame);if(play)el('film-play').click();},study,holdTimeline,at);
    for(const i of [0,1])el('film-p'+(i+1)).onclick=()=>{stop();practice(player.frame,i);};
    el('film-back').onclick=()=>{stop();back();};el('film-play').focus({preventScroll:true});
    if(playing)raf=requestAnimationFrame(tick);
  }
  // Bind only to this render of the card. A slow disk read must never reopen a closed record.
  async function attach(id,entry,pending,open,focus,openFilm) {
    const card=document.querySelector('.card-stats'),root=card.parentNode, status=document.createElement('p');
    status.setAttribute('role','status');status.textContent='Loading saved replays…';card.after(status);
    try{
      await pending;
      const c=await catalog(id);
      if(!card.isConnected)return;
      if(!c)throw Error('Missing replay');
      const button=(parent,title,span,slot,finish)=>{
        const b=document.createElement('button');b.type='button';b.className='utility';b.textContent=title;
        b.dataset.savedClip=finish?'finish':String(span.first);if(!finish)b.dataset.koSlot=slot;
        if(!finish)b.setAttribute('aria-label','Replay P'+(slot+1)+' knockout at '+parent.parentNode.querySelector('time').textContent);
        b.onclick=async()=>{
          try{
            const review=await readClip(id,entry,span,finish);
            if(b.isConnected)open({...review,slot,finish,from:'archive',id,entry});
          }catch(error){if(b.isConnected){status.hidden=false;status.textContent=replayNotice(error);}}
        };
        parent.append(b);
        if(focus?.first===b.dataset.savedClip && (finish || focus.slot===slot))b.focus({preventScroll:true});
      };
      const actions=document.createElement('div');actions.className='dialog-actions';status.before(actions);
      button(actions,'Watch saved finish',c.finish,entry.side,true);
      if(c.whole && openFilm){
        const b=document.createElement('button');b.type='button';b.className='utility';b.textContent='Watch full match';
        b.dataset.savedClip='full';actions.append(b);
        if(focus?.first==='full')b.focus({preventScroll:true});
        const load=async(selection)=>{
          if(b.hasAttribute('aria-busy'))return;
          b.setAttribute('aria-busy','true');
          try{
            status.hidden=false;status.textContent='Checking replay…';
            const film=await wholeFilm(id,entry,()=>b.isConnected);
            if(b.isConnected){status.hidden=true;openFilm(film,selection);}
          }catch(error){if(b.isConnected){status.hidden=false;status.textContent=replayNotice(error);}}
          finally{b.removeAttribute('aria-busy');}
        };
        b.onclick=()=>load();enableStudy(load);
        if(schoolPair(entry) && smashLine(entry.smash) && entry.smash.frame<=c.finish.count){
          const mark=document.createElement('button');mark.className='utility';mark.type='button';
          mark.dataset.savedClip='smash';mark.textContent='Review my smash';
          mark.onclick=()=>load({smash:true});actions.append(mark);
          if(focus?.first==='smash')mark.focus({preventScroll:true});
        }
        const highlight=document.createElement('button');highlight.type='button';highlight.className='utility';
        highlight.dataset.savedClip='highlight';highlight.textContent='Replay deciding exchange';
        highlight.onclick=()=>load({highlight:true});actions.append(highlight);
        if(focus?.first==='highlight')highlight.focus({preventScroll:true});
      }
      const rows=root.querySelectorAll('.card-timeline li');
      for(const span of c.knockouts)for(let i=0;i<span.losses;i++){
        const row=rows[span.first+i],loss=entry.card.losses[span.first+i];
        if(row && loss)button(row.lastElementChild,'Replay KO',span,loss.slot,false);
      }
      status.hidden=true;status.textContent='';
    }catch{if(card.isConnected)status.textContent='The replay is unavailable on this device. Your match stats are saved.';}
  }
  function prepareReplayTools(signal,load,attach){
    const prepare=async()=>{
      const button=document.getElementById('clip-export');
      button.disabled=true;
      try{
        await load();
        if(signal.aborted)return;
        attach();
        button.textContent='Make GIF';
        document.getElementById('clip-exchange').disabled=false;
        document.getElementById('clip-export-status').textContent='';
      }catch{
        if(signal.aborted)return;
        button.textContent='Retry replay tools';
        document.getElementById('clip-export-status').textContent='Replay tools could not load.';
      }finally{if(!signal.aborted)button.disabled=false;}
    };
    document.getElementById('clip-export').onclick=prepare;
    prepare();
  }
  function replayPanel(tape,review,result,{showDialog,stageName,cardTime,knockoutLabel}){
    const returning=review?.returning;
    const ko=review && !review.finish && !returning;
    const loss=!review?.instant && (((ko || returning) && (review.clip.losses.find(l=>l.slot===review.slot) || review.clip.losses[0])) || result.matchCard.losses.findLast(l=>l.slot!==result.end));
    const id=loss?.lastHit?.id;
    const label=(moves[id] || specials[id] || smashes[id] || pummels[id] || throws[id])?.label;
    const recoveries=ko?review.clip.losses.filter(l=>l.zone==='bottom' && (result.mode==='local' || l.slot===0)):[];
    const detail=review?.moment?'Match frame '+review.frame:review?.instant?'Last '+(tape.length/60).toFixed(1)+' seconds':!ko && result.endReason==='time'?'Time expired':label?'Last hit · '+label:
      id==='ball'?'Last hit · Tennis ball':loss?.zone?'Knockout · '+loss.zone+' blast line':'Knockout';
    const caption=ko?cardTime(loss.frame)+' · '+knockoutLabel(review.clip,result)+' · ':'';
    const stageClinic=['wall','heavy','ceiling'].includes(review?.clinic);
    showDialog('finish-replay',review?.launchLab?'Launch steering lab':review?.moment?review.moment.title:stageClinic?'Stage tech clinic':review?.clinic==='ledge'?'Ledge clinic':review?.clinic?'Landing clinic':review?.instant?'Instant replay':returning?'Stock return':ko?'KO replay':'Finish replay','<p class="clip-caption">'+
      (returning?stageName(result.stage,result.form)+' · '+cardTime(review.clip.losses[0].frame)+' · After the knockout':caption+stageName(result.stage,result.form)+' · '+detail)+
      '</p><canvas id="clip-arena" width="640" height="360" role="img" aria-label="Replay of the exchange"></canvas>'+
      '<div class="clip-status"><span id="clip-scores"></span><output id="clip-frame" aria-live="off"></output></div>'+
      '<input id="clip-seek" type="range" min="0" max="'+tape.length+'" value="0" aria-label="Replay frame">'+
      '<div id="clip-moments" class="dialog-actions" role="group" aria-label="Jump to a replay moment" hidden></div>'+
      '<div class="dialog-actions"><button class="primary" id="clip-toggle">Pause</button>'+
      '<button class="utility" id="clip-step">Step 1 frame</button><button class="utility" id="clip-speed">Speed · ½×</button></div>'+
      '<div class="dialog-actions">'+(result.mode==='solo' && !review?'<button class="utility" id="clip-practice">Play from here</button>':'')+
      (ko?'<button class="primary" id="clip-escape" aria-describedby="clip-escape-start">Try to save P'+(loss.slot+1)+'</button>':'')+
      (review?.clip.returnTape?.length?'<button class="utility" id="clip-return">'+(returning?'Watch knockout':'Watch stock return')+'</button>':'')+
      recoveries.map((l,i)=>'<button class="utility" '+(i===0?'id="clip-coach" ':'')+'data-clip-recovery="'+l.slot+'">'+
        (result.mode==='local'?'Practice P'+(l.slot+1)+'’s recovery':'Practice this recovery')+'</button>').join('')+
      '<button class="utility" id="clip-exchange"'+(returning?' disabled':'')+'>'+(returning?'Play the return':'Practice exchange')+'</button><button class="utility" id="clip-export">Make GIF</button><button class="utility" data-do="clip-back">'+
      (review?.instant?'Back to pause':review?['card','archive'].includes(review.from)?'Back to match stats':'Back to KO replays':'Back to results')+'</button></div>'+
      (ko?'<p id="clip-escape-start">Start before the knockout and try to keep that stock.</p>':returning?
        '<p>When the lift turns mint, tap Down, a side, or Jump. Leaving early gives you more protection.</p>':'')+
      '<output id="clip-export-status" aria-live="polite"></output>');
    const back=document.querySelector('[data-do=clip-back]');
    if(review?.clinic || review?.launchLab)back.textContent='Back to Fight School';
    else if(review?.from==='standings' || review?.finish && review.from==='result')back.textContent='Back to results';
    else if(review?.stockBreak)back.textContent='Back to next stock';
    else if(review?.moment)back.textContent='Back to full match';
    return {ko,loss,stageClinic,returning};
  }
  function cpuReadReport(world,localSet) {
    if (world.mode !== 'solo' || world.cpuLevel !== 'rival') return '';
    const {spotReads, spotPunishes, rollReads, rollPunishes, shieldHabit} = world.bot;
    let report = '';
    if(world.bot.hopHabit?.reads)report+='<p>Brisket recognized your short hop and went for Crown Lift. Drift back to make it miss, then step in as his paws come down.</p>';
    const landing=world.bot.coveredLanding;
    if(moves[world.bot.coveredPlatformMove]){
      const spot=landing==='stay'?'your landing spot':landing==='through'?'the roll toward them':'the roll away';
      report+='<p>Rival jumped through the platform with '+moves[world.bot.coveredPlatformMove].label+' to cover '+spot+'. Try a different direction as you tap Shield on the next landing.</p>';
    }else if(landing)report+='<p>Rival covered '+({stay:'your landing spot',through:'a tech roll through them',away:'a tech roll away'})[landing]+' after seeing the same landing twice. Change your Shield direction on the next fall.</p>';
    if(world.bot.gavePerch)report+='<p>Rival dropped through the platform as you returned with protection. You can keep the high ground or follow through.</p>';
    if(world.bot.challengedReturn)report+='<p>Rival held the platform and aimed a jab at the end of your protection. Shield when the jab starts to block it.</p>';
    if(world.bot.heldCenter)report+='<p>Rival played for center stage with a late lead. Dash in, then shield before you reach its attack range.</p>';
    if(world.bot.chasedLead)report+='<p>Rival came straight in on foot when it needed a KO. Step back and catch the approach with a tilt.</p>';
    if(world.bot.ledgeRollReads){
      const reads=world.bot.ledgeRollReads, catches=world.bot.ledgeRollCatches || 0;
      report+='<p>Rival covered your ledge roll '+reads+(reads===1?' time':' times')+' and grabbed you during '+catches+
        (catches===1?' roll.':' rolls.')+' A jump or a delayed get-up can leave that grab empty.</p>';
    }
    if (spotReads) report += '<p>Rival expected a spot-dodge ' + spotReads + (spotReads === 1 ? ' time' : ' times') +
      ' and caught ' + (spotPunishes || 0) + ' with a delayed down tilt.</p>';
    if (rollReads) report += '<p>Rival predicted ' + rollReads + (rollReads === 1 ? ' shield roll' : ' shield rolls') +
      ' and grabbed you during roll recovery ' + (rollPunishes || 0) + (rollPunishes === 1 ? ' time.' : ' times.') + '</p>';
    if (localSet && shieldHabit && localSet.champion === null) {
      const answer = {spot:'spot-dodge', away:'roll away', through:'roll toward Rival'}[shieldHabit.escape];
      report += '<p>Rival saw you ' + answer + (shieldHabit.count === 1 ? ' after a block.' : ' after consecutive blocks.') +
        (world.end !== null ? ' It will remember that in the next game.' : '') + '</p>';
    }
    return report;
  }
  window.MatchReview={verifyFilm,prepareReplayTools,smashSample,schoolSmashResult,smashLine,SmashFilm,cpuReadReport,replayPanel,stockPreview,pairedFilm,decidingExchange,resultHighlight,sampleFight,schoolKnockout,rematchStudy,openFilm,enableStudy,defenseReport,defenseCue,defenseActions,recordList,groupCard,cardHTML,save,attach,pack,restore,resumeTape,MatchFilm,watchFilm,StockRetry,koList};
})();
