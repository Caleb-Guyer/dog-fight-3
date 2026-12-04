(() => {
  'use strict';
  const {PackBattle}=window.DogPack;
  const {FinishTape,seededRandom,moves,specials,smashes,throws,pummels}=window.DogFight;
  function contactName(hit){
    const id=hit?.move;
    if(!id)return '';
    return (moves[id] || specials[id] || smashes[id] || throws[id] || pummels[id])?.label ||
      ({footstool:'Footstool',trump:'Ledge trump',return:'Returning disc',drive:'Line Drive'})[id] || '';
  }
  function pointCall(world,standing,changed=false){
    const labels=world.teamPartner?['Red','Blue']:world.seats.map((s,i)=>s.name || 'P'+((s.slot??i)+1));
    const names=labels.filter((_,i)=>standing.leaders & (1<<i));
    if(names.length>1)return (names.length===labels.length?'All tied':names.join(' / ')+' tied')+' at '+standing.high;
    const runnerUp=Math.max(...standing.scores.filter((_,i)=>!(standing.leaders & (1<<i))));
    return names[0]+(changed?' takes the lead':' leads')+' · '+standing.high+' to '+runnerUp;
  }
  function timeLeft(frames){
    const seconds=Math.ceil(frames/60);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  function copyBattle(source){
    const copy=Object.create(PackBattle.prototype);
    copy.emit=()=>{};copy.random=seededRandom(0);
    // Callbacks belong to the live match. Copy fighters, their references and the RNG together.
    const state=Object.fromEntries(Object.entries(source).filter(([,v])=>typeof v!=='function'));
    copy.copyFightFrom({...state,random:source.random});
    return copy;
  }
  function advance(world,row,online,pilot=-1,live){
    if(online){
      const {pack,unpack}=window.DogOnline;
      world.frame(row.map((v,i)=>unpack(i===pilot?pack(live,true):v)));
    }else world.frame(world.seats.map((s,i)=>i===pilot?live:s.source==='cpu'?world.cpuSeat(i):row[i]));
  }
  class StockReview {
    constructor(localSeat=null){
      this.localSeat=localSeat;this.blocks=[];this.count=0;this.latest=null;this.deciding=null;this.leadClip=null;
    }
    get online(){return this.localSeat!==null;}
    before(world){
      if(this.count%90===0){
        this.blocks.push({start:this.count,world:copyBattle(world),rows:[],frames:[]});
        if(this.blocks.length>3)this.blocks.shift();
      }
      this.previousLosses=world.stockLosses.length;
    }
    after(world,inputs){
      const block=this.blocks.at(-1);
      // PackRollback owns the received packets. A confirmed row leaves its queue without further edits.
      block.rows.push(this.online?inputs:inputs.map((v,i)=>world.seats[i].source==='cpu'?null:FinishTape.prototype.input(v)));
      block.frames.push(world.matchFrames);this.count++;
      const finalFrame=world.end!==null && (this.online || world.timePoints);
      if(world.stockLosses.length===this.previousLosses && !finalFrame)return;
      const losses=world.stockLosses.slice(this.previousLosses);
      const local=i=>this.online?i===this.localSeat:i!=null && world.seats[i].source!=='cpu';
      const personal=losses.find(l=>local(l.seat)) || losses.find(l=>local(l.by));
      if(personal)this.latest=this.clip(world,personal,local(personal.seat)?personal.seat:personal.by);
      const fallbackPilot=this.online?this.localSeat:world.seats.findIndex((_,i)=>local(i));
      if(losses.length && world.lastLeadChange?.lossCount===world.stockLosses.length){
        // Keep the whole simultaneous exchange, even when another fighter caused the lead change.
        this.leadClip=personal?this.latest:this.clip(world,losses[0],fallbackPilot);
        this.leadClip.leadChange=world.lastLeadChange;
      }
      if(finalFrame && !this.deciding){
        const final=world.endReason==='time'?null:losses.find(l=>world.end<0 || (world.teamPartner?
          world.team(world.dogs[l.seat])!==world.team(world.dogs[world.end]):l.seat!==world.end)) || losses[0];
        this.deciding=personal && personal===final?this.latest:this.clip(world,final,fallbackPilot);
      }
    }
    resultClip(){
      return this.deciding?.reason==='time' && this.leadClip || this.deciding || this.latest;
    }
    clip(world,loss,pilot){
      const frames=this.blocks.flatMap(b=>b.frames),first=this.blocks[0].start;
      const hit=loss?.contact;
      let start=Math.max(first,this.count-(loss?90:180));
      if(hit && hit.frame>=frames[0]){
        const at=frames.findIndex(f=>f>=hit.frame);
        if(at>=0)start=Math.max(first,this.count-180,first+at-30);
      }
      // Don't rewind into the previous stock if the same fighter falls twice in quick succession.
      const previous=loss && world.stockLosses.slice(0,this.previousLosses).findLast(l=>l.seat===loss.seat);
      if(previous && previous.frame>=frames[0]){
        const after=frames.findIndex(f=>f>previous.frame);
        if(after>=0)start=Math.max(start,Math.min(first+after,this.count-1));
      }
      const base=this.blocks.findLast(b=>b.start<=start);
      const rows=this.blocks.filter(b=>b.start>=base.start).flatMap(b=>b.rows);
      return {base:base.world,rows,skip:start-base.start,pilot,loss,reason:world.endReason,winner:world.end};
    }
    playback(live=false,clip=this.deciding || this.latest){
      if(!clip)return null;
      const online=this.online;
      const world=copyBattle(clip.base);
      for(let i=0;i<clip.skip;i++)advance(world,clip.rows[i],online);
      const initial=world.stockLosses.length,length=clip.rows.length-clip.skip;
      return {world,clip,length,frame:0,live,
        step(input){
          if(this.frame>=length || world.end!==null)return false;
          advance(world,clip.rows[clip.skip+this.frame],online,live?clip.pilot:-1,input);
          this.frame++;return true;
        },
        lost(){return world.stockLosses.slice(initial).some(l=>l.seat===clip.loss?.seat);}
      };
    }
  }
  function mountStockReview({layout,preferences,menuState,notifySound,fixedCamera,onClose}){
    const $=id=>document.getElementById(id),dialog=$('stock-review'),canvas=$('review-ring'),ctx=canvas.getContext('2d');
    const touch=$('touch'),home=touch.parentElement,nextToTouch=touch.nextElementSibling,keys=new window.DogPack.PackKeys(),buttons=[$('review-try'),$('review-watch'),$('review-switch'),$('review-close')];
    const padsBefore=new Map(),flashes=[];
    let tape,selected,choices=[],play,reader,opening,pilot,source,bindings,actions,remaining=0,last=0,debt=0,done=true,wasHidden,touchControl=false;
    const tag=(w,i)=>w.seats[i].name || 'P'+((w.seats[i].slot??i)+1);
    const firstButton=()=>buttons.find(b=>!b.hidden);
    const sharedInput=()=>tape.online || source==='solo';
    const clipTitle=clip=>clip.leadChange?(clip.leadChange.leaders & (clip.leadChange.leaders-1)?'Tying KO':'Lead change'):
      clip===tape.deciding?'Match finish':tape.online?'My last exchange':clip.base.timePoints?'Last KO':'Stock replay';
    function replayScore(){
      const w=play.world,display=$('review-score');
      if(!w.timePoints){display.hidden=true;return;}
      display.hidden=false;
      const second=Math.ceil(w.clockFrames/60);
      if(play.shownSecond===second && play.shownLosses===w.stockLosses.length && play.shownSudden===!!w.suddenDeath)return;
      play.shownSecond=second;play.shownLosses=w.stockLosses.length;play.shownSudden=!!w.suddenDeath;
      const text=w.suddenDeath?'Sudden Death':timeLeft(w.clockFrames)+' · '+pointCall(w,w.pointStanding());
      if(display.textContent!==text)display.textContent=text;
    }
    const score=(w,end)=>end<0?'Draw':(w.teamPartner?w.team(w.dogs[end])+' team':tag(w,end))+' won';
    function start(live,touchSelected=false){
      const pads=window.FightControls.readPads();
      play=tape.playback(live,selected);pilot=play.clip.pilot;
      const seat=play.world.seats[pilot];
      source=tape.online?'online':seat.source;
      bindings=sharedInput()?0:source.startsWith('keys')?Number(source.slice(-1)):Number(seat.slot===1);
      actions=new Map(Object.entries(layout.keyboard[bindings]).map(([action,code])=>[code,action]));
      reader=new window.DogPack.PackInput();reader.suppressHeld(sharedInput()?pads[0]:pads.find(p=>source==='pad'+p.index));
      keys.clear();opening=new window.FightControls.OpeningInput();flashes.length=0;
      remaining=live?60:0;last=performance.now();debt=0;done=false;
      touchControl=live && (touchSelected || matchMedia('(pointer:coarse)').matches);
      touch.hidden=!touchControl;
      padsBefore.clear();for(const pad of pads)padsBefore.set(pad.index,{...menuState(pad),start:!!pad.buttons[9]?.pressed});
      const {world,clip}=play,loss=clip.loss,label=contactName(loss?.contact);
      const clock=clip.reason==='time' && !loss;
      $('review-room').hidden=!tape.online;
      if(tape.online)$('review-room').textContent=$('rematch-state').textContent;
      $('review-switch').hidden=choices.length<2;
      if(choices.length>1)$('review-switch').textContent=clipTitle(choices[(choices.indexOf(selected)+1)%choices.length]);
      $('review-close').textContent=tape.online?'Results':'Back';
      $('review-contact').textContent=!loss?(clock?'Time expired · ':'')+score(world,clip.winner):label?tag(world,loss.by)+' · '+label+' at '+Math.round(loss.contact.percent)+'%':
        tag(world,loss.seat)+(loss.by===null?' fell':' lost a stock');
      if(clip.leadChange)$('review-contact').textContent=pointCall(world,clip.leadChange,true)+' · '+timeLeft(clip.leadChange.remaining)+' left'+
        (clip.leadChange.multiple?' · Simultaneous KOs':label?' · '+label:'');
      $('review-title').textContent=live?'Your turn · '+tag(world,pilot):clipTitle(clip);
      $('review-state').textContent=live?'Use your fight controls when the countdown ends.':(loss?tag(world,loss.seat)+(world.timePoints && !world.suddenDeath?' fell':' lost this stock'):'Last seconds of the round')+' · Half speed';
      $('review-count').textContent=live?'Ready':'';replayScore();
      $('review-try').hidden=world.dogs[pilot].absent && !world.donor(world.dogs[pilot]);
      $('review-try').textContent=(live?'Retry as ':'Play as ')+tag(world,pilot);
      play.world.emit=(type,e)=>{
        if(type==='ko')flashes.push({type,x:e.x,y:e.y,zone:e.zone,seat:e.f.index,at:performance.now()});
        if((type==='hit' || type==='block') && e.point)flashes.push({...e.point,at:performance.now(),heavy:!!e.emphatic,face:e.face,block:type==='block'?e.face:0});
        notifySound(type,e);
      };
      (live?canvas:firstButton()).focus({preventScroll:true});
    }
    function open(record,finished=true){
      if(!record || !(record.deciding || record.latest) || dialog.open)return;
      tape=record;selected=finished?tape.resultClip():tape.latest;
      choices=[...new Set([selected,tape.deciding,tape.leadClip,tape.latest].filter(Boolean))];wasHidden=touch.hidden;
      canvas.parentElement.append(touch);
      dialog.showModal();start(false);
    }
    function close(restoreFocus=true){
      if(!dialog.open)return;
      home.insertBefore(touch,nextToTouch);touch.hidden=wasHidden;keys.clear();done=true;
      play=selected=tape=null;choices=[];$('review-room').textContent='';dialog.close();onClose(restoreFocus);
    }
    function finish(){
      done=true;touch.hidden=true;$('review-count').textContent='';
      if(!play.live)$('review-state').textContent=play.clip.loss?(play.world.timePoints && !play.world.suddenDeath?'End of the scoring exchange.':'End of the recorded stock.'):'End of the recorded round.';
      else if(play.world.timePoints && !play.world.suddenDeath){
        $('review-state').textContent=play.world.end===null?pointCall(play.world,play.world.pointStanding())+' in this retry.':score(play.world,play.world.end)+' in this retry.';
      }
      else if(!play.clip.loss){
        $('review-state').textContent=play.world.end===null?(play.world.suddenDeath?'Reached Sudden Death.':'The fight continued.') :
          score(play.world,play.world.end)+' in this retry.';
      }else{
        const name=tag(play.world,play.clip.loss.seat);
        $('review-state').textContent=play.lost()?name+' lost the stock again.':name+' kept the stock through this exchange.';
      }
      if(play.live)$('review-try').focus({preventScroll:true});
    }
    function nextButton(dir){
      const available=buttons.filter(b=>!b.hidden),at=available.indexOf(document.activeElement);
      available[(Math.max(0,at)+dir+available.length)%available.length].focus();
    }
    function navigate(pads){
      for(const pad of pads){
        if(sharedInput()?pad!==pads[0]:!play.world.seats.some(s=>s.source==='pad'+pad.index))continue;
        const state={...menuState(pad),start:!!pad.buttons[9]?.pressed},old=padsBefore.get(pad.index) || state;padsBefore.set(pad.index,state);
        if(state.start && !old.start){close();return;}
        if(play.live && !done)continue;
        if(state.dir && state.dir!==old.dir)nextButton(state.dir);
        if(state.bits&2 && !(old.bits&2)){close();return;}
        if(state.bits&1 && !(old.bits&1)){(buttons.includes(document.activeElement)?document.activeElement:firstButton()).click();return;}
      }
    }
    function update(now,pads){
      navigate(pads);if(!dialog.open)return;
      const pad=sharedInput()?pads[0]:pads.find(p=>source==='pad'+p.index);
      const disconnected=play.live && !done && source.startsWith('pad') && !pad && !touchControl;
      if(disconnected)$('review-count').textContent='Reconnect pad';
      else if(!done){
        if($('review-count').textContent==='Reconnect pad')$('review-count').textContent='';
        debt+=Math.min(.09,Math.max(0,(now-last)/1000))*(play.live?1:.5);
        while(debt>=1/60 && !done){
          debt-=1/60;
          let input;
          if(play.live){
            input=reader.read(play.world.dogs[pilot],pad,keys,layout.pad[bindings],preferences[bindings]);
            keys.consume();
            if(remaining){opening.sample(input,remaining<=5);remaining--;
              $('review-count').textContent=remaining>30?'Ready':remaining?'Set':'Go!';continue;}
            if(opening){input=opening.take(input);opening=null;$('review-state').textContent='Playing as '+tag(play.world,pilot);}
            if(play.frame===15)$('review-count').textContent='';
          }
          if(!play.step(input) || play.frame===play.length || play.world.end!==null)finish();
        }
      }
      last=now;
      const ratio=Math.min(1,1200/Math.max(canvas.clientWidth,1)),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));
      const resized=canvas.width!==w || canvas.height!==h;
      if(resized){canvas.width=w;canvas.height=h;}
      if(done && play.finalDrawn && !resized)return;
      for(let i=flashes.length-1;i>=0;i--)if(now-flashes[i].at>(flashes[i].type==='ko'?360:145))flashes.splice(i,1);
      window.DogPack.scene(ctx,w,h,play.world,play.world.time,play.world.seats,flashes,now,null,1<<pilot,touch.hidden?0:touch.offsetHeight*ratio,pilot,fixedCamera());
      replayScore();if(done)play.finalDrawn=true;
    }
    dialog.addEventListener('keydown',e=>{
      if(e.ctrlKey || e.altKey || e.metaKey)return;
      if(e.code==='Escape'){e.preventDefault();close();return;}
      const action=actions.get(e.code);
      if(play.live && !done){
        if(action && (sharedInput() || source.startsWith('keys'))){e.preventDefault();if(!e.repeat)keys.press(action);}
      }else{
        if(action==='attack' || action==='special'){e.preventDefault();if(!e.repeat){if(action==='special')close();else (buttons.includes(document.activeElement)?document.activeElement:firstButton()).click();}}
        else if(['left','up','right','down'].includes(action) || e.key.startsWith('Arrow')){
          e.preventDefault();nextButton(['left','up'].includes(action)||['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);
        }
      }
    });
    dialog.addEventListener('keyup',e=>keys.held.delete(actions?.get(e.code)));
    dialog.oncancel=e=>{e.preventDefault();close();};
    $('review-try').onclick=e=>start(true,e.pointerType==='touch' || e.sourceCapabilities?.firesTouchEvents);$('review-watch').onclick=()=>start(false);$('review-close').onclick=()=>close();
    $('review-switch').onclick=()=>{selected=choices[(choices.indexOf(selected)+1)%choices.length];start(false);};
    return {dialog,keys,open,update,dismiss:()=>close(false)};
  }
  Object.assign(window.DogPack,{StockReview,contactName,pointCall,mountStockReview});
})();
