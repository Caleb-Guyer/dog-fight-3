(() => {
  'use strict';
  const {PackBattle}=window.DogPack;
  const {FinishTape,seededRandom,idleInput,launchInfluence,moves,specials,smashes,throws,pummels}=window.DogFight;
  function contactName(hit){
    const id=hit?.move;
    if(!id)return '';
    return (moves[id] || specials[id] || smashes[id] || throws[id] || pummels[id])?.label ||
      ({footstool:'Footstool',trump:'Ledge trump',return:'Returning disc',drive:'Line Drive'})[id] || '';
  }
  function smashExchange(type,e){
    if(type==='hit' && e.interruptedSmash)
      return {attacker:e.f.index,rival:e.owner.index,move:e.interruptedSmash,reply:e.moveId,startupLeft:e.startupLeft,result:e.chargingSmash?'charge':'windup'};
    if(type!=='attackClash' || e.projectile)return null;
    const a=e.f,b=e.target,heavy=a.attack?.smashSide?a:b,light=heavy===a?b:a;
    if(!heavy.attack?.smashSide || light.attack?.moveId!==light.kit.ground[0])return null;
    return {attacker:heavy.index,rival:light.index,move:heavy.attack.moveId,reply:light.attack.moveId,charge:Math.round((heavy.attack.power || 0)*100),
      result:e.winner===null?'recoil':e.winner===heavy.index?'won':'lost'};
  }
  function exchangeCall(e){
    const heavy=contactName({move:e.move}),light=contactName({move:e.reply});
    switch(e.result){
      case 'charge':return light+' caught '+heavy+' during charge';
      case 'windup':return light+' hit before '+heavy+' came out · '+e.startupLeft+' startup frame'+(e.startupLeft===1?'':'s')+' left';
      case 'recoil':return heavy+' and '+light+' clashed at '+e.charge+'% charge. Both recoiled';
      case 'won':return heavy+' beat '+light+' at '+e.charge+'% charge';
      case 'lost':return light+' beat '+heavy+' at '+e.charge+'% charge';
      case 'block':return heavy+' hit the shield';
      case 'parry':return heavy+' was parried';
      case 'hit':return heavy+' landed';
      case 'jabHit':return light+' landed';
      default:return 'The two moves never met';
    }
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
  function advance(world,row,online,overrides){
    if(online){
      const {pack,unpack}=window.DogOnline;
      world.frame(row.map((v,i)=>unpack(overrides?.[i]?pack(overrides[i],true):v)));
    }else world.frame(world.seats.map((s,i)=>s.source==='cpu'?world.cpuSeat(i):overrides?.[i] ?? row[i]));
  }
  class StockReview {
    constructor(localSeat=null){
      this.launchRows=new WeakMap();this.smashStarts=[];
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
    recordContact(type,e){
      if(type==='smashCharge'){
        this.smashStarts[e.f.index]={move:e.f.smashCharge.moveId,at:this.count};
        return;
      }
      const exchange=smashExchange(type,e);
      if(exchange && (!this.online || this.localSeat===exchange.attacker || this.localSeat===exchange.rival))this.pendingExchange=exchange;
    }
    after(world,inputs){
      const block=this.blocks.at(-1);
      // PackRollback owns the received packets. A confirmed row leaves its queue without further edits.
      block.rows.push(this.online?inputs:inputs.map((v,i)=>world.seats[i].source==='cpu'?null:FinishTape.prototype.input(v)));
      block.frames.push(world.matchFrames);this.count++;
      const exchange=this.pendingExchange;
      if(exchange){
        this.pendingExchange=null;
        const {attacker,rival}=exchange;
        const pilot=this.online?this.localSeat:world.seats[attacker].source!=='cpu'?attacker:rival;
        if(this.online || world.seats[pilot].source!=='cpu')this.exchange=this.clip(world,null,pilot,exchange);
      }else if(this.exchange && this.count-this.exchange.at<=30){
        this.exchange.rows.push(block.rows.at(-1));
      }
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
    pauseClip(){
      return this.exchange && (!this.latest || this.exchange.at>this.latest.at)?this.exchange:this.latest;
    }
    resultClip(){
      return this.deciding?.reason==='time' && this.leadClip || this.deciding || this.latest || this.exchange;
    }
    clip(world,loss,pilot,exchange){
      const frames=this.blocks.flatMap(b=>b.frames),first=this.blocks[0].start;
      const hit=loss?.contact;
      let start=Math.max(first,this.count-(loss || exchange?90:180));
      if(hit && hit.frame>=frames[0]){
        const at=frames.findIndex(f=>f>=hit.frame);
        if(at>=0)start=Math.max(first,this.count-180,first+at-30);
      }
      // Don't rewind into the previous stock if the same fighter falls twice in quick succession.
      if(exchange){
        const charge=this.smashStarts[exchange.attacker];
        if(charge?.move===exchange.move && charge.at>=first && charge.at<this.count)
          start=Math.max(start,charge.at-18);
        if(this.exchange?.exchange.attacker===exchange.attacker && this.exchange.exchange.rival===exchange.rival)
          start=Math.max(start,Math.min(this.exchange.at,this.count-1));
        const recent=world.stockLosses.findLast(l=>l.seat===exchange.attacker || l.seat===exchange.rival);
        if(recent && recent.frame>=frames[0]){
          const after=frames.findIndex(f=>f>recent.frame);
          if(after>=0)start=Math.max(start,Math.min(first+after,this.count-1));
        }
      }
      const previous=loss && world.stockLosses.slice(0,this.previousLosses).findLast(l=>l.seat===loss.seat);
      if(previous && previous.frame>=frames[0]){
        const after=frames.findIndex(f=>f>previous.frame);
        if(after>=0)start=Math.max(start,Math.min(first+after,this.count-1));
      }
      const base=this.blocks.findLast(b=>b.start<=start);
      const rows=this.blocks.filter(b=>b.start>=base.start).flatMap(b=>b.rows);
      return {base:base.world,rows,skip:start-base.start,pilot,loss,exchange,at:this.count,reason:world.endReason,winner:world.end};
    }
    playback(mode=false,clip=this.deciding || this.pauseClip()){
      if(!clip)return null;
      const online=this.online;
      const world=copyBattle(clip.base);
      const launch=mode==='launch';
      const start=launch?this.launchRows.get(clip):clip.skip;
      if(start===undefined)return null;
      for(let i=0;i<start;i++)advance(world,clip.rows[i],online);
      const humans=world.seats.flatMap((s,i)=>!online && (s.source?.startsWith('keys') || s.source?.startsWith('pad')) &&
        (!world.dogs[i].absent || world.donor(world.dogs[i]))?[i]:[]);
      const together=mode==='together',live=!!mode;
      if(together && humans.length<2)return null;
      const initial=world.stockLosses.length,recorded=clip.rows.length-start;
      const tail=launch?240:live && clip.exchange?45:0,length=recorded+tail;
      const quiet=tail && world.seats.map(()=>online?window.DogOnline.pack(idleInput,true):idleInput);
      const victim=clip.loss?.seat,hit=clip.loss?.contact,launchRows=this.launchRows;
      const soloInput=live && !together?[]:null;
      const play={world,clip,length,frame:0,live,together,humans,launch,result:'',
        step(input){
          if(this.result || this.frame>=length || world.end!==null)return false;
          if(soloInput)soloInput[clip.pilot]=input;
          advance(world,clip.rows[start+this.frame] || quiet,online,together?input:soloInput);
          this.frame++;
          const f=world.dogs[clip.pilot];
          if(!live && victim===clip.pilot && hit && world.matchFrames===hit.frame && f.tumble?.pending &&
              (world.hitStop>0 || f.contactTime>0) && f.lastContact?.frame===hit.frame &&
              f.lastContact.by===hit.by && f.lastContact.move===hit.move)launchRows.set(clip,start+this.frame);
          if(launch){
            if(this.lost())this.result='ko';
            else if(!f.tumble?.pending && (f.ledge || f.ground>=0))this.result=f.ledge?'ledge':'land';
            else if(world.end!==null || this.frame===length)this.result='offstage';
          }
          return true;
        },
        lost(){return world.stockLosses.slice(initial).some(l=>l.seat===clip.loss?.seat);}
      };
      world.emit=(type,e)=>{
        if(live && clip.exchange && !play.answer){
          const original=clip.exchange,reply=smashExchange(type,e);
          if(reply && reply.attacker===original.attacker && reply.rival===original.rival)play.answer=reply;
          else if(['block','parry','hit'].includes(type) && Object.hasOwn(smashes,e.moveId) && e.owner?.index===original.attacker && e.f.index===original.rival)
            play.answer={...original,move:e.moveId,result:type};
          else if(type==='hit' && e.owner?.index===original.rival && e.f.index===original.attacker && e.moveId===e.owner.kit.ground[0])
            play.answer={...original,reply:e.moveId,result:'jabHit'};
        }
        play.onEvent?.(type,e);
      };
      return play;
    }
  }
  function drawLaunchArrows(ctx,width,height,camera,f,aim){
    const {z}=camera, x=width/2+(f.x-camera.x)*z,y=height/2+(f.y-f.stats.height*.5-camera.y)*z;
    const v=launchInfluence(f.vx,f.vy,aim);
    const scale=Math.min(z*.15,Math.min(width,height)*.24/Math.max(1,Math.hypot(f.vx,f.vy)));
    ctx.save();ctx.translate(x,y);
    function arrow(vx,vy,baseline){
      const length=Math.hypot(vx,vy)*scale;
      ctx.save();ctx.rotate(Math.atan2(vy,vx));
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(length,0);
      if(baseline)ctx.setLineDash([3,4]);
      else{ctx.moveTo(length-7,-5);ctx.lineTo(length,0);ctx.lineTo(length-7,5);}
      ctx.lineWidth=5;ctx.strokeStyle='#262336';ctx.stroke();
      ctx.lineWidth=2;ctx.strokeStyle=baseline?'#fff1d0':'#79efd0';ctx.stroke();ctx.restore();
    }
    if(Math.hypot(aim.x,aim.y)>.2)arrow(f.vx,f.vy,true);
    arrow(v.x,v.y,false);ctx.restore();
  }
  function mountStockReview({layout,preferences,menuState,notifySound,fixedCamera,onClose}){
    const $=id=>document.getElementById(id),dialog=$('stock-review'),canvas=$('review-ring'),ctx=canvas.getContext('2d');
    const touch=$('touch'),home=touch.parentElement,nextToTouch=touch.nextElementSibling,buttons=[$('review-try'),$('review-together'),$('review-launch'),$('review-watch'),$('review-switch'),$('review-close')];
    const padsBefore=new Map(),flashes=[];
    let tape,selected,choices=[],play,pilot,stations=[],touchStation,menuActions,localMask,remaining=0,last=0,debt=0,done=true,wasHidden,touchControl=false;
    const tag=(w,i)=>w.seats[i].name || 'P'+((w.seats[i].slot??i)+1);
    const firstButton=()=>buttons.find(b=>!b.hidden);
    const padFor=(station,pads)=>station.shared?pads[0]:pads.find(p=>station.source==='pad'+p.index);
    function stationFor(i,pads){
      const seat=play.world.seats[i],source=seat.source,shared=tape.online || source==='solo';
      const bindings=shared?0:source.startsWith('keys')?Number(source.slice(-1)):Number(seat.slot===1);
      const station={i,source,shared,bindings,keys:new window.DogPack.PackKeys(),reader:new window.DogPack.PackInput(),
        opening:new window.FightControls.OpeningInput(),actions:new Map(Object.entries(layout.keyboard[bindings]).map(([action,code])=>[code,action]))};
      station.reader.suppressHeld(padFor(station,pads));
      return station;
    }
    const clipTitle=clip=>clip.exchange?'Smash exchange':clip.leadChange?(clip.leadChange.leaders & (clip.leadChange.leaders-1)?'Tying KO':'Lead change'):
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
      stations=(play.together?play.humans:[pilot]).map(i=>stationFor(i,pads));
      touchStation=play.together?stations.find(s=>s.source==='keys0'):stations[0];
      localMask=stations.reduce((mask,s)=>mask|(1<<s.i),0);
      menuActions=new Map(stations[0].actions);
      for(const i of play.humans){
        const source=play.world.seats[i].source;
        if(source.startsWith('keys'))for(const [action,code] of Object.entries(layout.keyboard[Number(source.slice(-1))]))menuActions.set(code,action);
      }
      flashes.length=0;remaining=live && !play.launch?60:0;last=performance.now();debt=0;done=false;
      touchControl=live && !!touchStation && (touchSelected || matchMedia('(pointer:coarse)').matches);
      touch.hidden=!touchControl;
      padsBefore.clear();for(const pad of pads)padsBefore.set(pad.index,{...menuState(pad),start:!!pad.buttons[9]?.pressed});
      const {world,clip}=play,loss=clip.loss,label=contactName(loss?.contact);
      const clock=clip.reason==='time' && !loss;
      $('review-room').hidden=!tape.online;
      if(tape.online)$('review-room').textContent=$('rematch-state').textContent;
      $('review-switch').hidden=choices.length<2;
      if(choices.length>1)$('review-switch').textContent=clipTitle(choices[(choices.indexOf(selected)+1)%choices.length]);
      $('review-close').textContent=tape.online?'Results':'Back';
      $('review-contact').textContent=clip.exchange?exchangeCall(clip.exchange):!loss?(clock?'Time expired · ':'')+score(world,clip.winner):label?tag(world,loss.by)+' · '+label+' at '+Math.round(loss.contact.percent)+'%':
        tag(world,loss.seat)+(loss.by===null?' fell':' lost a stock');
      if(clip.leadChange)$('review-contact').textContent=pointCall(world,clip.leadChange,true)+' · '+timeLeft(clip.leadChange.remaining)+' left'+
        (clip.leadChange.multiple?' · Simultaneous KOs':label?' · '+label:'');
      $('review-together').hidden=play.humans.length<2;
      $('review-launch').hidden=!tape.launchRows.has(clip);
      $('review-launch').textContent=play.launch?'Retry launch':'Steer this hit';
      $('review-title').textContent=play.launch?'Recover · '+tag(world,pilot):play.together?'Play together':live?'Your turn · '+tag(world,pilot):clipTitle(clip);
      $('review-state').textContent=play.launch?'Aim the solid arrow with movement. The dotted line shows neutral. Tap Attack to launch.':play.together?'Each player uses their usual fight controls at Go.':live?'Use your fight controls when the countdown ends.':clip.exchange?'Watch the timing · Half speed':(loss?tag(world,loss.seat)+(world.timePoints && !world.suddenDeath?' fell':' lost this stock'):'Last seconds of the round')+' · Half speed';
      $('review-count').textContent=live && !play.launch?'Ready':'';replayScore();
      if(play.launch){play.aim={x:0,y:0};play.aiming=true;}
      $('review-try').hidden=world.dogs[pilot].absent && !world.donor(world.dogs[pilot]);
      $('review-try').textContent=(live?'Retry as ':'Play as ')+tag(world,pilot);
      play.onEvent=(type,e)=>{
        if(type==='attackClash')flashes.push({type,...e.point,face:e.face,breakthrough:e.winner!==null,projectile:e.projectile,at:performance.now()});
        if(type==='ko')flashes.push({type,x:e.x,y:e.y,zone:e.zone,seat:e.f.index,at:performance.now()});
        if((type==='hit' || type==='block') && e.point)flashes.push({...e.point,at:performance.now(),heavy:!!e.emphatic,face:e.face,block:type==='block'?e.face:0});
        notifySound(type,e);
      };
      (live?canvas:firstButton()).focus({preventScroll:true});
    }
    function open(record,finished=true){
      if(!record || dialog.open)return;
      selected=finished?record.resultClip():record.pauseClip();
      if(!selected)return;
      tape=record;
      choices=[...new Set([selected,tape.deciding,tape.leadClip,tape.latest,tape.exchange].filter(Boolean))];wasHidden=touch.hidden;
      canvas.parentElement.append(touch);
      dialog.showModal();start(false);
    }
    function close(restoreFocus=true){
      if(!dialog.open)return;
      home.insertBefore(touch,nextToTouch);touch.hidden=wasHidden;stations=[];touchStation=null;done=true;
      play=selected=tape=null;choices=[];$('review-room').textContent='';dialog.close();onClose(restoreFocus);
    }
    function finish(){
      done=true;touch.hidden=true;$('review-count').textContent='';
      if(play.launch){
        const name=tag(play.world,pilot);
        $('review-state').textContent=name+({ko:' lost the stock.',ledge:' caught the ledge.',land:' landed onstage.',offstage:' was still airborne when practice ended.'})[play.result];
      }else if(play.clip.exchange){
        $('review-state').textContent=play.live?exchangeCall(play.answer || {...play.clip.exchange,result:'miss'}):'Try a different release or jab timing.';
      }else if(!play.live)$('review-state').textContent=play.clip.loss?(play.world.timePoints && !play.world.suddenDeath?'End of the scoring exchange.':'End of the recorded stock.'):'End of the recorded round.';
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
      if(play.live)$(play.launch?'review-launch':play.together?'review-together':'review-try').focus({preventScroll:true});
    }
    function nextButton(dir){
      const available=buttons.filter(b=>!b.hidden),at=available.indexOf(document.activeElement);
      available[(Math.max(0,at)+dir+available.length)%available.length].focus();
    }
    function navigate(pads){
      for(const pad of pads){
        if(stations[0].shared?pad!==pads[0]:!play.world.seats.some(s=>s.source==='pad'+pad.index))continue;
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
      const missing=play.live && !done && stations.find(s=>s.source?.startsWith('pad') && !padFor(s,pads) && !(touchControl && s===touchStation));
      if(missing){
        $('review-count').textContent='Reconnect '+tag(play.world,missing.i)+'’s pad';
        if(!play.disconnected){
          for(const s of stations){s.keys.clear();if(s.opening)s.opening=new window.FightControls.OpeningInput();}
          play.disconnected=true;
        }
      }
      else if(!done){
        if(play.disconnected){
          for(const s of stations){s.reader.suppressHeld(padFor(s,pads));s.keys.clear();}
          play.disconnected=false;$('review-count').textContent='';debt=0;last=now;
        }
        debt+=Math.min(.09,Math.max(0,(now-last)/1000))*(play.live?1:.5);
        while(debt>=1/60 && !done){
          debt-=1/60;
          let input;
          if(play.live){
            const crew=play.together?[]:null;
            for(const s of stations){
              let v=s.reader.read(play.world.dogs[s.i],padFor(s,pads),s.keys,layout.pad[s.bindings],preferences[s.bindings]);
              s.keys.consume();
              if(remaining)s.opening.sample(v,remaining<=5);
              else if(s.opening){v=s.opening.take(v);s.opening=null;}
              if(crew)crew[s.i]=v;else input=v;
            }
            if(remaining){remaining--;$('review-count').textContent=remaining>30?'Ready':remaining?'Set':'Go!';continue;}
            if(play.aiming){
              play.aim={x:input.x,y:input.y};
              if(!input.attack && !input.tapped?.attack)continue;
              play.aiming=false;play.confirmHeld=true;
              $('review-state').textContent='Hold your direction through impact. Use your jump or Up Special to get back.';
            }
            if(play.confirmHeld){
              play.confirmHeld=!!input.attack;
              input={...input,attack:false,tapped:{...input.tapped,attack:false}};
            }
            if(!play.frame && !play.launch)$('review-state').textContent=play.together?stations.map(s=>tag(play.world,s.i)).join(' / '):'Playing as '+tag(play.world,pilot);
            if(crew)input=crew;
            if(play.frame===15)$('review-count').textContent='';
          }
          if(!play.step(input) || play.result || play.frame===play.length || play.world.end!==null)finish();
          if(!play.live && $('review-launch').hidden && tape.launchRows.has(play.clip))$('review-launch').hidden=false;
        }
      }
      last=now;
      const ratio=Math.min(1,1200/Math.max(canvas.clientWidth,1)),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));
      const resized=canvas.width!==w || canvas.height!==h;
      if(resized){canvas.width=w;canvas.height=h;}
      if(done && play.finalDrawn && !resized)return;
      for(let i=flashes.length-1;i>=0;i--)if(now-flashes[i].at>(flashes[i].type==='ko'?360:145))flashes.splice(i,1);
      const camera=window.DogPack.scene(ctx,w,h,play.world,play.world.time,play.world.seats,flashes,now,null,localMask,touch.hidden?0:touch.offsetHeight*ratio,play.together?null:pilot,fixedCamera());
      if(play.aiming)drawLaunchArrows(ctx,w,h,camera,play.world.dogs[pilot],play.aim);
      replayScore();if(done)play.finalDrawn=true;
    }
    dialog.addEventListener('keydown',e=>{
      if(e.metaKey || e.altKey || e.ctrlKey && !(play.live && !done))return;
      if(e.code==='Escape'){e.preventDefault();close();return;}
      if(play.live && !done){
        for(const s of stations){
          const action=s.actions.get(e.code);
          if(action && (s.shared || s.source.startsWith('keys'))){e.preventDefault();if(!e.repeat)s.keys.press(action);}
        }
      }else{
        const action=menuActions.get(e.code);
        if(action==='attack' || action==='special'){e.preventDefault();if(!e.repeat){if(action==='special')close();else (buttons.includes(document.activeElement)?document.activeElement:firstButton()).click();}}
        else if(['left','up','right','down'].includes(action) || e.key.startsWith('Arrow')){
          e.preventDefault();nextButton(['left','up'].includes(action)||['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);
        }
      }
    });
    dialog.addEventListener('keyup',e=>{for(const s of stations)s.keys.held.delete(s.actions.get(e.code));});
    dialog.oncancel=e=>{e.preventDefault();close();};
    $('review-launch').onclick=e=>start('launch',e.pointerType==='touch' || e.sourceCapabilities?.firesTouchEvents);
    $('review-together').onclick=e=>start('together',e.pointerType==='touch' || e.sourceCapabilities?.firesTouchEvents);
    $('review-try').onclick=e=>start(true,e.pointerType==='touch' || e.sourceCapabilities?.firesTouchEvents);$('review-watch').onclick=()=>start(false);$('review-close').onclick=()=>close();
    $('review-switch').onclick=()=>{selected=choices[(choices.indexOf(selected)+1)%choices.length];start(false);};
    return {dialog,get keys(){return touchStation?.keys;},clearKeys:()=>stations.forEach(s=>s.keys.clear()),open,update,dismiss:()=>close(false)};
  }
  Object.assign(window.DogPack,{StockReview,contactName,pointCall,mountStockReview});
})();
